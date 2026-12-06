"""Temporary private Supabase uploads for requests larger than the function limit."""
import hashlib
import hmac
import logging
import os
import re
import time
from pathlib import PurePath
from urllib.parse import quote, urlsplit
from uuid import uuid4

import httpx
from fastapi import HTTPException
from jose import JWTError, jwt

from auth import SECRET_KEY
from config import MAX_FILE_BYTES
from services.storage import headers_for, storage_config

logger = logging.getLogger(__name__)
_TOKEN_KEY = hmac.new(SECRET_KEY.encode(), b'plainsight:document-upload:v1', hashlib.sha256).digest()
_OBJECT = re.compile(r'[0-9]{10}-[a-f0-9]{32}')
_TTL = 2 * 60 * 60
_UPLOAD_RULES = {
    'document': (MAX_FILE_BYTES, {'.pdf', '.docx', '.txt'}, 'Choose a PDF, DOCX or TXT file.'),
    'cover': (5 * 1024 * 1024, {'.jpeg', '.jpg', '.png', '.webp', '.gif'}, 'Choose a JPG, PNG, GIF or WebP file.'),
}


def _storage():
    bucket = os.getenv('SUPABASE_DOCUMENT_UPLOAD_BUCKET', '').strip()
    if not re.fullmatch(r'[a-z0-9][a-z0-9._-]{0,62}', bucket):
        logger.warning('Private document uploads are not configured.')
        raise HTTPException(503, 'File uploads aren’t available right now. Paste the text instead.')
    origin, key, image_bucket = storage_config()
    if bucket == image_bucket:
        raise HTTPException(503, 'Document uploads require a separate private bucket.')
    return f'{origin}/storage/v1', bucket, headers_for(key)


async def issue_upload(user_id, filename, size, purpose):
    filename = filename.replace('\\', '/').rsplit('/', 1)[-1]
    limit, extensions, extension_error = _UPLOAD_RULES[purpose]
    if not filename or PurePath(filename).suffix.lower() not in extensions:
        raise HTTPException(422, extension_error)
    if not 0 < size <= limit:
        raise HTTPException(413, f'Upload must be {limit // (1024 * 1024)} MB or smaller.')
    base, bucket, headers = _storage()
    now = int(time.time())
    name = f'{now}-{uuid4().hex}'
    path = f'{quote(bucket, safe="")}/{name}'
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            info = await client.get(f'{base}/bucket/{quote(bucket, safe="")}', headers=headers)
            info.raise_for_status()
            settings = info.json()
            if settings.get('public') is not False or settings.get('file_size_limit') != MAX_FILE_BYTES:
                raise HTTPException(503, 'Set the upload bucket to private with a 10 MiB file limit.')
            result = await client.post(f'{base}/object/upload/sign/{path}', headers=headers, json={})
            result.raise_for_status()
            signed = urlsplit(result.json()['url'])
            if signed.scheme or signed.netloc or signed.path != f'/object/upload/sign/{path}' or not signed.query:
                raise ValueError('Unexpected signed upload URL')
    except (httpx.HTTPError, KeyError, ValueError):
        raise HTTPException(503, 'Could not start the private upload. Try again shortly.') from None
    ticket = jwt.encode({'sub': str(user_id), 'name': name, 'filename': filename, 'size': size,
                         'purpose': purpose, 'exp': now + _TTL},
                        _TOKEN_KEY, algorithm='HS256')
    return {'url': base + signed.geturl(), 'ticket': ticket}


async def _delete(client, base, bucket, headers, names):
    response = await client.request('DELETE', f'{base}/object/{quote(bucket, safe="")}',
                                    headers=headers, json={'prefixes': names})
    response.raise_for_status()


async def receive_upload(user_id, ticket, purpose='document'):
    limit, _, _ = _UPLOAD_RULES[purpose]
    try:
        claims = jwt.decode(ticket, _TOKEN_KEY, algorithms=['HS256'], subject=str(user_id),
                            options={'require_exp': True, 'require_sub': True})
        name, filename, size = (claims[key] for key in ('name', 'filename', 'size'))
        if claims.get('purpose') != purpose or not _OBJECT.fullmatch(name) or not 0 < size <= limit:
            raise ValueError('Invalid upload ticket')
    except (JWTError, KeyError, TypeError, ValueError):
        raise HTTPException(404, 'Upload not found or expired. Choose the file again.') from None
    base, bucket, headers = _storage()
    path = f'{quote(bucket, safe="")}/{name}'
    async with httpx.AsyncClient(timeout=30) as client:
        received = False
        try:
            async with client.stream('GET', f'{base}/object/authenticated/{path}', headers=headers) as response:
                if response.status_code == 404:
                    raise HTTPException(404, 'Upload not found or expired. Choose the file again.')
                response.raise_for_status()
                received = True
                content = bytearray()
                async for chunk in response.aiter_bytes():
                    if len(content) + len(chunk) > limit:
                        raise HTTPException(413, f'Upload must be {limit // (1024 * 1024)} MB or smaller.')
                    content.extend(chunk)
                if len(content) != size:
                    raise HTTPException(422, 'The upload was incomplete. Choose the file again.')
                return filename, bytes(content)
        except httpx.HTTPError:
            raise HTTPException(503, 'Could not read the uploaded document. Try again shortly.') from None
        finally:
            if received:
                try:
                    await _delete(client, base, bucket, headers, [name])
                except httpx.HTTPError:
                    logger.warning('Temporary document upload cleanup deferred to scheduled cleanup.')


async def purge_expired_uploads():
    base, bucket, headers = _storage()
    cutoff = int(time.time()) - _TTL - 3600
    removed = 0
    # The configured bucket is dedicated to these timestamped, flat object names.
    async with httpx.AsyncClient(timeout=15) as client:
        for _ in range(10):
            response = await client.post(f'{base}/object/list/{quote(bucket, safe="")}', headers=headers,
                json={'limit': 100, 'offset': 0, 'sortBy': {'column': 'name', 'order': 'asc'}})
            response.raise_for_status()
            names = [item.get('name', '') for item in response.json()]
            expired = [name for name in names if _OBJECT.fullmatch(name) and int(name.split('-', 1)[0]) < cutoff]
            if not expired:
                break
            await _delete(client, base, bucket, headers, expired)
            removed += len(expired)
    return removed
