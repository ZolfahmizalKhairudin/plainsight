import asyncio
import json

import httpx
import pytest
from fastapi import HTTPException

from config import MAX_FILE_BYTES
from services import document_uploads as uploads


@pytest.fixture
def storage(monkeypatch):
    class Fixture:
        public = False
        expected_size = MAX_FILE_BYTES
        content = b'sample private document'
        requests = []

        def handle(self, request):
            self.requests.append(request)
            path = request.url.path.removeprefix('/storage/v1')
            if path == '/bucket/test-uploads':
                return httpx.Response(200, json={'public': self.public, 'file_size_limit': self.expected_size})
            if path.startswith('/object/upload/sign/test-uploads/'):
                assert request.headers['apikey'] == 'sb_secret_test'
                return httpx.Response(200, json={'url': f'{path}?token=storage-token'})
            if path.startswith('/object/authenticated/test-uploads/'):
                assert request.headers['apikey'] == 'sb_secret_test'
                return httpx.Response(200, content=self.content)
            if path == '/object/test-uploads' and request.method == 'DELETE':
                assert json.loads(request.content)['prefixes']
                return httpx.Response(200, json=[])
            raise AssertionError(f'Unexpected request: {request.method} {path}')

    fixture = Fixture()
    monkeypatch.setenv('SUPABASE_URL', 'https://storage.example.test')
    monkeypatch.setenv('SUPABASE_SECRET_KEY', 'sb_secret_test')
    monkeypatch.setenv('SUPABASE_STORAGE_BUCKET', 'test-images')
    monkeypatch.setenv('SUPABASE_DOCUMENT_UPLOAD_BUCKET', 'test-uploads')
    client = httpx.AsyncClient
    monkeypatch.setattr(uploads.httpx, 'AsyncClient',
                        lambda **options: client(transport=httpx.MockTransport(fixture.handle), **options))
    return fixture


def test_temporary_upload_is_bound_to_owner_and_purpose_and_removed(storage):
    upload = asyncio.run(uploads.issue_upload(7, 'sample.txt', len(storage.content), 'document'))
    assert upload['url'].startswith('https://storage.example.test/storage/v1/object/upload/sign/test-uploads/')
    assert 'sb_secret_test' not in json.dumps(upload)
    for user_id, purpose in ((8, 'document'), (7, 'cover')):
        with pytest.raises(HTTPException) as error:
            asyncio.run(uploads.receive_upload(user_id, upload['ticket'], purpose))
        assert error.value.status_code == 404
    assert len(storage.requests) == 2
    assert asyncio.run(uploads.receive_upload(7, upload['ticket'])) == ('sample.txt', storage.content)
    assert storage.requests[-1].method == 'DELETE'


@pytest.mark.parametrize('public,limit', [(True, MAX_FILE_BYTES), (False, None)])
def test_upload_signing_requires_private_bounded_bucket(storage, public, limit):
    storage.public, storage.expected_size = public, limit
    with pytest.raises(HTTPException) as error:
        asyncio.run(uploads.issue_upload(7, 'sample.txt', 50, 'document'))
    assert error.value.status_code == 503
    assert len(storage.requests) == 1


def test_incomplete_upload_is_rejected_and_removed(storage):
    upload = asyncio.run(uploads.issue_upload(7, 'sample.txt', len(storage.content) + 1, 'document'))
    with pytest.raises(HTTPException) as error:
        asyncio.run(uploads.receive_upload(7, upload['ticket']))
    assert error.value.status_code == 422
    assert storage.requests[-1].method == 'DELETE'


def test_file_larger_than_vercel_request_limit_is_consumed(storage):
    storage.content = b'a' * (8 * 1024 * 1024)
    upload = asyncio.run(uploads.issue_upload(7, 'sample.pdf', len(storage.content), 'document'))
    assert asyncio.run(uploads.receive_upload(7, upload['ticket'])) == ('sample.pdf', storage.content)
    assert storage.requests[-1].method == 'DELETE'
