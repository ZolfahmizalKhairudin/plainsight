"""Editor privacy, export integrity, concurrency and mocked grounded rewrite checks."""
import asyncio
import io
import json
from zipfile import ZipFile
from xml.etree import ElementTree as ET
import pytest
from auth import create_access_token, password_tag
from database import SessionLocal
from helpers import register_user
from models import User
from services import document_editor as editor
from services.documents import extract_document_details
from test_app import pdf_bytes

TEXT = 'The supplier may terminate this agreement without cause or prior notice at any time. The customer pays valid invoices within 30 days.'
BODY = {'title': 'Private services agreement', 'text': TEXT, 'original_text': TEXT, 'source_name': 'private-source.docx'}


def headers(data):
    return {'Authorization': 'Bearer ' + data['token']}


def admin_account(client):
    data = register_user(client, 'editoradmin@example.com').json()
    with SessionLocal() as db:
        user = db.get(User, data['user']['id']); user.is_admin = True; db.commit()
        token = create_access_token({'sub':user.id, 'pv':password_tag(user.password)})
    return {'Authorization': 'Bearer ' + token}


@pytest.mark.parametrize('method,path,payload', [
    ('GET','/edited-documents',None), ('POST','/edited-documents',BODY),
    ('GET','/edited-documents/1',None), ('PUT','/edited-documents/1',{'title':'x','text':TEXT,'expected_revision':1}),
    ('DELETE','/edited-documents/1',None), ('POST','/document-editor/suggestions',{'text':TEXT}),
    ('POST','/document-editor/export',{'title':'x','text':TEXT,'format':'docx'}),
    ('POST','/document-editor/import',None), ('GET','/admin/paged/documents',None),
    ('DELETE','/admin/documents/1',None),
])
def test_editor_requires_auth(client, method, path, payload):
    assert client.request(method, '/api' + path, json=payload).status_code == 401


@pytest.mark.parametrize('kind', ['txt','docx','pdf','utf16'])
def test_supported_uploads(client, registered, kind):
    _, auth = registered
    data = TEXT.encode('utf-16' if kind=='utf16' else 'utf-8')
    extension = 'txt' if kind=='utf16' else kind
    if kind=='docx': data = editor.export_docx(TEXT)
    if kind=='pdf': data = pdf_bytes(TEXT)
    response = client.post('/api/document-editor/import',headers=auth,files={'file':('../agreement.'+extension,data)})
    assert response.status_code == 200,response.text
    result = response.json()
    assert 'supplier' in result['text'] and result['original_text']==result['text']
    assert result['source_name']=='agreement.'+extension
    assert response.headers['cache-control']=='no-store'
    assert client.get('/api/edited-documents',headers=auth).json()==[]  # import is a preview until Save


@pytest.mark.parametrize('name,content,expected', [
    pytest.param('bad.exe', b'bad', 422, id='unsupported-extension'),
    pytest.param('bad.pdf', b'%PDF broken', 422, id='invalid-pdf'),
    pytest.param('empty.txt', b'', 422, id='empty-file'),
    pytest.param('large.txt', b'x' * (10 * 1024 * 1024 + 1), 413, id='over-upload-limit'),
])
def test_invalid_upload_preserves_saved_document(client, registered, name, content, expected):
    auth=registered[1]
    saved=client.post('/api/edited-documents',headers=auth,json=BODY).json()
    response=client.post('/api/document-editor/import',headers=auth,files={'file':(name,content)})
    assert response.status_code==expected,response.text
    assert client.get(f"/api/edited-documents/{saved['id']}",headers=auth).json()['text']==TEXT


def test_owner_saves_original_and_stale_saves_are_refused(client, registered):
    auth=registered[1]
    response=client.post('/api/edited-documents',headers=auth,json=BODY)
    assert response.status_code==201,response.text
    row=response.json();url=f"/api/edited-documents/{row['id']}"
    change={'title':'Revised contract','text':TEXT+' Additional agreed wording.','expected_revision':row['revision']}
    updated=client.put(url,headers=auth,json=change)
    assert updated.status_code==200,updated.text
    assert updated.json()['revision']==2 and updated.json()['original_text']==TEXT
    assert client.put(url,headers=auth,json=change).status_code==409
    assert client.get(url,headers=auth).json()['text']==change['text']
    assert client.put(url,headers=auth,json={**change,'expected_revision':2,'original_text':'tampered'}).status_code==422
    assert client.get(url,headers=auth).headers['cache-control']=='no-store'
    assert client.delete(url,headers=auth).status_code==200
    assert client.get(url,headers=auth).status_code==404


