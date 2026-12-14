from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import Field
from sqlalchemy import update
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool
from auth import get_current_user
from database import get_db
from services.uploads import delete_user_images, store_image
from services.document_uploads import receive_upload
from routers.document_uploads import DocumentUploadTicket
import models

router = APIRouter()


class StoredCoverUpload(DocumentUploadTicket):
    crop: str | None = Field(default=None, max_length=80)


async def save_image(file, kind, field, db, user, crop=None):
    limit = (2 if kind == 'avatars' else 5) * 1024 * 1024
    try:
        content = await file.read(limit + 1)
    finally:
        await file.close()
    return await save_image_bytes(content, kind, field, db, user, crop)


async def save_image_bytes(content, kind, field, db, user, crop=None):
    name = await run_in_threadpool(store_image, content, kind, crop)
    previous = getattr(user, field)
    setattr(user, field, name)
    try:
        db.commit()
    except Exception:
        db.rollback()
        await run_in_threadpool(delete_user_images, name)
        raise
    await run_in_threadpool(delete_user_images, previous)
    return {field: name}


def remove_image(db, user, field):
    previous = getattr(user, field.key)
    if not previous:
        return {'success': True}
    result = db.execute(update(models.User).where(models.User.id == user.id, field == previous).values({field: None}))
    if result.rowcount != 1:
        db.rollback()
        raise HTTPException(409, 'The image changed. Refresh your profile and try again.')
    db.commit()
    delete_user_images(previous)
    return {'success': True}


@router.post('/avatar')
async def upload_avatar(file: UploadFile = File(...), crop: str | None = Form(None, max_length=80), db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    return await save_image(file, 'avatars', 'avatar', db, current_user, crop)


@router.delete('/avatar')
def remove_avatar(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    return remove_image(db, current_user, models.User.avatar)


@router.post('/cover')
async def upload_cover(file: UploadFile = File(...), crop: str | None = Form(None, max_length=80), db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    return await save_image(file, 'covers', 'cover', db, current_user, crop)


@router.delete('/cover')
def remove_cover(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    return remove_image(db, current_user, models.User.cover)


@router.post('/cover/stored-upload')
async def upload_stored_cover(data: StoredCoverUpload, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    _, content = await receive_upload(current_user.id, data.ticket, purpose='cover')
    return await save_image_bytes(content, 'covers', 'cover', db, current_user, data.crop)
