from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Query, Response
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
import models
from auth import create_access_token, get_current_user, hash_password, verify_password, password_tag
from database import get_db
from schemas import LoginRequest, PasswordUpdate, ProfileUpdate, RegisterRequest, UserOut

import re
import secrets
from pydantic import BaseModel, Field, model_validator
from schemas import EmailModel, PasswordModel, EmailStr
from services.email_security import issue, deliver_code, consume, bound_user, app_url, issue_link, deliver_link, consume_link
from services import login_guard
from services.google_identity import verify_google_access_token, verify_google_token

class EmailRequest(EmailModel):
    email: EmailStr = Field(max_length=255)

class CodeRequest(EmailModel):
    challenge_id: str = Field(min_length=20, max_length=64)
    code: str = Field(pattern=r'^\d{6}$')

class VerifiedRegister(RegisterRequest, CodeRequest):
    pass

class ResetRequest(PasswordModel, CodeRequest):
    pass

class LinkRequest(EmailModel):
    challenge_id: str = Field(min_length=20, max_length=64)
    token: str = Field(min_length=32, max_length=128)

class EmailChange(EmailRequest):
    current_password: str = Field(min_length=1, max_length=1024)

router = APIRouter()


def check_email(db, email, exclude_id=None):
    query = db.query(models.User).filter(func.lower(models.User.email) == email.lower())
    if exclude_id is not None:
        query = query.filter(models.User.id != exclude_id)
    if query.first():
        raise HTTPException(409, 'Email already registered')
    # An email whose account was deleted in the last 60 days cannot be taken again yet.
    from services.account_removal import ensure_not_recently_deleted
    ensure_not_recently_deleted(db, email)


def check_username(db, username, exclude_id=None):
    query = db.query(models.User).filter(func.lower(models.User.username) == username.lower())
    if exclude_id is not None:
        query = query.filter(models.User.id != exclude_id)
    if query.first():
        raise HTTPException(409, 'Username already taken')


def apply_profile(db, user, changes):
    if 'username' in changes:
        check_username(db, changes['username'], user.id)
    first = changes.get('first_name', user.first_name) or user.name or ''
    last = changes.get('last_name', user.last_name) or ''
    full_name = ' '.join(part for part in (first, last) if part)
    if len(full_name) > 100:
        raise HTTPException(422, 'First and last name together must be at most 100 characters')
    for key, value in changes.items():
        setattr(user, key, (value or None) if key == 'company' else value)
    if 'first_name' in changes or 'last_name' in changes:
        user.name = full_name


def commit_user(db, user):
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, 'Email or username already registered')
    db.refresh(user)


def session_response(user):
    token = create_access_token({'sub': user.id, 'pv': password_tag(user.password)})
    return {'token': token, 'token_type': 'bearer', 'user': UserOut.model_validate(user)}