def test_other_users_and_admins_cannot_read_or_edit(client, registered):
    auth=registered[1];row=client.post('/api/edited-documents',headers=auth,json=BODY).json()
    other=headers(register_user(client,'editorother@example.com').json());admin=admin_account(client)
    url=f"/api/edited-documents/{row['id']}"
    for outsider in [other,admin]:
        assert client.get('/api/edited-documents',headers=outsider).json()==[]
        assert client.get(url,headers=outsider).status_code==404
        assert client.put(url,headers=outsider,json={'title':'Changed','text':'changed','expected_revision':1}).status_code==404
        assert client.delete(url,headers=outsider).status_code==404
    assert client.get('/api/admin/paged/documents',headers=auth).status_code==403
    censored=client.get('/api/admin/paged/documents',headers=admin)
    assert censored.status_code==200 and censored.json()['items'][0]['title']=='Private document'
    assert all(secret not in censored.text for secret in [BODY['title'],BODY['source_name'],TEXT])
    assert client.get('/api/admin/paged/documents?search=Private%20services',headers=admin).json()['items']==[]
    # The delete-only route returns 405 in the API and 404 with the SPA fallback mounted.
    assert client.get(f"/api/admin/documents/{row['id']}",headers=admin).status_code in {404, 405}
    assert client.delete(f"/api/admin/documents/{row['id']}",headers=auth).status_code==403
    assert client.delete(f"/api/admin/documents/{row['id']}",headers=admin).status_code==200
    assert client.get(url,headers=auth).status_code==404


def test_account_deletion_cascades_editor_documents(client, registered):
    auth=registered[1];row=client.post('/api/edited-documents',headers=auth,json=BODY).json()
    assert client.delete('/api/auth/me',headers=auth).status_code==200
    with SessionLocal() as db: assert db.get(editor.EditedDocument,row['id']) is None


@pytest.mark.parametrize('format', ['docx','txt'])
def test_download_includes_current_unsaved_unicode_text_only(client, registered, format):
    auth=registered[1]
    text='Perjanjian baharu 😊\n\n  Pembayaran RM1,500 & <terms> dengan \"syarat\".\nBaris\tdengan tab.\n'
    response=client.post('/api/document-editor/export',headers=auth,json={'title':'Sewa / "rumah" — baharu','text':text,'format':format})
    assert response.status_code==200,response.text
    assert response.headers['cache-control']=='no-store'
    assert 'filename*=UTF-8' in response.headers['content-disposition']
    assert 'text/plain' in response.headers['content-type'] if format=='txt' else 'wordprocessingml' in response.headers['content-type']
    if format=='txt': assert response.content.decode('utf-8-sig')==text
    else:
        with ZipFile(io.BytesIO(response.content)) as archive:
            assert archive.testzip() is None
            root=ET.fromstring(archive.read('word/document.xml'))
            ns='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
            lines=[]
            for p in root.iter(ns+'p'):
                lines.append(''.join('\t' if n.tag==ns+'tab' else n.text or '' for n in p.iter() if n.tag in {ns+'t',ns+'tab'}))
            assert '\n'.join(lines)==text
        assert 'Pembayaran RM1,500' in extract_document_details('export.docx',response.content).text
    assert client.get('/api/edited-documents',headers=auth).json()==[]


@pytest.mark.parametrize('change', [{'title':' '},{'text':' '},{'text':'a'*100001},{'text':'broken\x00xml'},{'title':'x\ny'},{'text':'\ud800'}])
def test_document_validation(client, registered, change):
    response=client.post('/api/edited-documents',headers={**registered[1],'Content-Type':'application/json'},content=json.dumps({**BODY,**change}))
    assert response.status_code==422


def improvement(original=None, replacement=None, changes_terms=False):
    original=original or TEXT.split(' The customer')[0]
    return editor.Improvement(title='Clarify termination notice',original=original,
        replacement=replacement or 'The supplier may terminate this agreement after giving [AGREE NOTICE PERIOD] written notice.',
        reason='Specify an agreed notice period so both parties understand the procedure.',changes_terms=changes_terms)


