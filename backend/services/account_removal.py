"""Removes an account and everything tied to it. Used by self-deletion and by admins.

Deleting the user row cascades (in the ORM and in the database) to analyses with
their source text, review records and submissions, agreement drafts with their
versions, recovery checkpoints and edited documents. This module also removes
the rows that are tied to the account without a foreign key: email codes and the
sign-in and email-sending limits, which are keyed by a hash of the email or
username. Profile images are removed from storage after the commit.
Limits keyed by IP address are left alone, because they belong to a network,
not to an account.

One record is kept on purpose: a keyed hash of the email and the time of deletion
(DeletedEmail), so the same address cannot open a new account for 60 days.
"""
from datetime import datetime, timedelta, timezone
from fastapi import HTTPException
from sqlalchemy import or_
from services.email_delivery import EmailDelivery
from services.email_security import EmailChallenge, EmailRate, digest
from services.uploads import delete_user_images

HOLD = timedelta(days=60)


def _email_key(email):
    return digest('deleted-email:' + email.strip().lower())


def hold_deleted_email(db, email):
    """Start (or restart) the 60-day hold on an email whose account is being deleted."""
    from models import DeletedEmail
    if not email:
        return
    key = _email_key(email)
    row = db.get(DeletedEmail, key)
    now = datetime.now(timezone.utc)
    if row:
        row.deleted_at = now
    else:
        db.add(DeletedEmail(email_hash=key, deleted_at=now))


def ensure_not_recently_deleted(db, email):
    """Refuse an email whose account was deleted less than 60 days ago. Expired holds are removed."""
    from models import DeletedEmail
    if not email:
        return
    now = datetime.now(timezone.utc)
    row = db.get(DeletedEmail, _email_key(email))
    if not row:
        return
    deleted_at = row.deleted_at if row.deleted_at.tzinfo else row.deleted_at.replace(tzinfo=timezone.utc)
    if deleted_at + HOLD <= now:
        db.delete(row)
        db.commit()
        return
    free_on = (deleted_at + HOLD).strftime('%d %B %Y')
    raise HTTPException(409, f'An account with this email was deleted recently. The email can be used for a new account from {free_on}.')


def _identity_keys(user):
    names = [value.strip().lower() for value in (user.email, user.username) if value]
    keys = {digest('login:' + name) for name in names}
    if user.email:
        keys.add(digest('mail:' + user.email.strip().lower()))
    return keys


def remove_account(db, user):
    """Delete `user` and all of its records in one transaction, then its images."""
    email = (user.email or '').strip().lower()
    images = (user.avatar, user.cover)
    keys = _identity_keys(user)
    db.query(EmailChallenge).filter(
        or_(EmailChallenge.user_id == user.id, EmailChallenge.email == email)
    ).delete(synchronize_session=False)
    db.query(EmailRate).filter(EmailRate.key.in_(keys)).delete(synchronize_session=False)
    # The database cascades this too; deleting it here does not depend on that.
    db.query(EmailDelivery).filter(EmailDelivery.user_id == user.id).delete(synchronize_session=False)
    hold_deleted_email(db, email)
    db.delete(user)
    db.commit()
    delete_user_images(*images)
