import mimetypes
import os

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from config import BASE_DIR, UPLOAD_DIR, gemini_api_key

from database import engine
from sqlalchemy import text
from services.deployment import initialize_schema, validate_production
from services.storage import remote_storage, public_image_url, safe_image_name

from routers import (
    admin, admin_activity, admin_agreement_delete, admin_agreement_edit,
    admin_agreement_search, admin_agreements, admin_tables, agreement_recovery,
    agreements, ai_status, analyses, auth, comparisons, contract_chat,
    document_editor, document_uploads, email_delivery, users,
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Creates missing tables only. Existing Laravel schemas need a deliberate migration.
    validate_production()
    initialize_schema()
    yield
    engine.dispose()

app = FastAPI(title='Plainsight API', version='1.0.1', lifespan=lifespan, docs_url=None, redoc_url=None)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in os.getenv(
        'CORS_ORIGINS', 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173'
    ).split(',') if origin.strip()],
    allow_credentials=True, allow_methods=['*'], allow_headers=['*'],
)

# Register specific routes before dynamic document IDs and the SPA fallback.
for module, prefix, tag in (
    (admin_activity, '/api', 'admin'),
    (admin_agreement_search, '/api', 'admin-agreements'),
    (admin_tables, '/api', 'admin-tables'),
    (ai_status, '/api', 'ai-status'),
    (admin_agreement_delete, '/api', 'admin-agreements'),
    (admin_agreement_edit, '/api', 'admin-agreements'),
    (admin_agreements, '/api', 'admin-agreements'),
    (document_editor, '/api', 'document-editor'),
    (document_uploads, '/api', 'document-uploads'),
    (email_delivery, '/api', 'email'),
    (agreements, '/api', 'agreements'),
    (auth, '/api/auth', 'auth'),
    (agreement_recovery, '/api', 'recovery'),
    (comparisons, '/api', 'comparison'),
    (analyses, '/api', 'analyses'),
    (contract_chat, '/api', 'document-chat'),
    (users, '/api/users', 'users'),
    (admin, '/api/admin', 'admin'),
):
    app.include_router(module.router, prefix=prefix, tags=[tag])

@app.get('/api/health')
def health():
    return {'status': 'ok', 'ai_configured': bool(gemini_api_key())}

@app.get('/api/ready', include_in_schema=False)
def ready():
    try:
        with engine.connect() as connection:
            connection.execute(text('SELECT 1'))
    except Exception:
        raise HTTPException(503, 'Database unavailable') from None
    return {'status': 'ready'}

app.mount('/docs-assets', StaticFiles(directory=BASE_DIR / "static" / "swagger-ui"), name='docs-assets')

@app.get('/docs', include_in_schema=False)
def docs():
    return get_swagger_ui_html(
        openapi_url=app.openapi_url, title='Plainsight API',
        swagger_js_url='/docs-assets/swagger-ui-bundle.js',
        swagger_css_url='/docs-assets/swagger-ui.css',
        swagger_favicon_url='/docs-assets/favicon-32x32.png',
    )

if remote_storage():
    @app.get('/uploads/{name:path}', include_in_schema=False)
    def profile_image(name: str):
        if not safe_image_name(name):
            raise HTTPException(404, 'Image not found')
        return RedirectResponse(public_image_url(name), status_code=307)
else:
    for directory in ('avatars', 'covers'):
        (UPLOAD_DIR / directory).mkdir(parents=True, exist_ok=True)
    app.mount('/uploads', StaticFiles(directory=UPLOAD_DIR), name='uploads')

# After `npm run build`, the backend can also serve the React application.

FRONTEND_DIR = BASE_DIR.parent / 'frontend' / 'dist'

# Vite fingerprints files in /assets, so they can be cached for a year. Everything
# else (index.html, icons, fonts.css) is revalidated so new releases appear at once.
IMMUTABLE = 'public, max-age=31536000, immutable'
REVALIDATE = 'no-cache'


def _static_file(candidate: Path, request: Request, cache: str):
    headers = {'Cache-Control': cache, 'Vary': 'Accept-Encoding'}
    compressed = candidate.with_name(candidate.name + '.gz')
    if 'gzip' in request.headers.get('accept-encoding', '') and compressed.is_file():
        media_type = mimetypes.guess_type(candidate.name)[0] or 'application/octet-stream'
        return FileResponse(compressed, media_type=media_type,
                            headers={**headers, 'Content-Encoding': 'gzip'})
    return FileResponse(candidate, headers=headers)


if (FRONTEND_DIR / 'index.html').is_file():
    @app.get('/{path:path}', include_in_schema=False)
    def frontend(path: str, request: Request):
        if path.split('/')[0] in {'api', 'uploads', 'docs-assets', 'docs', 'openapi.json', 'redoc'}:
            raise HTTPException(404, 'Not found')
        candidate = (FRONTEND_DIR / path).resolve()
        if not candidate.is_relative_to(FRONTEND_DIR.resolve()):
            raise HTTPException(404, 'Not found')
        if candidate.is_file():
            cache = IMMUTABLE if path.startswith('assets/') else REVALIDATE
            return _static_file(candidate, request, cache)
        if Path(path).suffix:
            raise HTTPException(404, 'Not found')
        return _static_file(FRONTEND_DIR / 'index.html', request, REVALIDATE)

