"""Checks the ID token Google's sign-in button hands the browser.

The token is a JWT signed by Google. It is accepted only when Google's current keys verify the
signature, it was issued for our client ID by Google, it has not expired, and Google has
verified the email address in it.
"""
import os
import time
from typing import NamedTuple

import httpx
from fastapi import HTTPException
from jose import JWTError, jwt

GOOGLE_CERTS = 'https://www.googleapis.com/oauth2/v3/certs'
GOOGLE_ISSUERS = {'accounts.google.com', 'https://accounts.google.com'}
KEYS_TTL = 3600
_keys_cache = {'keys': None, 'fetched': 0.0}


class GoogleProfile(NamedTuple):
    email: str
    given_name: str
    family_name: str


def google_keys() -> dict:
    """Google's public signing keys (a JWKS), kept in memory for an hour."""
    if _keys_cache['keys'] is None or time.time() - _keys_cache['fetched'] > KEYS_TTL:
        try:
            response = httpx.get(GOOGLE_CERTS, timeout=10)
            response.raise_for_status()
        except httpx.HTTPError:
            raise HTTPException(503, 'Google sign-in is unavailable right now. Try again shortly.')
        _keys_cache.update(keys=response.json(), fetched=time.time())
    return _keys_cache['keys']


def verify_google_token(credential: str) -> GoogleProfile:
    client_id = os.getenv('GOOGLE_CLIENT_ID', '').strip()
    if not client_id:
        raise HTTPException(503, 'Google sign-in is not set up on this server.')
    invalid = HTTPException(401, 'Google sign-in could not be verified')
    try:
        kid = jwt.get_unverified_header(credential).get('kid')
        key = next((k for k in google_keys().get('keys', []) if k.get('kid') == kid), None)
        if key is None:
            raise invalid
        claims = jwt.decode(credential, key, algorithms=['RS256'], audience=client_id,
                            options={'verify_at_hash': False})
    except JWTError:
        raise invalid
    email = str(claims.get('email') or '').strip().lower()
    if claims.get('iss') not in GOOGLE_ISSUERS or claims.get('email_verified') is not True or '@' not in email:
        raise invalid
    given = str(claims.get('given_name') or '').strip() or email.split('@')[0]
    family = str(claims.get('family_name') or '').strip()
    return GoogleProfile(email, given[:100], family[:100])


# ── Access tokens from Google's sign-in popup ────────────────────────────────
# Plainsight's own styled button opens Google's popup, which returns an access token rather than
# an ID token. Google's tokeninfo endpoint says which app the token was issued to (it must be ours,
# so a token handed to another site cannot be replayed here); userinfo gives the name and email.
TOKEN_INFO = 'https://oauth2.googleapis.com/tokeninfo'
USER_INFO = 'https://openidconnect.googleapis.com/v1/userinfo'


def _google_json(url, **kwargs):
    try:
        response = httpx.get(url, timeout=10, **kwargs)
    except httpx.HTTPError:
        raise HTTPException(503, 'Google sign-in is unavailable right now. Try again shortly.')
    if response.status_code != 200:
        return None
    try:
        body = response.json()
    except ValueError:
        return None
    return body if isinstance(body, dict) else None


def fetch_token_info(access_token: str) -> dict | None:
    return _google_json(TOKEN_INFO, params={'access_token': access_token})


def fetch_user_info(access_token: str) -> dict | None:
    return _google_json(USER_INFO, headers={'Authorization': f'Bearer {access_token}'})


def verify_google_access_token(access_token: str) -> GoogleProfile:
    client_id = os.getenv('GOOGLE_CLIENT_ID', '').strip()
    if not client_id:
        raise HTTPException(503, 'Google sign-in is not set up on this server.')
    invalid = HTTPException(401, 'Google sign-in could not be verified')
    info = fetch_token_info(access_token)
    if not info or info.get('aud') != client_id:
        raise invalid
    user = fetch_user_info(access_token)
    if not user or user.get('email_verified') is not True:
        raise invalid
    email = str(user.get('email') or '').strip().lower()
    if '@' not in email or str(info.get('email') or '').strip().lower() not in ('', email):
        raise invalid
    given = str(user.get('given_name') or '').strip() or email.split('@')[0]
    family = str(user.get('family_name') or '').strip()
    return GoogleProfile(email, given[:100], family[:100])
