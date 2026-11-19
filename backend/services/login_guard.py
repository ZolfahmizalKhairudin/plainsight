"""Slows down password guessing on the sign-in form.

After LIMIT failed sign-ins for one account within WINDOW seconds, further
attempts for that account are refused until the window has passed. A
successful sign-in clears the count. Counts live in the same database table as
the email-code limits, keyed by a keyed hash, so they survive restarts and no
identifier is stored in plain text.
"""
import time
from functools import cache
from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from auth import hash_password, verify_password
from services.email_security import EmailRate, digest

LIMIT = 10
WINDOW = 15 * 60


def _key(identifier):
    return digest('login:' + identifier)


def check(db, identifier):
    row = db.get(EmailRate, _key(identifier))
    if row and time.time() - row.started < WINDOW and row.count >= LIMIT:
        raise HTTPException(429, 'Too many failed sign-in attempts. Wait 15 minutes, or reset your password.')


def failed(db, identifier):
    key, now = _key(identifier), time.time()
    row = db.get(EmailRate, key)
    if row is None:
        db.add(EmailRate(key=key, started=now, count=1, last_sent=now))
    else:
        if now - row.started >= WINDOW:
            row.started, row.count = now, 0
        row.count += 1
        row.last_sent = now
    try:
        db.commit()
    except IntegrityError:  # another request created the row first; its count stands
        db.rollback()


def succeeded(db, identifier):
    row = db.get(EmailRate, _key(identifier))
    if row is not None:
        db.delete(row)
        db.commit()


@cache
def _dummy_hash():
    return hash_password('plainsight-timing-equaliser')


def password_matches(user, password):
    """Check the password, spending the same bcrypt time whether or not the account exists,
    so response times do not reveal which emails and usernames are registered."""
    if user is None:
        verify_password(password, _dummy_hash())
        return False
    return verify_password(password, user.password)
