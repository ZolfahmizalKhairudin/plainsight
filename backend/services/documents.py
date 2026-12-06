"""Bounded local extraction and OCR. Original uploads are never retained by OCR."""
import logging
import codecs
import io
import os
import shutil
import subprocess
import threading
import time
from dataclasses import dataclass
from pathlib import Path, PurePath
from zipfile import ZipFile

from defusedxml.ElementTree import fromstring
from fastapi import HTTPException
from config import MAX_FILE_BYTES, MAX_TEXT_CHARS

logger = logging.getLogger(__name__)

_OCR_SLOT = threading.BoundedSemaphore(1)


@dataclass
class ExtractedDocument:
    text: str
    filename: str
    metadata: dict


def validate_text(text):
    text = text.replace('\x00', '').strip()
    if len(text) < 50 or sum(c.isalpha() for c in text) < 20:
        raise HTTPException(422, 'At least 50 readable characters are required. Upload a clearer document or paste its text.')
    if len(text) > MAX_TEXT_CHARS:
        raise HTTPException(422, 'Document exceeds 100,000 characters. Split it into smaller documents.')
    return text


def _render_page(content, page_index):
    import pypdfium2 as pdfium

    with pdfium.PdfDocument(content) as document:
        page = document[page_index]
        try:
            width, height = page.get_size()
            if width <= 0 or height <= 0 or max(width, height) / min(width, height) > 20:
                raise HTTPException(422, 'This PDF has an unsupported page size. Upload a standard-size copy.')
            scale = min(3.5, 3000 / max(width, height), (8_000_000 / (width * height)) ** .5)
            bitmap = page.render(scale=scale)
            try:
                return bitmap.to_pil().convert('RGB')
            finally:
                bitmap.close()
        finally:
            page.close()


def _ocr_with_wheel(image, languages, remaining, page_index):
    try:
        from tesserocr import PSM, PyTessBaseAPI
    except (ImportError, OSError):
        logger.warning('OCR is not installed (Tesseract missing).')
        raise HTTPException(503, 'Scanned documents can’t be read right now. Upload a PDF with selectable text, or paste the text.') from None
    path = Path(__file__).resolve().parents[1] / 'tessdata'
    chosen = [lang for lang in languages if lang != 'osd' and lang.isascii() and lang.isalnum()
              and (path / f'{lang}.traineddata').is_file()]
    if not chosen:
        logger.warning('OCR language data is missing.')
        raise HTTPException(503, 'Scanned documents can’t be read right now. Upload a PDF with selectable text, or paste the text.')
    deadline = time.monotonic() + remaining
    try:
        with PyTessBaseAPI(path=str(path), lang='+'.join(chosen), psm=PSM.AUTO) as api:
            api.SetImage(image)
            text = api.GetUTF8Text().strip()
            confidence = api.MeanTextConf()
    except RuntimeError:
        logger.warning('The OCR engine could not start.')
        raise HTTPException(503, 'Scanned documents can’t be read right now. Upload a PDF with selectable text, or paste the text.') from None
    if time.monotonic() >= deadline:
        raise HTTPException(422, f'Page {page_index + 1} took too long to read. Split the scan into smaller files and try again.')
    if len(text) < 30 or confidence < 55:
        raise HTTPException(422, f'Page {page_index + 1} is too blurry to read reliably. Upload a sharper, upright scan, or paste the text.')
    return text, confidence, '+'.join(chosen), len(chosen) < len(languages)