@pytest.mark.parametrize('verdict,count', [('supported',1),('uncertain',0),('dismissed',0)])
def test_two_pass_suggestions_and_whole_document_check(monkeypatch, verdict, count):
    monkeypatch.setenv('GEMINI_API_KEY','test-only-key');calls=[]
    async def mock(system,payload,schema,key,**kwargs):
        calls.append(payload)
        if schema is editor.ProposedImprovements:return schema(suggestions=[improvement()])
        return schema(decisions=[{'index':0,'verdict':verdict}])
    monkeypatch.setattr(editor,'request_json',mock)
    result=asyncio.run(editor.suggest_improvements(TEXT))
    assert result['method']=='ai' and len(result['suggestions'])==count and len(calls)==2
    assert all(call['document']==TEXT for call in calls)
    if count:
        item=result['suggestions'][0]
        assert TEXT[item['start']:item['end']]==item['original']
        assert item['changes_terms'] is True  # placeholder requires confirmation regardless of model flag


def test_invented_or_repeated_quotes_are_not_rewrites(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY','test-only-key')
    async def mock(system,payload,schema,key,**kwargs):
        assert schema is editor.ProposedImprovements
        return schema(suggestions=[improvement('An invented sentence absent from the uploaded agreement.')])
    monkeypatch.setattr(editor,'request_json',mock)
    result=asyncio.run(editor.suggest_improvements(TEXT))
    assert result['method']=='rules' and result['reason']=='validation_failed'
    assert all(item['replacement'] is None for item in result['suggestions'])
    assert editor.anchor(TEXT+' '+TEXT,TEXT) is None


def test_invalid_second_pass_falls_back_without_unverified_rewrites(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY','test-only-key')
    async def mock(system,payload,schema,key,**kwargs):
        if schema is editor.ProposedImprovements:return schema(suggestions=[improvement()])
        return schema(decisions=[])
    monkeypatch.setattr(editor,'request_json',mock)
    result=asyncio.run(editor.suggest_improvements(TEXT))
    assert result['method']=='rules'
    assert all(item['replacement'] is None for item in result['suggestions'])


def test_ai_outage_and_unconfigured_provider_still_allow_manual_improvements(monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY','')
    result=asyncio.run(editor.suggest_improvements(TEXT))
    assert result['method']=='rules' and result['suggestions']
    assert all(item['original'] in TEXT and item['replacement'] is None for item in result['suggestions'])
    monkeypatch.setenv('GEMINI_API_KEY','test-only-key')
    async def fail(*args,**kwargs):raise ValueError('provider rejected')
    monkeypatch.setattr(editor,'request_json',fail)
    assert asyncio.run(editor.suggest_improvements(TEXT))['reason']=='ai_unavailable'


def test_unicode_anchor_and_changed_commercial_numbers():
    text='😊 '+TEXT
    location=editor.anchor(text,TEXT)
    assert location['start']==3 and location['end']==3+len(TEXT)
    assert editor.changed_numbers('Pay RM1,500 within 30 days','Pay RM1,500 within 7 days')
    assert not editor.changed_numbers('30 days to pay','Payment within 30 days')


def test_review_endpoint_is_private_and_does_not_save(client, registered):
    response=client.post('/api/document-editor/suggestions',headers=registered[1],json={'text':TEXT})
    assert response.status_code==200 and response.json()['method']=='rules'
    assert response.headers['cache-control']=='no-store'
    assert client.get('/api/edited-documents',headers=registered[1]).json()==[]


def test_quotes_match_text_with_irregular_spacing(monkeypatch):
    # Imported documents keep runs of spaces and broken lines; the AI quotes them with single spaces.
    text = TEXT + '\n\nKegagalan   membuat   bayaran   penuh   akan\n    menyebabkan perjanjian ini terbatal dan wang yang telah dibayar tidak dikembalikan.'
    quote = 'Kegagalan membuat bayaran penuh akan menyebabkan perjanjian ini terbatal dan wang yang telah dibayar tidak dikembalikan.'
    monkeypatch.setenv('GEMINI_API_KEY', 'test-only-key')
    async def mock(system, payload, schema, key, **kwargs):
        if schema is editor.ProposedImprovements:
            return schema(suggestions=[improvement(quote, 'Kegagalan membuat bayaran penuh akan menyebabkan perjanjian ini terbatal; bayaran balik ikut [AGREE TERMS].')])
        return schema(decisions=[{'index': 0, 'verdict': 'supported'}])
    monkeypatch.setattr(editor, 'request_json', mock)
    result = asyncio.run(editor.suggest_improvements(text))
    assert result['method'] == 'ai' and len(result['suggestions']) == 1
    item = result['suggestions'][0]
    # The returned passage is the text as written, so the editor can replace it in place.
    assert text[item['start']:item['end']] == item['original'] and '   ' in item['original']
    # A passage that appears twice is ambiguous, however it is spaced.
    assert editor.find_passage(text + '\n' + text, quote) == (None, None)
