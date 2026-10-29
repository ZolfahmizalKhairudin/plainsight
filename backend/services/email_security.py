"""Database-backed, purpose-bound, single-use email codes. No raw codes are stored."""
import hashlib
import hmac
import secrets
import time
from sqlalchemy import Column, String, Integer, Boolean, JSON, Float
from sqlalchemy.exc import IntegrityError
from fastapi import HTTPException
from database import Base
from auth import SECRET_KEY
from services.email_delivery import email_config, send_email

class EmailChallenge(Base):
    __tablename__ = 'email_challenges'
    id = Column(String(64), primary_key=True)
    purpose = Column(String(24), nullable=False)
    email = Column(String(255), nullable=False, index=True)
    user_id = Column(Integer, nullable=True, index=True)
    code_hash = Column(String(64), nullable=False)
    data = Column(JSON, nullable=False, default=dict)
    expires_at = Column(Float, nullable=False)
    attempts = Column(Integer, nullable=False, default=0)
    consumed = Column(Boolean, nullable=False, default=False)
    ready = Column(Boolean, nullable=False, default=False)

class EmailRate(Base):
    __tablename__ = 'email_security_rates'
    key = Column(String(64), primary_key=True)
    started = Column(Float, nullable=False)
    count = Column(Integer, nullable=False, default=0)
    last_sent = Column(Float, nullable=False, default=0)

def digest(text):
    return hmac.new(SECRET_KEY.encode(), text.encode(), hashlib.sha256).hexdigest()

def throttle(db, key, limit, cooldown=0):
    key = digest(key)
    # Unique insert + row lock serializes requests across PostgreSQL workers.
    try:
        with db.begin_nested():
            if db.get(EmailRate, key) is None:
                db.add(EmailRate(key=key, started=time.time(), count=0, last_sent=0))
                db.flush()
    except IntegrityError:
        pass
    row = db.query(EmailRate).filter_by(key=key).with_for_update().one()
    now = time.time()
    if now - row.started >= 3600:
        row.started, row.count = now, 0
    if row.count >= limit or now - row.last_sent < cooldown:
        db.rollback()
        raise HTTPException(429, 'Too many requests. Wait a minute before resending; hourly limits also apply.')
    row.count += 1
    row.last_sent = now
    db.flush()

def issue(db, purpose, email, ip, user=None, data=None):
    email_config()
    # Lock keys in a consistent order. Limits survive redeploys.
    throttle(db, 'ip:'+ip, 30)
    throttle(db, 'mail:'+email.lower(), 6, 60)
    code = f'{secrets.randbelow(1000000):06d}'
    cid = secrets.token_urlsafe(32)
    payload = dict(data or {})
    if user:
        payload.update(old_email=user.email.lower(), password_tag=digest(user.password))
    row = EmailChallenge(id=cid, purpose=purpose, email=email.lower(), user_id=user.id if user else None,
        code_hash=digest(cid+':'+code), data=payload, expires_at=time.time()+600)
    db.add(row)
    # Supersede older codes for this recipient/purpose.
    db.query(EmailChallenge).filter_by(email=email.lower(), purpose=purpose, consumed=False).update({'consumed':True})
    db.commit()
    return row, code

def deliver_code(db, row, code):
    titles = {'signup':'Verify your email', 'reset':'Reset your password',
              'change_old':'Verify mail: approve your email change', 'change_new':'Verify your new email'}
    extra = ''
    if row.purpose == 'change_old':
        extra = '\nRequested new address: '+row.data['new_email']+'\nYour address has not changed yet.'
    send_email(row.email, 'Plainsight — '+titles[row.purpose],
        f'{titles[row.purpose]}\n\nYour verification code is: {code}\n\nEnter this code in Plainsight. It expires in 10 minutes and can be used once.'+extra+
        '\n\nIf you did not request this, ignore this email. Do not share this code.', verification_code=code)
    row.ready = True
    db.commit()

def consume(db, cid, code, purpose, email=None, user_id=None):
    row = db.query(EmailChallenge).filter_by(id=cid).with_for_update().first()
    invalid = HTTPException(400, 'Invalid or expired code. Request a new code if needed.')
    if not row or row.data.get('verification') == 'link' or row.purpose != purpose or not row.ready or row.consumed or row.expires_at <= time.time() or row.attempts >= 5:
        raise invalid
    if email is not None and row.email != email.lower() or user_id is not None and row.user_id != user_id:
        raise invalid
    row.attempts += 1
    if not hmac.compare_digest(row.code_hash, digest(cid+':'+code)):
        db.commit()  # Failed guesses must persist.
        raise invalid
    row.consumed = True
    return row

def bound_user(db, row):
    from models import User
    user = db.query(User).filter_by(id=row.user_id).with_for_update().first()
    if not user or user.email.lower() != row.data.get('old_email') or not hmac.compare_digest(digest(user.password), row.data.get('password_tag','')):
        raise HTTPException(400, 'This request is no longer valid. Please start again.')
    return user


def app_url(request):
    import os
    from urllib.parse import urlsplit
    base = (os.getenv('PUBLIC_APP_URL') or os.getenv('RENDER_EXTERNAL_URL') or '').strip().rstrip('/')
    production = os.getenv('APP_ENV', 'development').lower() == 'production'
    if not base and not production:
        base = str(request.base_url).rstrip('/')
    parsed = urlsplit(base)
    if not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment or parsed.path not in ('', '/') or (production and parsed.scheme != 'https') or parsed.scheme not in ('http', 'https'):
        raise HTTPException(503, 'Email verification links need a valid PUBLIC_APP_URL or RENDER_EXTERNAL_URL.')
    return base


def issue_link(db, purpose, email, ip, user, data=None):
    token = secrets.token_urlsafe(32)
    payload = {**(data or {}), 'verification': 'link', 'link_hash': digest('email-link:'+token)}
    row, _ = issue(db, purpose, email, ip, user=user, data=payload)
    return row, token


def deliver_link(db, row, token, base_url):
    from urllib.parse import urlencode
    old = row.purpose == 'change_old'
    label = 'Approve email change' if old else 'Verify new email'
    link = base_url+'/verify-email-change#'+urlencode({'id':row.id, 'token':token, 'step':'old' if old else 'new'})
    detail = ('You requested to change your Plainsight email to '+row.data['new_email']+'.') if old else ('Confirm that you own this new email address.')
    body = label+'\n\n'+detail+'\n\nOpen this link, then press the confirmation button in Plainsight:\n\n'+link+'\n\nThis link expires in 10 minutes and can be used once. Your email address stays unchanged until both the old and new addresses are verified.\n\nIf you did not request this, ignore this email. Do not forward the link.'
    send_email(row.email, 'Plainsight — '+label, body, verification_url=link, verification_label=label)
    row.ready = True
    db.commit()


def consume_link(db, cid, token, purpose):
    row = db.query(EmailChallenge).filter_by(id=cid).with_for_update().first()
    invalid = HTTPException(400, 'This verification link is invalid, expired or already used. Start a new email change in Settings.')
    if not row or row.data.get('verification') != 'link' or row.purpose != purpose or not row.ready or row.consumed or row.expires_at <= time.time():
        raise invalid
    if not hmac.compare_digest(row.data.get('link_hash',''), digest('email-link:'+token)):
        raise invalid
    row.consumed = True
    return row
