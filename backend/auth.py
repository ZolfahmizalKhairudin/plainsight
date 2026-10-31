import os
import re
from datetime import datetime, timedelta, timezone
import bcrypt
from fastapi import Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session
import config  # Load backend/.env before reading settings.
import models
from database import get_db

SECRET_KEY = os.getenv('SECRET_KEY', '')
if len(SECRET_KEY) < 32 or SECRET_KEY in {
    'your-super-secret-key-change-this', 'changeme-use-a-long-random-string',
    'replace-with-a-generated-secret-key',
}:
    raise RuntimeError('Set SECRET_KEY to a random value of at least 32 characters in backend/.env. Run python setup_local.py for first-time setup.')
ALGORITHM = 'HS256'
ACCESS_TOKEN_EXPIRE_MINUTES = 30
bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('ascii')


def verify_password(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode('utf-8'), hashed.encode('ascii'))
    except (ValueError, TypeError, AttributeError, UnicodeError):
        return False


def create_access_token(data: dict, expires_delta: timedelta | None = None):
    payload = data.copy()
    payload['sub'] = str(payload['sub'])
    now = datetime.now(timezone.utc)
    maximum = payload.setdefault('session_exp', int((now + timedelta(days=7)).timestamp()))
    payload['exp'] = min(now + (expires_delta if expires_delta is not None else timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)), datetime.fromtimestamp(maximum, timezone.utc))
    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def password_tag(password_hash):
    import hashlib, hmac
    return hmac.new(SECRET_KEY.encode(), password_hash.encode(), hashlib.sha256).hexdigest()


def get_current_user(
    request: Request,
    response: Response,
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
):
    unauthorized = HTTPException(401, 'Could not validate credentials', headers={'WWW-Authenticate': 'Bearer'})
    if credentials is None:
        raise unauthorized
    try:
        payload = jwt.decode(
            credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM],
            options={'require_sub': True, 'require_exp': True},
        )
        if not isinstance(payload.get('session_exp'), int) or payload['session_exp'] <= datetime.now(timezone.utc).timestamp():
            raise unauthorized
        subject = payload['sub']
        if not isinstance(subject, str) or not re.fullmatch(r'[1-9][0-9]{0,18}', subject):
            raise unauthorized
        user_id = int(subject)
        if user_id > 2**63 - 1:
            raise unauthorized
    except (JWTError, ValueError, TypeError, KeyError):
        raise unauthorized
    user = db.get(models.User, user_id)
    if user is None or payload.get('pv') != password_tag(user.password):
        raise unauthorized
    response.headers['Cache-Control'] = 'no-store'
    # Only explicit foreground activity renews the idle deadline; normal polling does not.
    if request.headers.get('X-User-Activity') == '1':
        response.headers['X-Session-Token'] = create_access_token(payload)
        response.headers['Cache-Control'] = 'no-store'
    return user


def get_admin_user(current_user: models.User = Depends(get_current_user)):
    if not current_user.is_admin:
        raise HTTPException(403, 'Admin access required')
    return current_user
