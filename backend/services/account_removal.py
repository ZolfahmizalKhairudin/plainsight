"""Removes an account and everything tied to it. Used by self-deletion and by admins.

Deleting the user row cascades (in the ORM and in the database) to analyses with
their source text, review records and submissions, agreement drafts with their
versions, recovery checkpoints and edited documents. This module also removes
the rows that are tied to the account without a foreign key: email codes and the
sign-in and email-sending limits, which are keyed by a hash of the email or
username. Profile images are removed from storage after the commit.
Limits keyed by IP address are left alone, because they belong to a network,
not to an account.
"""
from sqlalchemy import or_
from services.email_delivery import EmailDelivery
from services.email_security import EmailChallenge, EmailRate, digest
from services.uploads import delete_user_images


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
    db.delete(user)
    db.commit()
    delete_user_images(*images)
