"""Administrator privileges must never bypass document ownership."""
import copy
import pytest
from auth import create_access_token, password_tag
from database import SessionLocal
from helpers import register_user
from models import User
from test_precision import BRIEF, DOC


@pytest.fixture
def private_documents(client, registered):
    owner, headers = registered
    admin_data = register_user(client, 'admin@example.com').json()
    with SessionLocal() as db:
        admin = db.get(User, admin_data['user']['id'])
        admin.is_admin = True
        db.commit()
        token = create_access_token({'sub': admin.id, 'pv': password_tag(admin.password)})
    admin_headers = {'Authorization': 'Bearer ' + token}
    analysis = client.post('/api/analyse', headers=headers, json={
        'text': 'The company may terminate this private agreement without notice at any time.',
        'file_name': 'private-owner-contract.txt'}).json()
    body = {'brief': BRIEF, 'document': copy.deepcopy(DOC)}
    draft = client.post('/api/agreements', headers=headers, json=body).json()
    return headers, admin_headers, owner['user']['id'], analysis['id'], draft['id'], body


@pytest.mark.parametrize('method,path', [
    ('GET', '/admin/analyses/{a}'), ('GET', '/admin/analyses/{a}/source'),
    ('GET', '/admin/agreements/{d}'), ('GET', '/admin/agreements/{d}/edit'),
    ('PUT', '/admin/agreements/{d}/edit'),
])
def test_admin_document_routes_are_forbidden(client, private_documents, method, path):
    owner, admin, _, a, d, body = private_documents
    url = '/api' + path.format(a=a, d=d)
    response = client.request(method, url, headers=admin, json={'document': body['document'], 'version': 'test'})
    assert response.status_code == 403, (url, response.text)
    assert client.get(f'/api/analyses/{a}', headers=owner).status_code == 200
    assert client.get(f'/api/agreements/{d}', headers=owner).status_code == 200


@pytest.mark.parametrize('method,path', [
    ('GET', '/analyses/{a}'), ('GET', '/analyses/{a}/source'),
    ('GET', '/analyses/{a}/chat'), ('POST', '/analyses/{a}/chat'),
    ('DELETE', '/analyses/{a}'), ('POST', '/analyses/{a}/email'), ('GET', '/agreements/{d}'),
    ('PUT', '/agreements/{d}'), ('DELETE', '/agreements/{d}'),
    ('GET', '/agreements/{d}/versions'), ('GET', '/agreements/{d}/versions/1'),
    ('GET', '/agreement-recovery/draft-{d}'),
])
def test_admin_cannot_use_owner_routes_for_other_users(client, private_documents, method, path):
    _, admin, _, a, d, body = private_documents
    response = client.request(method, '/api' + path.format(a=a,d=d), headers=admin,
        json={'question': 'What does the agreement say?'} if path.endswith('/chat') else body)
    assert response.status_code == 404, response.text


def test_admin_metadata_and_account_takeover_are_blocked(client, private_documents):
    owner, admin, uid, a, d, _ = private_documents
    dashboard = client.get('/api/admin/dashboard', headers=admin)
    assert dashboard.status_code == 200
    assert dashboard.json()['total_analyses'] == 1
    assert 'recent_analyses' not in dashboard.json()
    user = client.get(f'/api/admin/users/{uid}', headers=admin)
    assert user.status_code == 200 and 'analyses' not in user.json()
    assert 'private-owner-contract' not in dashboard.text + user.text
    assert client.get('/api/admin/paged/users', headers=admin).status_code == 200
    assert client.get('/api/admin/activity-seven-days', headers=admin).status_code == 200
    for path in ['/analyses', '/agreements']:
        assert client.get('/api' + path, headers=admin).json() == []
    assert client.put(f'/api/admin/users/{uid}',headers=admin,json={'email':'admin-takeover@example.com'}).status_code == 403
    assert client.put(f'/api/admin/users/{uid}',headers=admin,json={'company':'Updated company'}).status_code == 200
    state = {'brief': {'purpose': 'Private recovery'}, 'draft': None}
    assert client.put('/api/agreement-recovery/new',headers=owner,json={'revision':0,'state':state}).status_code == 200
    assert client.get('/api/agreement-recoveries/latest',headers=admin).json()['state'] is None
    comparison = {'before':{'kind':'draft','id':d},'after':{'kind':'analysis','id':a}}
    assert client.post('/api/comparisons',headers=admin,json=comparison).status_code == 404


