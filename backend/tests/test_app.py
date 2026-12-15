import asyncio
import io
import json
from datetime import datetime, timedelta, timezone
from zipfile import ZipFile

import bcrypt
import httpx
import pytest
from jose import jwt
from PIL import Image
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from auth import ALGORITHM, SECRET_KEY, create_access_token
from config import UPLOAD_DIR
from database import SessionLocal, database_url
from models import User
from services import analysis as service
from helpers import register_user

CONTRACT = 'The company may terminate this agreement at any time without cause. Payment is due within 30 days for services delivered.'


def analyse(client, headers, text=CONTRACT):
    response = client.post('/api/analyse', headers=headers, json={
        'text': text, 'file_name': 'contract.txt', 'file_size': len(text.encode()),
    })
    assert response.status_code == 200, response.text
    return response.json()['id']


def admin_headers(client):
    result = register_user(client, 'admin@example.com', first='Admin', last='User').json()
    with SessionLocal() as db:
        db.get(User, result['user']['id']).is_admin = True
        db.commit()
    return {'Authorization': f"Bearer {result['token']}"}


def pdf_bytes(text):
    writer = PdfWriter()
    page = writer.add_blank_page(width=612, height=792)
    font = DictionaryObject({NameObject('/Type'): NameObject('/Font'), NameObject('/Subtype'): NameObject('/Type1'), NameObject('/BaseFont'): NameObject('/Helvetica')})
    page[NameObject('/Resources')] = DictionaryObject({NameObject('/Font'): DictionaryObject({NameObject('/F1'): font})})
    stream = DecodedStreamObject()
    stream.set_data(f'BT /F1 12 Tf 20 750 Td ({text}) Tj ET'.encode('ascii'))
    page[NameObject('/Contents')] = stream
    output = io.BytesIO()
    writer.write(output)
    return output.getvalue()


def docx_bytes(text):
    output = io.BytesIO()
    with ZipFile(output, 'w') as archive:
        archive.writestr('word/document.xml', f'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>{text}</w:t></w:r></w:p></w:body></w:document>')
    return output.getvalue()


def test_registration_login_and_protected_requests(client, registered):
    data, headers = registered
    payload = jwt.decode(data['token'], SECRET_KEY, algorithms=[ALGORITHM])
    assert payload['sub'] == str(data['user']['id'])
    assert data['user']['created_at']
    assert 'password' not in data['user']
    assert client.get('/api/auth/me', headers=headers).status_code == 200
    assert client.get('/api/analyses', headers=headers).json() == []
    login = client.post('/api/auth/login', json={'email': ' USER@EXAMPLE.COM ', 'password': 'Password123'})
    assert login.status_code == 200
    assert client.get('/api/auth/me', headers={'Authorization': 'Bearer ' + login.json()['token']}).status_code == 200
    assert client.post('/api/auth/login', json={'email': 'user@example.com', 'password': 'wrong'}).status_code == 401


@pytest.mark.parametrize('payload', [{}, {'sub': 1}, {'sub': 'abc'}, {'sub': '-1'}, {'sub': '99999999999999999999'}, {'sub': ['1']}])
def test_malformed_tokens_fail_cleanly(client, registered, payload):
    payload = {**payload, 'exp': datetime.now(timezone.utc) + timedelta(hours=1)}
    token = jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)
    assert client.get('/api/analyses', headers={'Authorization': 'Bearer ' + token}).status_code == 401


def test_expired_missing_and_deleted_user_tokens(client, registered):
    data, headers = registered
    assert client.get('/api/analyses').status_code == 401
    expired = create_access_token({'sub': data['user']['id']}, timedelta(seconds=-1))
    assert client.get('/api/auth/me', headers={'Authorization': 'Bearer ' + expired}).status_code == 401
    no_expiry = jwt.encode({'sub': str(data['user']['id'])}, SECRET_KEY, algorithm=ALGORITHM)
    assert client.get('/api/auth/me', headers={'Authorization': 'Bearer ' + no_expiry}).status_code == 401
    assert client.delete('/api/auth/me', headers=headers).status_code == 200
    assert client.get('/api/auth/me', headers=headers).status_code == 401


@pytest.mark.parametrize('password', ['short', 'a' * 73, '😀' * 19])
def test_password_validation(client, password):
    response = client.post('/api/auth/register', json={'name': 'Test', 'email': 'test@example.com', 'password': password})
    assert response.status_code == 422