def _ocr_page(content, page_index, remaining):
    bundled = os.getenv('VERCEL') == '1'
    if not bundled and not shutil.which('tesseract'):
        logger.warning('A scanned PDF arrived but OCR is not installed.')
        raise HTTPException(503, 'This PDF is a scan, and scans can’t be read right now. Upload a PDF with selectable text, or paste the text.')
    from csv import DictReader
    languages = (os.getenv('OCR_LANGUAGES', 'eng+msa').strip() or 'eng').split('+')
    if not _OCR_SLOT.acquire(blocking=False):
        raise HTTPException(503, 'Another scan is being read right now. Please try again in a moment.')
    started = time.monotonic()
    try:
        if bundled:
            image = _render_page(content, page_index)
            return _ocr_with_wheel(image, languages, remaining - (time.monotonic() - started), page_index)
        installed = subprocess.run(['tesseract', '--list-langs'], capture_output=True, text=True, timeout=5).stdout.splitlines()
        chosen = [lang for lang in languages if lang in installed and lang != 'osd']
        if not chosen:
            logger.warning('OCR language packs for English and/or Malay are missing.')
            raise HTTPException(503, 'Scanned documents can’t be read right now. Upload a PDF with selectable text, or paste the text.')
        image = _render_page(content, page_index)
        buffer = io.BytesIO()
        image.save(buffer, format='PNG')
        result = subprocess.run(['tesseract', 'stdin', 'stdout', '-l', '+'.join(chosen), '--psm', '3', 'tsv'],
                                input=buffer.getvalue(), capture_output=True,
                                timeout=max(1, min(25, remaining)))
        if result.returncode:
            raise HTTPException(422, f'Page {page_index + 1} couldn’t be read. Upload a clearer scan.')
        lines, scores = {}, []
        for row in DictReader(io.StringIO(result.stdout.decode('utf-8', errors='replace')), delimiter='\t'):
            word = (row.get('text') or '').strip()
            if not word:
                continue
            confidence = float(row.get('conf', '-1'))
            if confidence >= 0:
                scores.extend([confidence] * min(len(word), 40))
            line = (row['block_num'], row['par_num'], row['line_num'])
            lines.setdefault(line, []).append(word)
        text = '\n'.join(' '.join(words) for words in lines.values())
        confidence = round(sum(scores) / len(scores), 1) if scores else 0
        if len(text.strip()) < 30 or confidence < 55:
            raise HTTPException(422, f'Page {page_index + 1} is too blurry to read reliably. Upload a sharper, upright scan, or paste the text.')
        return text, confidence, '+'.join(chosen), len(chosen) < len(languages)
    except subprocess.TimeoutExpired:
        raise HTTPException(422, f'Page {page_index + 1} took too long to read. Split the scan into smaller files and try again.') from None
    finally:
        _OCR_SLOT.release()


def _pdf(content, progress):
    # Imported here so requests that never read a PDF do not pay for loading pypdf.
    from pypdf import PdfReader

    reader = PdfReader(io.BytesIO(content))
    if reader.is_encrypted and not reader.decrypt(''):
        raise HTTPException(422, 'This PDF is password-protected. Upload an unlocked copy.')
    if not reader.pages:
        raise HTTPException(422, 'This PDF has no pages.')
    if len(reader.pages) > 300:
        raise HTTPException(422, 'PDF exceeds 300 pages. Split it into smaller documents.')
    parts, pages, warnings = [], [], []
    length, ocr_pages = 0, 0
    deadline = time.monotonic() + 90
    for index, page in enumerate(reader.pages):
        part = (page.extract_text(extraction_mode='layout', layout_mode_space_vertically=False) or '').replace('\x00', '').strip()
        has_images = bool(page.images)
        method, confidence = 'embedded_text', None
        # Sparse text layers over page-sized scans often contain only headers.
        if (len(part) < 250 and has_images) or (part and sum(c.isalpha() for c in part) < 20):
            ocr_pages += 1
            if ocr_pages > 12 or time.monotonic() >= deadline:
                raise HTTPException(422, 'Scans can have up to 12 pages. Split this scan into smaller files and try again; nothing was saved.')
            if progress:
                progress('ocr', f'Reading scanned page {index + 1} of {len(reader.pages)}')
            part, confidence, language, missing_language = _ocr_page(content, index, deadline - time.monotonic())
            method = 'ocr'
            if missing_language:
                warnings.append('Some languages in this scan couldn’t be checked, so look over the extracted text carefully.')
            if confidence < 80:
                warnings.append(f'Page {index + 1} was hard to read. Check names, dates, amounts and punctuation against your scan.')
        elif not part and has_images:
            raise HTTPException(422, f'Page {index + 1} could not be read. Upload a clearer copy.')
        if progress:
            progress('extraction', f'Read page {index + 1} of {len(reader.pages)}')
        start = length + (2 if parts else 0)
        length = start + len(part)
        if length > MAX_TEXT_CHARS:
            raise HTTPException(422, 'Document exceeds 100,000 characters. Split it into smaller documents.')
        parts.append(part)
        pages.append({'number': index + 1, 'start': start, 'end': length, 'method': method, 'ocr_confidence': confidence})
    raw = '\n\n'.join(parts)
    leading = len(raw) - len(raw.lstrip())
    text = validate_text(raw)
    for page in pages:
        page['start'] = max(0, min(len(text), page['start'] - leading))
        page['end'] = max(page['start'], min(len(text), page['end'] - leading))
    if ocr_pages:
        warnings.append('OCR was used. Recognition confidence measures text recognition, not legal accuracy. Verify the extracted text against your original before relying on findings.')
    warnings.append('PDF extraction may change reading order in tables or columns. Review the extracted text for completeness.')
    return text, {'format': 'pdf', 'page_count': len(pages), 'pages': pages, 'ocr_pages': ocr_pages,
                  'warnings': list(dict.fromkeys(warnings))}


