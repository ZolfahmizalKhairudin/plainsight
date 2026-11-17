import hmac
import os
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, Header, HTTPException, Response
from pydantic import BaseModel, Field

from auth import get_current_user
from config import MAX_FILE_BYTES
from services.document_uploads import issue_upload, purge_expired_uploads

router = APIRouter()


class CreateUpload(BaseModel):
    filename: str = Field(min_length=1, max_length=255)
    size: int = Field(gt=0, le=MAX_FILE_BYTES)
    purpose: Literal['document', 'cover'] = 'document'


class DocumentUploadTicket(BaseModel):
    ticket: str = Field(min_length=1, max_length=4096)


@router.post('/temporary-uploads')
async def create_upload(data: CreateUpload, response: Response, user=Depends(get_current_user)):
    response.headers['Cache-Control'] = 'no-store'
    return await issue_upload(user.id, data.filename, data.size, data.purpose)


@router.get('/internal/purge-document-uploads', include_in_schema=False)
async def purge_uploads(authorization: str = Header(default='')):
    secret = os.getenv('CRON_SECRET', '')
    if not secret or not hmac.compare_digest(authorization.encode(), f'Bearer {secret}'.encode()):
        raise HTTPException(401, 'Unauthorized')
    try:
        return {'removed': await purge_expired_uploads()}
    except (httpx.HTTPError, ValueError):
        raise HTTPException(503, 'Temporary document cleanup failed.') from None