def test_existing_laravel_bcrypt_hash_and_malformed_hash(client, registered):
    data, _ = registered
    with SessionLocal() as db:
        user = db.get(User, data['user']['id'])
        user.password = bcrypt.hashpw(b'Legacy123', bcrypt.gensalt()).decode().replace('$2b$', '$2y$', 1)
        db.commit()
    assert client.post('/api/auth/login', json={'email': 'user@example.com', 'password': 'Legacy123'}).status_code == 200
    with SessionLocal() as db:
        db.get(User, data['user']['id']).password = 'unsupported-hash'
        db.commit()
    assert client.post('/api/auth/login', json={'email': 'user@example.com', 'password': 'Legacy123'}).status_code == 401


def test_profile_duplicate_email_password_and_no_privilege_escalation(client, registered):
    data, headers = registered
    register_user(client, 'other@example.com')
    assert client.put('/api/auth/me', headers=headers, json={'email': 'OTHER@example.com'}).status_code == 400
    assert client.put('/api/auth/me', headers=headers, json={'first_name': None}).status_code == 422
    assert client.put('/api/auth/me', headers=headers, json={'email': 'not-an-email'}).status_code == 422
    result = client.put('/api/auth/me', headers=headers, json={'first_name': 'Updated', 'last_name': 'User', 'is_admin': True})
    assert result.status_code == 200
    assert result.json()['name'] == 'Updated User'
    assert result.json()['is_admin'] is False
    assert client.put('/api/auth/me/password', headers=headers, json={}).status_code == 422
    assert client.put('/api/auth/me/password', headers=headers, json={'current_password': 'wrong', 'password': 'NewPassword123'}).status_code == 400
    assert client.put('/api/auth/me/password', headers=headers, json={'current_password': 'Password123', 'password': 'NewPassword123'}).status_code == 200
    assert client.post('/api/auth/login', json={'email': 'user@example.com', 'password': 'NewPassword123'}).status_code == 200
    assert client.post('/api/auth/login', json={'email': 'user@example.com', 'password': 'Password123'}).status_code == 401


def test_duplicate_registration(client, registered):
    response = register_user(client, 'user@example.com', username='another_user')
    assert response.status_code == 409


def test_analysis_ownership_and_admin_detail(client, registered):
    _, owner = registered
    analysis_id = analyse(client, owner)
    result = client.get(f'/api/analyses/{analysis_id}', headers=owner).json()
    assert result['ai_powered'] is True
    assert result['flags'][0]['title'] == 'Termination without notice or cause'
    admin = admin_headers(client)
    assert client.get(f'/api/analyses/{analysis_id}', headers=admin).status_code == 404
    assert client.delete(f'/api/analyses/{analysis_id}', headers=admin).status_code == 404
    assert client.get(f'/api/admin/analyses/{analysis_id}', headers=owner).status_code == 403
    assert client.get(f'/api/admin/analyses/{analysis_id}', headers=admin).status_code == 403
    assert client.get('/api/admin/dashboard', headers=admin).json()['total_analyses'] == 1
    assert client.delete(f'/api/admin/analyses/{analysis_id}', headers=admin).status_code == 200
    assert client.get('/api/analyses', headers=owner).json() == []


@pytest.mark.parametrize('filename,content', [('contract.txt', CONTRACT.encode()), ('contract.pdf', pdf_bytes(CONTRACT)), ('contract.docx', docx_bytes(CONTRACT)), ('contract.txt', CONTRACT.encode('utf-16'))])
def test_document_uploads(client, registered, filename, content):
    _, headers = registered
    response = client.post('/api/analyse/upload', headers=headers, files={'file': (filename, content)})
    assert response.status_code == 200, response.text
    result = client.get('/api/analyses/' + str(response.json()['id']), headers=headers).json()
    assert result['file_name'] == filename
    assert result['file_size'] == len(content)
    assert result['flags'][0]['title'] == 'Termination without notice or cause'


@pytest.mark.parametrize('filename,content,status', [
    pytest.param('x.exe', b'not text', 422, id='unsupported-extension'),
    pytest.param('empty.txt', b'', 422, id='empty-file'),
    pytest.param('x.pdf', b'invalid PDF', 422, id='invalid-pdf'),
    pytest.param('x.docx', b'bad zip', 422, id='invalid-docx'),
    pytest.param('x.txt', b'short', 422, id='text-too-short'),
    pytest.param('x.txt', b'x' * (10 * 1024 * 1024 + 1), 413, id='over-upload-limit'),
    pytest.param('x.txt', b'x' * 100001, 422, id='over-text-limit'),
])
def test_bad_document_uploads(client, registered, filename, content, status):
    response = client.post('/api/analyse/upload', headers=registered[1], files={'file': (filename, content)})
    assert response.status_code == status, response.text
    assert client.get('/api/analyses', headers=registered[1]).json() == []


