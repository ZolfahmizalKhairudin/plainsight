"""Authenticated upload, improvement review, private saves and document export."""
import re
from datetime import datetime, timezone
from pathlib import PurePath
from urllib.parse import quote
from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.routing import APIRoute
from sqlalchemy import update
from sqlalchemy.orm import Session, contains_eager, load_only
from starlette.concurrency import run_in_threadpool
from auth import get_admin_user, get_current_user
from config import MAX_FILE_BYTES
from database import get_db
from models import User
from services.documents import extract_document_details
from services.document_uploads import receive_upload
from routers.document_uploads import DocumentUploadTicket
from services.document_editor import (
    CreateEditedDocument, EditedDocument, ExportDocument,
    ImprovementRequest, SaveEditedDocument, export_docx, suggest_improvements,
)
from routers.admin_tables import paginate

class PrivateDocumentRoute(APIRoute):
    def get_route_handler(self):
        handler = super().get_route_handler()
        async def validate_without_echoing_content(request):
            try:
                return await handler(request)
            except RequestValidationError as error:
                # Do not echo private document contents (or invalid Unicode) in errors.
                detail = [{key: item[key] for key in ('loc', 'msg', 'type')} for item in error.errors()]
                raise HTTPException(422, detail, headers={'Cache-Control': 'no-store'}) from None
        return validate_without_echoing_content


router = APIRouter(route_class=PrivateDocumentRoute)


def private_user(response: Response, user: User = Depends(get_current_user)):
    response.headers['Cache-Control'] = 'no-store'
    return user


def owned(document_id, db, user):
    row = db.query(EditedDocument).filter_by(id=document_id, user_id=user.id).first()
    if row is None:
        raise HTTPException(404, 'Document not found')
    return row


def summary(row):
    return {'id': row.id, 'title': row.title, 'source_name': row.source_name,
            'revision': row.revision, 'updated_at': row.updated_at.isoformat()}


def detail(row):
    return {**summary(row), 'text': row.text, 'original_text': row.original_text,
            'warnings': (row.extraction or {}).get('warnings', [])}


@router.post('/document-editor/import')
async def import_document(file: UploadFile = File(...), user=Depends(private_user)):
    try:
        content = await file.read(MAX_FILE_BYTES + 1)
        name = file.filename
    finally:
        await file.close()
    return await import_extracted_document(name, content)


@router.post('/document-editor/import-stored-upload')
async def import_stored_document(data: DocumentUploadTicket, user=Depends(private_user)):
    filename, content = await receive_upload(user.id, data.ticket)
    return await import_extracted_document(filename, content)


async def import_extracted_document(name, content):
    extracted = await run_in_threadpool(extract_document_details, name, content)
    title = PurePath(extracted.filename).stem[:200].strip() or 'Untitled document'
    return {'title': title, 'text': extracted.text, 'original_text': extracted.text,
            'source_name': extracted.filename, 'warnings': extracted.metadata.get('warnings', [])[:10]}


@router.post('/document-editor/suggestions')
async def improvements(data: ImprovementRequest, user=Depends(private_user)):
    return await suggest_improvements(data.text)


@router.post('/document-editor/export')
def export_document(data: ExportDocument, user=Depends(private_user)):
    # Export the editor's CURRENT text, even before Save, never any other user's row.
    name = re.sub(r'[\x00-\x1f<>:"/\\|?*]', '-', data.title).strip(' .')[:100] or 'document'
    ascii_name = re.sub(r'[^A-Za-z0-9 _.-]', '-', name).strip(' .-') or 'document'
    content = export_docx(data.text) if data.format == 'docx' else data.text.encode('utf-8-sig')
    media = ('application/vnd.openxmlformats-officedocument.wordprocessingml.document'
             if data.format == 'docx' else 'text/plain; charset=utf-8')
    filename = quote(name + '.' + data.format, safe='')
    return Response(content, media_type=media, headers={
        'Content-Disposition': f'attachment; filename="{ascii_name}.{data.format}"; filename*=UTF-8\'\'{filename}',
        'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    })


@router.get('/edited-documents')
def documents(db: Session = Depends(get_db), user=Depends(private_user)):
    rows = db.query(EditedDocument).filter_by(user_id=user.id).order_by(EditedDocument.updated_at.desc(), EditedDocument.id.desc()).all()
    return [summary(row) for row in rows]


@router.post('/edited-documents', status_code=201)
def create(data: CreateEditedDocument, db: Session = Depends(get_db), user=Depends(private_user)):
    row = EditedDocument(user_id=user.id, title=data.title, text=data.text,
        original_text=data.original_text, source_name=data.source_name,
        extraction={'warnings': data.warnings})
    db.add(row)
    db.commit()
    db.refresh(row)
    return detail(row)


@router.get('/edited-documents/{document_id}')
def read(document_id: int, db: Session = Depends(get_db), user=Depends(private_user)):
    return detail(owned(document_id, db, user))


@router.put('/edited-documents/{document_id}')
def save(document_id: int, data: SaveEditedDocument, db: Session = Depends(get_db), user=Depends(private_user)):
    owned(document_id, db, user)
    result = db.execute(update(EditedDocument).where(
        EditedDocument.id == document_id, EditedDocument.user_id == user.id,
        EditedDocument.revision == data.expected_revision,
    ).values(title=data.title, text=data.text, revision=data.expected_revision + 1,
             updated_at=datetime.now(timezone.utc)))
    if result.rowcount != 1:
        db.rollback()
        raise HTTPException(409, 'This document changed in another tab. Your edits are preserved; download them or reopen the saved document before saving again.')
    db.commit()
    db.expire_all()
    return detail(owned(document_id, db, user))


@router.delete('/edited-documents/{document_id}')
def delete(document_id: int, db: Session = Depends(get_db), user=Depends(private_user)):
    db.delete(owned(document_id, db, user))
    db.commit()
    return {'success': True}


@router.get('/admin/paged/documents')
def admin_list(response: Response, search: str = Query('', max_length=200), page: int = Query(1, ge=1),
               db: Session = Depends(get_db), admin=Depends(get_admin_user)):
    response.headers['Cache-Control'] = 'no-store'
    # Fill each row's user from the join and skip the document text, which the list never shows.
    query = (db.query(EditedDocument).outerjoin(User, EditedDocument.user_id == User.id)
             .options(contains_eager(EditedDocument.user),
                      load_only(EditedDocument.id, EditedDocument.user_id, EditedDocument.updated_at)))
    if search.strip():
        pattern = '%' + search.strip() + '%'
        query = query.filter(User.name.ilike(pattern) | User.email.ilike(pattern) | User.username.ilike(pattern))
    query = query.order_by(EditedDocument.updated_at.desc(), EditedDocument.id.desc())
    return paginate(query, page, lambda row: {'id': row.id, 'title': 'Private document',
        'user_name': row.user.name if row.user else 'Deleted user', 'updated_at': row.updated_at.isoformat()})


@router.delete('/admin/documents/{document_id}')
def admin_delete(document_id: int, response: Response, db: Session = Depends(get_db), admin=Depends(get_admin_user)):
    response.headers['Cache-Control'] = 'no-store'
    row = db.get(EditedDocument, document_id)
    if row is None:
        raise HTTPException(404, 'Document not found')
    db.delete(row)
    db.commit()
    return {'success': True}