@router.post('/register', status_code=201)
def register(data: VerifiedRegister, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    check_email(db, data.email)
    check_username(db, data.username)
    consume(db, data.challenge_id, data.code, 'signup', email=data.email)
    full_name = f'{data.first_name} {data.last_name}'
    if len(full_name) > 100:
        raise HTTPException(422, 'First and last name together must be at most 100 characters')
    user = models.User(**data.model_dump(exclude={'password', 'code', 'challenge_id'}), password=hash_password(data.password), name=full_name)
    user.company = user.company or None
    db.add(user)
    commit_user(db, user)
    from services.email_delivery import welcome_email
    background_tasks.add_task(welcome_email, user.id)
    return session_response(user)


@router.post('/login')
def login(data: LoginRequest, db: Session = Depends(get_db)):
    identifier = data.email.strip().lower()
    # Usernames cannot contain @, so email/username lookup is unambiguous.
    column = models.User.email if '@' in identifier else models.User.username
    login_guard.check(db, identifier)
    user = db.query(models.User).filter(func.lower(column) == identifier).first()
    if not login_guard.password_matches(user, data.password):
        login_guard.failed(db, identifier)
        raise HTTPException(401, 'Invalid username, email or password')
    login_guard.succeeded(db, identifier)
    return session_response(user)


class GoogleRequest(BaseModel):
    # credential: an ID token from Google's own button. access_token: from Google's sign-in popup.
    credential: str | None = Field(default=None, min_length=1, max_length=4096)
    access_token: str | None = Field(default=None, min_length=1, max_length=4096)

    @model_validator(mode='after')
    def one_token(self):
        if (self.credential is None) == (self.access_token is None):
            raise ValueError('Send either credential or access_token')
        return self


def username_from_email(db, email):
    """A free username made from the email's local part: letters, digits and _ only, 3-30 characters."""
    local = email.split('@')[0].split('+')[0].lower()
    base = re.sub(r'[^a-z0-9_]', '', local)[:28].ljust(3, '_')
    taken = lambda name: db.query(models.User.id).filter(func.lower(models.User.username) == name).first()
    candidate, number = base, 1
    while taken(candidate):
        number += 1
        candidate = f'{base[:30 - len(str(number))]}{number}'
    return candidate


@router.post('/google')
def google_sign_in(data: GoogleRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    profile = (verify_google_token(data.credential) if data.credential
               else verify_google_access_token(data.access_token))
    user = db.query(models.User).filter(func.lower(models.User.email) == profile.email).first()
    if user:
        return session_response(user)
    # Same rule as email sign-up: a deleted account's email is held for 60 days.
    from services.account_removal import ensure_not_recently_deleted
    ensure_not_recently_deleted(db, profile.email)
    user = models.User(
        email=profile.email, first_name=profile.given_name, last_name=profile.family_name or None,
        name=f'{profile.given_name} {profile.family_name}'.strip()[:100],
        username=username_from_email(db, profile.email), role='Individual', company=None,
        # Google-only accounts get a password nobody knows; "Forgot password" can set a real one.
        password=hash_password(secrets.token_urlsafe(48)),
    )
    db.add(user)
    commit_user(db, user)
    from services.email_delivery import welcome_email
    background_tasks.add_task(welcome_email, user.id)
    return session_response(user)


@router.get('/me', response_model=UserOut)
def me(current_user: models.User = Depends(get_current_user)):
    return current_user


@router.put('/me', response_model=UserOut)
def update_me(data: ProfileUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    changes = data.model_dump(exclude_unset=True)
    if 'email' in changes:
        if changes['email'].lower() != current_user.email.lower():
            raise HTTPException(400, 'Verify your email change before updating your address.')
        changes.pop('email')
    apply_profile(db, current_user, changes)
    commit_user(db, current_user)
    return current_user


@router.put('/me/password')
def update_password(data: PasswordUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    if not verify_password(data.current_password, current_user.password):
        raise HTTPException(400, 'Current password is incorrect')
    current_user.password = hash_password(data.password)
    db.commit()
    return {'message': 'Password updated'}


@router.delete('/me')
def delete_account(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    from services.account_removal import remove_account
    remove_account(db, current_user)
    return {'message': 'Account deleted'}


@router.post('/signup-code')
def signup_code(data: EmailRequest, request: Request, db: Session = Depends(get_db)):
    check_email(db, data.email)
    row, code = issue(db, 'signup', data.email, request.client.host if request.client else 'unknown')
    deliver_code(db, row, code)
    return {'challenge_id': row.id, 'message': 'Verification code sent. Check your inbox and spam folder.'}


def send_reset_code(challenge_id, code):
    import logging
    from database import SessionLocal
    from services.email_security import EmailChallenge
    try:
        with SessionLocal() as db:
            row = db.get(EmailChallenge, challenge_id)
            # Unknown addresses follow the same background path, without sending.
            if row and row.user_id:
                deliver_code(db, row, code)
    except Exception:
        logging.getLogger(__name__).warning('Password reset email could not be sent.')


@router.post('/forgot-password')
def forgot_password(data: EmailRequest, request: Request, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(func.lower(models.User.email) == data.email).first()
    row, code = issue(db, 'reset', data.email, request.client.host if request.client else 'unknown', user=user)
    background_tasks.add_task(send_reset_code, row.id, code)
    return {'challenge_id': row.id, 'message': 'If an account exists for this address, a reset code will arrive shortly. Check your inbox and spam folder.'}


@router.post('/reset-password')
def reset_password(data: ResetRequest, db: Session = Depends(get_db)):
    row = consume(db, data.challenge_id, data.code, 'reset')
    user = bound_user(db, row)
    user.password = hash_password(data.password)
    db.commit()
    return {'message': 'Password reset. Sign in with your new password.'}


@router.post('/me/email-change')
def request_email_change(data: EmailChange, request: Request, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    if not verify_password(data.current_password, current_user.password):
        raise HTTPException(400, 'Current password is incorrect')
    if data.email == current_user.email.lower():
        raise HTTPException(400, 'Enter a different email address')
    check_email(db, data.email)
    base = app_url(request)
    from services.email_security import EmailChallenge
    db.query(EmailChallenge).filter(EmailChallenge.user_id == current_user.id,
        EmailChallenge.purpose.in_(['change_old', 'change_new']), EmailChallenge.consumed == False).update({'consumed': True})
    row, token = issue_link(db, 'change_old', current_user.email, request.client.host if request.client else 'unknown',
        user=current_user, data={'new_email': data.email})
    deliver_link(db, row, token, base)
    return {'challenge_id': row.id, 'message': 'A verification link was sent to your current email. Open Gmail to approve the change.'}


@router.post('/me/email-change/approve')
def approve_email_change(data: CodeRequest, request: Request, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    row = consume(db, data.challenge_id, data.code, 'change_old', user_id=current_user.id)
    user = bound_user(db, row)
    check_email(db, row.data['new_email'])
    # issue() commits approval and the replacement challenge together.
    new_row, code = issue(db, 'change_new', row.data['new_email'], request.client.host if request.client else 'unknown', user=user)
    deliver_code(db, new_row, code)
    return {'challenge_id': new_row.id, 'message': 'Old address approved. Enter the code sent to your new email to finish.'}


@router.post('/me/email-change/confirm', response_model=UserOut)
def confirm_email_change(data: CodeRequest, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    row = consume(db, data.challenge_id, data.code, 'change_new', user_id=current_user.id)
    user = bound_user(db, row)
    check_email(db, row.email, user.id)
    user.email = row.email
    commit_user(db, user)
    return user


@router.post('/me/email-change/cancel')
def cancel_email_change(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    from services.email_security import EmailChallenge
    db.query(EmailChallenge).filter(EmailChallenge.user_id == current_user.id,
        EmailChallenge.purpose.in_(['change_old', 'change_new']), EmailChallenge.consumed == False).update({'consumed': True})
    db.commit()
    return {'message': 'Email change cancelled. Your current email is unchanged.'}


@router.post('/email-change/link/approve')
def approve_email_link(data: LinkRequest, request: Request, db: Session = Depends(get_db)):
    base = app_url(request)
    row = consume_link(db, data.challenge_id, data.token, 'change_old')
    user = bound_user(db, row)
    check_email(db, row.data['new_email'])
    new_row, token = issue_link(db, 'change_new', row.data['new_email'], request.client.host if request.client else 'unknown', user=user)
    deliver_link(db, new_row, token, base)
    return {'message': 'Email change approved. Open the verification email sent to your new address to finish.'}


@router.post('/email-change/link/confirm')
def confirm_email_link(data: LinkRequest, db: Session = Depends(get_db)):
    row = consume_link(db, data.challenge_id, data.token, 'change_new')
    user = bound_user(db, row)
    check_email(db, row.email, user.id)
    user.email = row.email
    commit_user(db, user)
    return {'message': 'Your new email address is verified and saved. Use it the next time you sign in.'}


@router.get('/username-availability')
def username_availability(response: Response, username: str = Query(default='', max_length=64), db: Session = Depends(get_db)):
    import re
    value = username.strip().lower()
    response.headers['Cache-Control'] = 'no-store'
    if not re.fullmatch(r'[a-z0-9_]{3,30}', value):
        return {'username': value, 'valid': False, 'available': False}
    exists = db.query(models.User.id).filter(func.lower(models.User.username) == value).first()
    return {'username': value, 'valid': True, 'available': exists is None}