def test_scanned_and_password_protected_pdf(client, registered):
    writer = PdfWriter()
    writer.add_blank_page(width=100, height=100)
    content = io.BytesIO()
    writer.write(content)
    result = client.post('/api/analyse/upload', headers=registered[1], files={'file': ('scan.pdf', content.getvalue())})
    assert result.status_code == 422
    assert 'readable' in result.json()['detail']
    writer.encrypt('secret')
    encrypted = io.BytesIO()
    writer.write(encrypted)
    result = client.post('/api/analyse/upload', headers=registered[1], files={'file': ('locked.pdf', encrypted.getvalue())})
    assert result.status_code == 422
    assert 'password-protected' in result.json()['detail']


def test_avatar_cover_limits_validation_and_cleanup(client, registered):
    _, headers = registered
    image = io.BytesIO()
    Image.new('RGB', (10, 10), 'blue').save(image, 'PNG')
    result = client.post('/api/users/avatar', headers=headers, files={'file': ('avatar.jpg', image.getvalue())})
    assert result.status_code == 200
    avatar = result.json()['avatar']
    assert avatar.endswith('.png')  # Content determines the extension.
    assert client.get('/uploads/' + avatar).status_code == 200
    assert client.post('/api/users/avatar', headers=headers, files={'file': ('bad.png', b'not-an-image')}).status_code == 422
    assert client.post('/api/users/avatar', headers=headers, files={'file': ('big.png', b'x' * (2 * 1024 * 1024 + 1))}).status_code == 413
    assert client.delete('/api/users/avatar', headers=headers).status_code == 200
    assert not (UPLOAD_DIR / avatar).exists()
    cover = client.post('/api/users/cover', headers=headers, files={'file': ('cover.png', image.getvalue())}).json()['cover']
    analysis_id = analyse(client, headers)
    admin = admin_headers(client)
    assert client.delete('/api/auth/me', headers=headers).status_code == 200
    assert not (UPLOAD_DIR / cover).exists()
    assert client.get(f'/api/analyses/{analysis_id}', headers=headers).status_code == 401
    assert client.get(f'/api/admin/analyses/{analysis_id}', headers=admin).status_code == 403


def test_gif_crop_keeps_every_frame(client, registered):
    _, headers = registered
    frames = [Image.new('RGB', (40, 20), colour) for colour in ('red', 'blue')]
    gif = io.BytesIO()
    frames[0].save(gif, 'GIF', save_all=True, append_images=frames[1:], duration=100, loop=0)
    upload = lambda crop: client.post('/api/users/avatar', headers=headers, data={'crop': crop},
                                      files={'file': ('avatar.gif', gif.getvalue())})
    result = upload('20,0,20,20')
    assert result.status_code == 200, result.text
    with Image.open(UPLOAD_DIR / result.json()['avatar']) as saved:
        assert saved.size == (20, 20)
        assert saved.n_frames == 2
        assert saved.convert('RGB').getpixel((10, 10))[0] > 200  # first frame is red
    assert upload('30,0,20,20').status_code == 422  # past the right edge
    assert upload('not-a-crop').status_code == 422


def test_admin_search_update_and_self_protection(client, registered):
    data, _ = registered
    headers = admin_headers(client)
    admin_id = client.get('/api/auth/me', headers=headers).json()['id']
    assert len(client.get('/api/admin/users', headers=headers, params={'search': 'user@example.com'}).json()) == 1
    assert client.put(f'/api/admin/users/{data["user"]["id"]}', headers=headers, json={'email': 'admin@example.com'}).status_code == 403
    assert client.put(f'/api/admin/users/{admin_id}', headers=headers, json={'is_admin': False}).status_code == 400
    assert client.delete(f'/api/admin/users/{admin_id}', headers=headers).status_code == 400
    assert client.put(f'/api/admin/users/{data["user"]["id"]}', headers=headers, json={'company': 'Updated Co'}).status_code == 200
    assert client.delete(f'/api/admin/users/{data["user"]["id"]}', headers=headers).status_code == 200


