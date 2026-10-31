"""Test-only verified signup: seeds a single-use challenge without sending email."""
import time
import secrets
from database import SessionLocal
from services.email_security import EmailChallenge, digest


def register_user(client, email='other@example.com', username=None, first='Other', last='User'):
    cid, code = secrets.token_urlsafe(32), '123456'
    with SessionLocal() as db:
        db.add(EmailChallenge(id=cid, purpose='signup', email=email.lower(), code_hash=digest(cid + ':' + code),
                              data={}, expires_at=time.time() + 600, ready=True))
        db.commit()
    return client.post('/api/auth/register', json={'first_name': first, 'last_name': last,
        'username': username or email.split('@')[0], 'email': email, 'password': 'Password123',
        'challenge_id': cid, 'code': code})
