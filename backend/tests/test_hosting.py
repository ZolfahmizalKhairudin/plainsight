"""Deployment-specific checks; all provider traffic is mocked."""
import importlib.util
import io
from pathlib import Path
import httpx
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from PIL import Image
from sqlalchemy import create_engine, select
from sqlalchemy.schema import CreateTable
from sqlalchemy.dialects import postgresql
from database import Base, SessionLocal, normalize_database_url
from models import User, Analysis
from services import storage, uploads
from services.contract_chat import ChatDocument
from services.agreement_builder import AgreementDraft
from helpers import register_user


def register(client, username='hostuser'):
    response = register_user(client, f'{username}@example.com', username=username, first='Host', last='User')
    assert response.status_code == 201, response.text
    data=response.json()
    return data, {'Authorization':f"Bearer {data['token']}"}


def image():
    output=io.BytesIO();Image.new('RGB',(20,20)).save(output,'PNG');return output.getvalue()


def test_postgres_urls_and_schema():
    url=normalize_database_url('postgres://postgres.ref:encoded%40pass@pooler.supabase.com:5432/postgres')
    assert url.drivername=='postgresql+psycopg' and url.password=='encoded@pass'
    assert url.query['sslmode']=='require'
    assert normalize_database_url('postgresql://a:b@host/db?sslmode=verify-full').query['sslmode']=='verify-full'
    for table in Base.metadata.sorted_tables:
        assert str(CreateTable(table).compile(dialect=postgresql.dialect()))


def test_auth_analysis_saved_agreement_admin(client,monkeypatch):
    monkeypatch.setenv('GEMINI_API_KEY','')
    user,headers=register(client)
    _,other=register(client,'otheruser')
    assert client.get('/api/ready').json()=={'status':'ready'}
    response=client.post('/api/analyse',headers=headers,json={'text':'The tenant pays rent monthly. The owner maintains the property and provides notice before termination.'})
    assert response.status_code==200,response.text
    analysis_id=response.json()['id']
    assert client.get(f'/api/analyses/{analysis_id}',headers=other).status_code==404
    draft=client.post('/api/agreements',headers=headers,json={'brief':{'agreement_type':'Tenancy','purpose':'Rent a home for a fixed term under mutually agreed conditions.'},'document':{'title':'Test draft','sections':[{'heading':'Payment','body':'Rent is payable monthly.'}]}})
    assert draft.status_code==201,draft.text
    assert client.get(f"/api/agreements/{draft.json()['id']}",headers=other).status_code==404
    assert client.get('/api/admin/activity-seven-days',headers=headers).status_code==403
    with SessionLocal() as db:
        db.get(User,user['user']['id']).is_admin=True;db.commit()
    assert len(client.get('/api/admin/activity-seven-days',headers=headers).json()['days'])==7
    assert client.get('/api/admin/agreements-search',headers=headers).json()['items'][0]['title']=='Private document'


@pytest.mark.parametrize(('field', 'folder'), [('avatar', 'avatars'), ('cover', 'covers')])
def test_storage_upload_cleanup_and_limits(client,monkeypatch,field,folder):
    user,headers=register(client)
    monkeypatch.setenv('STORAGE_BACKEND','supabase')
    monkeypatch.setenv('SUPABASE_URL','https://project.supabase.co')
    monkeypatch.setenv('SUPABASE_SECRET_KEY','sb_secret_test_only')
    monkeypatch.setenv('SUPABASE_STORAGE_BUCKET','plainsight-profile-images')
    requests=[]
    original=httpx.Client
    def handle(request):
        requests.append(request)
        return httpx.Response(200,json={'Key':'saved'})
    monkeypatch.setattr(storage.httpx,'Client',lambda **kw:original(**kw,transport=httpx.MockTransport(handle)))
    response=client.post(f'/api/users/{field}',headers=headers,files={'file':('profile.png',image(),'image/png')})
    assert response.status_code==200,response.text
    name=response.json()[field]
    assert name.startswith(f'{folder}/') and not (uploads.UPLOAD_DIR/name).exists()
    assert requests[0].headers['apikey']=='sb_secret_test_only'
    assert 'authorization' not in requests[0].headers
    assert requests[0].headers['content-type']=='image/png'
    assert client.delete(f'/api/users/{field}').status_code == 401
    assert client.delete(f'/api/users/{field}',headers=headers).status_code == 200
    assert client.get('/api/auth/me',headers=headers).json()[field] is None
    assert requests[-1].method == 'DELETE'
    assert name in requests[-1].content.decode()
    assert client.delete(f'/api/users/{field}',headers=headers).status_code == 200
    assert sum(request.method == 'DELETE' for request in requests) == 1
    with pytest.raises(HTTPException) as error:uploads.store_image(b'x'*(2*1024*1024+1),'avatars')
    assert error.value.status_code==413
    with pytest.raises(HTTPException) as error:uploads.store_image(b'not an image','covers')
    assert error.value.status_code==422