def test_admin_keeps_access_to_own_documents(client, private_documents):
    _, admin, _, _, _, body = private_documents
    own = client.post('/api/agreements',headers=admin,json=body)
    assert own.status_code == 201
    did = own.json()['id']
    assert client.get(f'/api/agreements/{did}',headers=admin).status_code == 200
    assert client.delete(f'/api/agreements/{did}',headers=admin).status_code == 200
    analysis = client.post('/api/analyse',headers=admin,json={'text':'A company may terminate the agreement without notice at any time.','file_name':'own.txt'})
    assert analysis.status_code == 200
    aid = analysis.json()['id']
    assert client.get(f'/api/analyses/{aid}/chat',headers=admin).status_code == 200
    assert client.get(f'/api/analyses/{aid}/source',headers=admin).status_code == 200


@pytest.mark.parametrize('path,key', [
    ('/admin/analyses', None), ('/admin/paged/analyses', 'items'),
    ('/admin/agreements', 'items'), ('/admin/agreements-search', 'items'),
])
def test_censored_admin_lists(client, private_documents, path, key):
    owner, admin, _, a, d, body = private_documents
    response = client.get('/api' + path, headers=admin)
    assert response.status_code == 200
    rows = response.json()[key] if key else response.json()
    assert len(rows) == 1
    row = rows[0]
    assert row.get('file_name', row.get('title')) == 'Private document'
    assert row['id'] == (d if 'agreements' in path else a)
    assert not set(row) & {'brief','document','flags','summary','categories','risk_score','risk_level','agreement_type'}
    assert 'private-owner-contract' not in response.text
    assert body['document']['title'] not in response.text
    assert client.get('/api' + path, headers=owner).status_code == 403
    assert client.get('/api' + path).status_code == 401
    # A censored title cannot be guessed by using the search endpoint as an oracle.
    for hidden in ['private-owner-contract', body['document']['title']]:
        search = client.get('/api' + path, headers=admin, params={'search':hidden})
        if path == '/admin/agreements':
            continue  # This legacy listing has no search functionality.
        matches = search.json()[key] if key else search.json()
        assert matches == []
    # Owners still see the original titles through their normal routes.
    assert client.get(f'/api/analyses/{a}',headers=owner).json()['file_name'] == 'private-owner-contract.txt'
    assert client.get(f'/api/agreements/{d}',headers=owner).json()['document']['title'] == body['document']['title']


@pytest.mark.parametrize('path', [
    '/admin/analyses/{a}', '/admin/agreements/{d}/delete', '/admin/agreements/{d}/edit',
])
def test_admin_can_delete_without_reading_content(client, private_documents, path):
    owner, admin, _, a, d, _ = private_documents
    url = '/api' + path.format(a=a,d=d)
    assert client.delete(url).status_code == 401
    assert client.delete(url,headers=owner).status_code == 403
    assert client.delete(url,headers=admin).status_code == 200
    assert client.delete(url,headers=admin).status_code == 404
    is_analysis = 'analyses' in path
    target = f'/api/analyses/{a}' if is_analysis else f'/api/agreements/{d}'
    assert client.get(target,headers=owner).status_code == 404
    if is_analysis:
        assert client.get(target + '/source',headers=owner).status_code == 404
        assert client.get(target + '/chat',headers=owner).status_code == 404
    else:
        from services.agreement_history import AgreementVersion
        from services.agreement_builder import AgreementDraft
        with SessionLocal() as db:
            assert db.query(AgreementVersion).filter_by(draft_id=d).count() == 0
            assert db.get(AgreementDraft,d) is None
