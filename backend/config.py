"""Configuration paths are relative to the backend, never the shell directory."""
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / '.env')
UPLOAD_DIR = Path(os.getenv('UPLOAD_DIR', str(BASE_DIR / 'uploads'))).expanduser()
if not UPLOAD_DIR.is_absolute():
    UPLOAD_DIR = BASE_DIR / UPLOAD_DIR
MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_TEXT_CHARS = 100_000


def groq_api_key():
    key = os.getenv('GROQ_API_KEY', '').strip()
    return '' if key in {'gsk_your_key_here', 'your-groq-api-key'} else key


def gemini_api_key():
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if key in {"your_actual_gemini_key", "paste_your_gemini_key_here", "YOUR_GEMINI_API_KEY"}:
        return ""
    return key
