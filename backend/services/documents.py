"""Extract supported documents locally; no browser CDN modules are required."""
import codecs
import io
from pathlib import PurePath
from zipfile import ZipFile

from defusedxml.ElementTree import fromstring
from fastapi import HTTPException
from pypdf import PdfReader
from config import MAX_FILE_BYTES, MAX_TEXT_CHARS


def validate_text(text):
    text = text.replace('\x00', '').strip()
    if len(text) < 50:
        raise HTTPException(422, 'At least 50 readable characters are required. Scanned PDFs need OCR first; paste the extracted text or upload a text-based document.')
    if len(text) > MAX_TEXT_CHARS:
        raise HTTPException(422, 'Document exceeds 100,000 characters. Split it into smaller documents.')
    return text


def extract_document(filename, content):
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
        if extension == '.txt':
            encoding = 'utf-16' if content.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE)) else 'utf-8-sig'
            text = content.decode(encoding)
        elif extension == '.pdf':
            reader = PdfReader(io.BytesIO(content))
            if reader.is_encrypted and not reader.decrypt(''):
                raise HTTPException(422, 'This PDF is password-protected. Upload an unlocked copy.')
            if len(reader.pages) > 300:
                raise HTTPException(422, 'PDF exceeds 300 pages. Split it into smaller documents.')
            parts = []
            length = 0
            for page in reader.pages:
                part = page.extract_text(
                    extraction_mode="layout",
                    layout_mode_space_vertically=False,
                ) or ''
                length += len(part) + 1
                if length > MAX_TEXT_CHARS:
                    raise HTTPException(422, 'Document exceeds 100,000 characters. Split it into smaller documents.')
                parts.append(part)
            text = '\n'.join(parts)
        else:
            with ZipFile(io.BytesIO(content)) as archive:
                info = archive.getinfo('word/document.xml')
                if info.file_size > 20 * 1024 * 1024:
                    raise HTTPException(413, 'Expanded DOCX content is too large')
                root = fromstring(archive.read(info))
            ns = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
            paragraphs = []
            for paragraph in root.iter(ns + 'p'):
                paragraphs.append(''.join(
                    node.text or '' if node.tag == ns + 't' else '\t' if node.tag == ns + 'tab' else '\n'
                    for node in paragraph.iter() if node.tag in {ns + 't', ns + 'tab', ns + 'br'}
                ))
            text = '\n'.join(paragraphs)
    except HTTPException:
        raise
    except UnicodeError:
        raise HTTPException(422, 'TXT files must use UTF-8 or UTF-16 encoding. Save as UTF-8 and retry.')
    except Exception:
        raise HTTPException(422, 'Could not read this document. It may be damaged or not match its file extension.')
    return validate_text(text), filename
