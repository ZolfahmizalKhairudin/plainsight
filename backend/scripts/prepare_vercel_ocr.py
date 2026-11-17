"""Install the pinned English and Malay Tesseract data into the build output."""
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1] / 'tessdata'
BASE = 'https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/4.1.0'
CHECKSUMS = {
    'eng': '7d4322bd2a7749724879683fc3912cb542f19906c83bcc1a52132556427170b2',
    'msa': 'e41a3e5febfec50c90371eb1cbb17a48b10cad387900e3420b1f134c1b766cba',
}
ROOT.mkdir(exist_ok=True)
for language, digest in CHECKSUMS.items():
    name = f'{language}.traineddata'
    with urlopen(f'{BASE}/{name}', timeout=30) as response:
        data = response.read(16 * 1024 * 1024 + 1)
    if sha256(data).hexdigest() != digest:
        raise RuntimeError(f'OCR model integrity check failed for {name}')
    (ROOT / name).write_bytes(data)
