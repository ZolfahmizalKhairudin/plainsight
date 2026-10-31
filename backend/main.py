from services.agreement_builder import AgreementDraft
import os

from contextlib import asynccontextmanager

from pathlib import Path



from fastapi import FastAPI, HTTPException

from fastapi.middleware.cors import CORSMiddleware

from fastapi.openapi.docs import get_swagger_ui_html

from fastapi.responses import FileResponse, RedirectResponse

from fastapi.staticfiles import StaticFiles



from config import BASE_DIR, UPLOAD_DIR, gemini_api_key

from database import Base, engine
from sqlalchemy import text
from services.deployment import initialize_schema, validate_production
from services.storage import remote_storage, public_image_url, safe_image_name

import models

from routers import admin, analyses, auth, users, email_delivery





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

# Plainsight agreement builder v1
from routers import agreements
# Plainsight admin saved agreements v1
from routers import admin_agreements
# Admin saved agreement editor v1
from routers import admin_agreement_edit
# Admin saved agreement deletion v1
from routers import admin_agreement_delete
# Cached AI availability status v1
from routers import ai_status
# Admin paginated tables v1
from routers import admin_tables
# Searchable admin saved agreements v1
from routers import admin_agreement_search
# Admin seven-day activity v1
from routers.admin_activity import router as admin_activity_router
app.include_router(admin_activity_router, prefix='/api', tags=['admin'])

app.include_router(admin_agreement_search.router, prefix="/api", tags=["admin-agreements"])
app.include_router(admin_tables.router, prefix="/api", tags=["admin-tables"])
app.include_router(ai_status.router, prefix="/api", tags=["ai-status"])
app.include_router(admin_agreement_delete.router, prefix="/api", tags=["admin-agreements"])
app.include_router(admin_agreement_edit.router, prefix="/api", tags=["admin-agreements"])
app.include_router(admin_agreements.router, prefix="/api", tags=["admin-agreements"])
app.include_router(email_delivery.router, prefix='/api', tags=['email'])
app.include_router(agreements.router, prefix="/api", tags=["agreements"])
app.include_router(auth.router, prefix='/api/auth', tags=['auth'])

from routers import agreement_recovery, comparisons
app.include_router(agreement_recovery.router, prefix='/api', tags=['recovery'])
app.include_router(comparisons.router, prefix='/api', tags=['comparison'])
app.include_router(analyses.router, prefix='/api', tags=['analyses'])
from routers import contract_chat
app.include_router(contract_chat.router, prefix="/api", tags=["document-chat"])
# Plainsight document chat installed v1

app.include_router(users.router, prefix='/api/users', tags=['users'])

app.include_router(admin.router, prefix='/api/admin', tags=['admin'])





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





for directory in ('avatars', 'covers'):

    (UPLOAD_DIR / directory).mkdir(parents=True, exist_ok=True)

if remote_storage():
    @app.get('/uploads/{name:path}', include_in_schema=False)
    def profile_image(name: str):
        if not safe_image_name(name):
            raise HTTPException(404, 'Image not found')
        return RedirectResponse(public_image_url(name), status_code=307)
else:
    app.mount('/uploads', StaticFiles(directory=UPLOAD_DIR), name='uploads')



# After `npm run build`, the backend can also serve the React application.

FRONTEND_DIR = BASE_DIR.parent / 'frontend' / 'dist'

if (FRONTEND_DIR / 'index.html').is_file():

    @app.get('/{path:path}', include_in_schema=False)

    def frontend(path: str):

        if path.split('/')[0] in {'api', 'uploads', 'docs-assets', 'docs', 'openapi.json', 'redoc'}:

            raise HTTPException(404, 'Not found')

        candidate = (FRONTEND_DIR / path).resolve()

        if not candidate.is_relative_to(FRONTEND_DIR.resolve()):

            raise HTTPException(404, 'Not found')

        if candidate.is_file():

            return FileResponse(candidate)

        if Path(path).suffix:

            raise HTTPException(404, 'Not found')

        return FileResponse(FRONTEND_DIR / 'index.html')