def test_health_docs_and_local_assets(client, monkeypatch):
    assert client.get('/api/health').json()['ai_configured'] is False
    monkeypatch.setenv('GEMINI_API_KEY', 'YOUR_GEMINI_API_KEY')
    assert client.get('/api/health').json()['ai_configured'] is False
    monkeypatch.setenv('GEMINI_API_KEY', 'configured-test-value')
    assert client.get('/api/health').json()['ai_configured'] is True
    docs = client.get('/docs').text
    assert '/docs-assets/swagger-ui-bundle.js' in docs
    assert 'cdn.jsdelivr.net' not in docs
    assert client.get('/docs-assets/swagger-ui-bundle.js').status_code == 200
    assert client.get('/docs-assets/swagger-ui.css').status_code == 200
    assert client.get('/openapi.json').json()['components']['securitySchemes']['HTTPBearer']['scheme'] == 'bearer'
    assert client.get('/api/nonexistent').status_code == 404


def test_mysql_password_special_characters(monkeypatch):
    monkeypatch.delenv('DATABASE_URL')
    monkeypatch.setenv('DB_CONNECTION', 'mysql')
    monkeypatch.setenv('DB_PASSWORD', 'p@ss:word/#?%')
    url = database_url()
    assert url.password == 'p@ss:word/#?%'
    assert url.drivername == 'mysql+pymysql'


def test_multiline_rules_and_unscored_categories():
    result = service.regex_analyse(CONTRACT.replace('terminate this', 'terminate\nthis'), 'x', 0, 30, 5)
    assert any(f['risk'] == 'high' for f in result['flags'])
    result = service.regex_analyse('Force majeure applies to this agreement.', 'x', 0, 7, 5)
    assert all(value == 0 for value in result['categories'].values())


@pytest.mark.parametrize('mode', ['valid', 'recovers_from_503', 'invalid_json', 'invalid_fields', 'http_error', 'timeout'])
def test_gemini_review_required(monkeypatch, mode):
    monkeypatch.setenv('GEMINI_API_KEY', 'test-key')
    valid = {'flags': [{'title': 'Termination', 'text': CONTRACT.split('. ')[0] + '.', 'explanation': 'Termination appears possible without cause.', 'risk': 'high', 'category': 'termination', 'suggestion': 'Review notice and continuity.', 'severity_reason': 'High because only one party can end it at will.'}]}
    calls = 0
    class FakeClient:
        def __init__(self, **kwargs): pass
        async def __aenter__(self): return self
        async def __aexit__(self, *args): pass
        async def post(self, *args, **kwargs):
            nonlocal calls
            calls += 1
            if mode == 'timeout': raise httpx.TimeoutException('timeout')
            assert kwargs['json']['response_format']['type'] == 'json_schema'
            assert kwargs['json']['temperature'] == 0.1  # both review passes run near-deterministic
            if mode == 'http_error' or (mode == 'recovers_from_503' and calls == 1):
                return httpx.Response(503)
            stage = kwargs['json']['response_format']['json_schema']['name']
            data = valid if stage == 'CandidateReport' else {'decisions': [{'index': 0, 'verdict': 'supported', 'risk': 'high', 'reason': 'The complete clause allows termination without cause.', 'risk_reason': 'High because only one party can end it at will.', 'context_quotes': []}], 'limitations': []}
            if mode == 'invalid_fields': data = {'flags': [None]}
            content = 'not json' if mode == 'invalid_json' else json.dumps(data)
            return httpx.Response(200, json={'choices': [{'finish_reason': 'stop', 'message': {'content': content}}]})

    monkeypatch.setattr(httpx, 'AsyncClient', FakeClient)
    async def no_wait(seconds): pass
    monkeypatch.setattr(asyncio, 'sleep', no_wait)
    if mode in {'valid', 'recovers_from_503'}:
        result = asyncio.run(service.analyse(CONTRACT, 'test.txt', len(CONTRACT)))
        assert result['ai_powered'] is True
        assert result['flags'][0]['id'] == 'flag_0'
        assert calls == (3 if mode == 'recovers_from_503' else 2)
    else:
        with pytest.raises(service.GeminiReviewError):
            asyncio.run(service.analyse(CONTRACT, 'test.txt', len(CONTRACT)))
        assert calls == (4 if mode == 'http_error' else 1)  # 3 on the main model, 1 on the backup


