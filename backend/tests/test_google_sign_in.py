import time

import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import HTTPException
from jose import jwk, jwt

from services import google_identity
from services.google_identity import GoogleProfile, verify_google_token

CLIENT_ID = 'test-client'


def make_key(kid):
    private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    public = jwk.RSAKey(private.public_key(), 'RS256').to_dict()
    public.update(kid=kid, use='sig', alg='RS256')
    return private, public


SIGNING, SIGNING_PUBLIC = make_key('google-1')
STRANGER, _ = make_key('google-1')  # same kid, different key


@pytest.fixture(autouse=True)
def google_keys(monkeypatch):
    monkeypatch.setenv('GOOGLE_CLIENT_ID', CLIENT_ID)
    monkeypatch.setattr(google_identity, 'google_keys', lambda: {'keys': [SIGNING_PUBLIC]})


def token(key=SIGNING, kid='google-1', **overrides):
    claims = {
        'aud': CLIENT_ID,
        'iss': 'https://accounts.google.com',
        'sub': '1234567890',
        'email': 'Ana@Example.com',
        'email_verified': True,
        'given_name': 'Ana',
        'family_name': 'Lee',
        'iat': int(time.time()),
        'exp': int(time.time()) + 3600,
    }
    claims.update(overrides)
    claims = {name: value for name, value in claims.items() if value is not None}
    from cryptography.hazmat.primitives import serialization
    pem = key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
    return jwt.encode(claims, pem, algorithm='RS256', headers={'kid': kid})


def rejected(credential, status=401):
    with pytest.raises(HTTPException) as caught:
        verify_google_token(credential)
    assert caught.value.status_code == status


def test_valid_token_returns_profile():
    assert verify_google_token(token()) == GoogleProfile('ana@example.com', 'Ana', 'Lee')


def test_rejects_unverified_email():
    rejected(token(email_verified=False))


def test_rejects_other_audience():
    rejected(token(aud='someone-else'))


def test_rejects_expired():
    rejected(token(iat=int(time.time()) - 7200, exp=int(time.time()) - 3600))


def test_rejects_wrong_issuer():
    rejected(token(iss='evil.example'))


def test_rejects_unknown_key():
    rejected(token(key=STRANGER))
    rejected(token(kid='not-a-google-key'))


def test_rejects_garbage():
    rejected('not-a-token')


def test_missing_client_id_is_503(monkeypatch):
    monkeypatch.delenv('GOOGLE_CLIENT_ID', raising=False)
    rejected(token(), status=503)


def test_missing_names_fall_back_to_email():
    profile = verify_google_token(token(email='jo@x.com', given_name=None, family_name=None))
    assert profile == GoogleProfile('jo@x.com', 'jo', '')


# ── POST /api/auth/google ─────────────────────────────────────────────────────
import re

from database import SessionLocal
import models
from routers import auth as auth_router


def google_as(monkeypatch, email, given='Ana', family='Lee'):
    monkeypatch.setattr(auth_router, 'verify_google_token', lambda credential: GoogleProfile(email, given, family))


def google_sign_in(client):
    return client.post('/api/auth/google', json={'credential': 'signed-by-google'})


def user_count():
    with SessionLocal() as db:
        return db.query(models.User).count()


def test_google_creates_account(client, monkeypatch):
    google_as(monkeypatch, 'ana@example.com')
    response = google_sign_in(client)
    assert response.status_code == 200, response.text
    data = response.json()
    assert data['user']['email'] == 'ana@example.com'
    assert data['user']['first_name'] == 'Ana'
    assert data['user']['last_name'] == 'Lee'
    assert data['user']['role'] == 'Individual'
    me = client.get('/api/auth/me', headers={'Authorization': f"Bearer {data['token']}"})
    assert me.status_code == 200


def test_google_signs_into_existing_account(client, registered, monkeypatch):
    existing, _ = registered
    google_as(monkeypatch, 'user@example.com', given='Someone', family='Else')
    response = google_sign_in(client)
    assert response.status_code == 200, response.text
    assert response.json()['user']['id'] == existing['user']['id']
    assert response.json()['user']['first_name'] == 'Test'
    assert client.post('/api/auth/login', json={'email': 'user@example.com', 'password': 'Password123'}).status_code == 200


@pytest.mark.parametrize('email', ['ab@x.com', 'john.smith+news@x.com', 'a' * 40 + '@x.com', '..@x.com'])
def test_google_username_rules(client, monkeypatch, email):
    google_as(monkeypatch, email)
    response = google_sign_in(client)
    assert response.status_code == 200, response.text
    assert re.fullmatch(r'[a-z0-9_]{3,30}', response.json()['user']['username'])


def test_google_username_collision(client, registered, monkeypatch):
    google_as(monkeypatch, 'user@other.com')
    response = google_sign_in(client)
    assert response.status_code == 200, response.text
    assert response.json()['user']['username'] == 'user2'


def test_google_rejected_token_creates_nothing(client, monkeypatch):
    def refuse(credential):
        raise HTTPException(401, 'Google sign-in could not be verified')
    monkeypatch.setattr(auth_router, 'verify_google_token', refuse)
    before = user_count()
    assert google_sign_in(client).status_code == 401
    assert user_count() == before


def test_google_respects_the_hold_on_deleted_emails(client, registered, monkeypatch):
    _, headers = registered
    assert client.delete('/api/auth/me', headers=headers).status_code == 200
    google_as(monkeypatch, 'user@example.com')
    before = user_count()
    assert google_sign_in(client).status_code == 409
    assert user_count() == before