def extract_document_details(filename, content, progress=None):
    filename = (filename or 'document').replace('\\', '/').rsplit('/', 1)[-1]
    if not filename or len(filename) > 255:
        raise HTTPException(422, 'Filename must contain 1 to 255 characters')
    extension = PurePath(filename).suffix.lower()
    if extension not in {'.pdf', '.docx', '.txt'}:
        raise HTTPException(422, 'Choose a PDF, DOCX or TXT file')
    if not content:
        raise HTTPException(422, 'The uploaded file is empty')
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(413, 'Document must be 10 MB or smaller')
    try:
        if extension == '.pdf':
            text, metadata = _pdf(content, progress)
        elif extension == '.txt':
            encoding = 'utf-16' if content.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE)) else 'utf-8-sig'
            text = validate_text(content.decode(encoding))
            metadata = {'format': 'txt', 'warnings': [], 'ocr_pages': 0}
        else:
            with ZipFile(io.BytesIO(content)) as archive:
                members = [item for item in archive.infolist() if item.filename.startswith('word/') and item.filename.endswith('.xml')]
                if sum(item.file_size for item in members) > 20 * 1024 * 1024:
                    raise HTTPException(413, 'Expanded DOCX content is too large')
                info = archive.getinfo('word/document.xml')
                root = fromstring(archive.read(info))
                ns = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
                paragraphs = []
                for paragraph in root.iter(ns + 'p'):
                    paragraphs.append(''.join(node.text or '' if node.tag == ns + 't' else '\t' if node.tag == ns + 'tab' else '\n'
                                              for node in paragraph.iter() if node.tag in {ns + 't', ns + 'tab', ns + 'br'}))
                warnings = []
                if any('/header' in item.filename or '/footer' in item.filename or '/footnotes' in item.filename or '/endnotes' in item.filename for item in members):
                    warnings.append('DOCX headers, footers and notes are not included. Include contractual terms from them in the main document before analysis.')
                if any(node.tag in {ns + 'ins', ns + 'del'} for node in root.iter()):
                    warnings.append('Tracked changes were found. Accept or reject changes in Word, then analyse the final copy.')
                text = validate_text('\n'.join(paragraphs))
                metadata = {'format': 'docx', 'warnings': warnings, 'ocr_pages': 0}
    except HTTPException:
        raise
    except UnicodeError:
        raise HTTPException(422, 'TXT files must use UTF-8 or UTF-16 encoding. Save as UTF-8 and retry.') from None
    except Exception:
        raise HTTPException(422, 'Could not read this document. It may be damaged or not match its file extension.') from None
    return ExtractedDocument(text, filename, metadata)


def extract_document(filename, content):
    result = extract_document_details(filename, content)
    return result.text, result.filename