def test_public_image_redirect_and_path_safety(monkeypatch):
    monkeypatch.setenv('STORAGE_BACKEND','supabase')
    monkeypatch.setenv('SUPABASE_URL','https://project.supabase.co')
    monkeypatch.setenv('SUPABASE_SECRET_KEY','sb_secret_test_only')
    spec=importlib.util.spec_from_file_location('hosting_remote_main',Path(__file__).resolve().parents[1]/'main.py')
    module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
    remote=TestClient(module.app)
    result=remote.get('/uploads/avatars/test.png',follow_redirects=False)
    assert result.status_code==307
    assert result.headers['location']=='https://project.supabase.co/storage/v1/object/public/plainsight-profile-images/avatars/test.png'
    assert remote.get('/uploads/anything.txt').status_code==404
    assert not storage.safe_image_name('avatars/../secret.png')
    assert storage.headers_for('legacy.jwt.key')['Authorization']=='Bearer legacy.jwt.key'


def test_optional_record_copy_refuses_overwrite(tmp_path):
    from migrate_database import copy_records
    source=create_engine('sqlite:///'+str(tmp_path/'source.db'))
    target=create_engine('sqlite:///'+str(tmp_path/'target.db'))
    Base.metadata.create_all(source)
    with source.begin() as connection:
        connection.execute(User.__table__.insert(),{'id':50,'first_name':'Migration','last_name':'User','username':'migrationuser','name':'Migration User','email':'migration@example.com','password':'existing-hash','is_admin':True})
        connection.execute(Analysis.__table__.insert(),{'id':60,'user_id':50,'file_name':'Private.txt','flags':[{'title':'Keep JSON'}],'categories':{}})
        connection.execute(ChatDocument.__table__.insert(),{'analysis_id':60,'text':'Private contract text preserved.'})
    assert copy_records(source,target,apply=False)['users']==1
    assert copy_records(source,target,apply=True)['analyses']==1
    with target.connect() as connection:
        assert connection.scalar(select(User.password))=='existing-hash'
        assert connection.scalar(select(ChatDocument.text))=='Private contract text preserved.'
    with pytest.raises(ValueError):copy_records(source,target,apply=True)


def test_storage_bucket_configuration(monkeypatch):
    monkeypatch.setenv('SUPABASE_URL','https://project.supabase.co')
    monkeypatch.setenv('SUPABASE_SECRET_KEY','sb_secret_test_only')
    original=httpx.Client
    monkeypatch.setattr(storage.httpx,'Client',lambda **kw:original(**kw,transport=httpx.MockTransport(lambda request:httpx.Response(200,json={'public':False}))))
    with pytest.raises(RuntimeError,match='public'):storage.verify_remote_storage()


def test_admin_activity_ranges(client):
    from helpers import register_user
    from database import SessionLocal
    from models import User
    member = register_user(client, 'range-member@example.com', username='range_member').json()
    member_headers = {'Authorization': f"Bearer {member['token']}"}
    # Members cannot read activity for any range.
    assert client.get('/api/admin/activity-seven-days?days=30', headers=member_headers).status_code == 403
    with SessionLocal() as db:
        db.get(User, member['user']['id']).is_admin = True
        db.commit()
    for span in (7, 30, 90):
        days = client.get(f'/api/admin/activity-seven-days?days={span}', headers=member_headers).json()['days']
        assert len(days) == span
        assert days == sorted(days, key=lambda d: d['date'])
    # The default stays seven days, and other ranges are refused.
    assert len(client.get('/api/admin/activity-seven-days', headers=member_headers).json()['days']) == 7
    for bad in ('5', '365', 'abc', '-7'):
        assert client.get(f'/api/admin/activity-seven-days?days={bad}', headers=member_headers).status_code == 422