def test_gemini_busy_is_retried_for_every_caller(monkeypatch):
    from pydantic import BaseModel
    from services import gemini_json

    class Answer(BaseModel):
        ok: bool

    statuses = [503, 503, 200]
    waits = []
    class FakeClient:
        def __init__(self, **kwargs): pass
        async def __aenter__(self): return self
        async def __aexit__(self, *args): pass
        async def post(self, *args, **kwargs):
            status = statuses.pop(0)
            if status != 200: return httpx.Response(status)
            return httpx.Response(200, json={'choices': [{'finish_reason': 'stop', 'message': {'content': '{"ok": true}'}}]})

    async def no_wait(seconds): waits.append(seconds)
    monkeypatch.setattr(httpx, 'AsyncClient', FakeClient)
    monkeypatch.setattr(gemini_json.asyncio, 'sleep', no_wait)
    # Drafting calls pass no retry option, so busy answers must be retried by default.
    result = asyncio.run(gemini_json.request_json('system', {}, Answer, 'key'))
    assert result.ok is True
    assert statuses == [] and len(waits) == 2


@pytest.mark.parametrize('backup', [None, 'gemini-backup', 'gemini-main'])
def test_busy_model_falls_back_to_backup(monkeypatch, backup):
    from pydantic import BaseModel
    from services import gemini_json

    class Answer(BaseModel):
        ok: bool

    models = []
    class FakeClient:
        def __init__(self, **kwargs): pass
        async def __aenter__(self): return self
        async def __aexit__(self, *args): pass
        async def post(self, *args, **kwargs):
            models.append(kwargs['json']['model'])
            if kwargs['json']['model'] == 'gemini-main': return httpx.Response(503)
            return httpx.Response(200, json={'choices': [{'finish_reason': 'stop', 'message': {'content': '{"ok": true}'}}]})

    async def no_wait(seconds): pass
    monkeypatch.setattr(httpx, 'AsyncClient', FakeClient)
    monkeypatch.setattr(gemini_json.asyncio, 'sleep', no_wait)
    monkeypatch.setenv('GEMINI_MODEL', 'gemini-main')
    if backup: monkeypatch.setenv('GEMINI_FALLBACK_MODEL', backup)
    else: monkeypatch.delenv('GEMINI_FALLBACK_MODEL', raising=False)
    if backup == 'gemini-main':
        # A backup that names the main model adds nothing, so the busy error stands.
        with pytest.raises(gemini_json.GeminiReviewError):
            asyncio.run(gemini_json.request_json('system', {}, Answer, 'key'))
        assert models == ['gemini-main'] * 3
        return
    assert asyncio.run(gemini_json.request_json('system', {}, Answer, 'key')).ok is True
    assert models == ['gemini-main'] * 3 + [backup or 'gemini-3.6-flash']


def test_gemini_error_reason_is_logged(monkeypatch, caplog):
    from pydantic import BaseModel
    from services import gemini_json

    class Answer(BaseModel):
        ok: bool

    class FakeClient:
        def __init__(self, **kwargs): pass
        async def __aenter__(self): return self
        async def __aexit__(self, *args): pass
        async def post(self, *args, **kwargs):
            return httpx.Response(503, json={'error': {'message': 'The model is overloaded.'}})

    async def no_wait(seconds): pass
    monkeypatch.setattr(httpx, 'AsyncClient', FakeClient)
    monkeypatch.setattr(gemini_json.asyncio, 'sleep', no_wait)
    with pytest.raises(gemini_json.GeminiReviewError):
        asyncio.run(gemini_json.request_json('system', {}, Answer, 'key'))
    assert 'HTTP 503 (The model is overloaded.)' in caplog.text


def test_long_document_checks_the_end_instead_of_truncating(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY', 'test-key')
    text = 'Standard provisions. ' * 800 + CONTRACT

    async def review_document(system, payload, schema, key, **kwargs):
        assert payload['contract'] == text
        if schema is service.CandidateReport:
            return schema(flags=[])
        return schema(decisions=[
            service.FindingDecision(index=item['index'], verdict='supported', risk=item['risk'],
                reason='Supported in this test fixture.', risk_reason='High because the term is one-sided.', context_quotes=[])
            for item in payload['candidates']
        ], limitations=[])

    monkeypatch.setattr(service, 'request_json', review_document)
    result = asyncio.run(service.analyse(text, 'long.txt', len(text)))
    assert result['ai_powered'] is True
    assert any(flag['title'] == 'Termination without notice or cause' for flag in result['flags'])
