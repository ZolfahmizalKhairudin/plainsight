from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
import models
from auth import create_access_token, get_current_user, hash_password, verify_password
from database import get_db
from schemas import LoginRequest, PasswordUpdate, ProfileUpdate, RegisterRequest, UserOut

router = APIRouter()


def check_email(db, email, exclude_id=None):
    query = db.query(models.User).filter(func.lower(models.User.email) == email.lower())
    if exclude_id is not None:
        query = query.filter(models.User.id != exclude_id)
    if query.first():
        raise HTTPException(409, 'Email already registered')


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
    token = create_access_token({'sub': user.id})
    return {'token': token, 'token_type': 'bearer', 'user': UserOut.model_validate(user)}


@router.post('/register', status_code=201)
def register(data: RegisterRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    check_email(db, data.email)
    check_username(db, data.username)
    full_name = f'{data.first_name} {data.last_name}'
    if len(full_name) > 100:
        raise HTTPException(422, 'First and last name together must be at most 100 characters')
    user = models.User(**data.model_dump(exclude={'password'}), password=hash_password(data.password), name=full_name)
    user.company = user.company or None
    db.add(user)
    commit_user(db, user)
    from services.email_delivery import welcome_email
    background_tasks.add_task(welcome_email, user.id)
    return session_response(user)


@router.post('/login')
def login(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(func.lower(models.User.email) == data.email).first()
    if not user or not verify_password(data.password, user.password):
        raise HTTPException(401, 'Invalid email or password')
    return session_response(user)


@router.get('/me', response_model=UserOut)
def me(current_user: models.User = Depends(get_current_user)):
    return current_user


@router.put('/me', response_model=UserOut)
def update_me(data: ProfileUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    changes = data.model_dump(exclude_unset=True)
    if 'email' in changes:
        check_email(db, changes['email'], current_user.id)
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
    from services.uploads import delete_user_images
    images = (current_user.avatar, current_user.cover)
    db.delete(current_user)
    db.commit()
    delete_user_images(*images)
    return {'message': 'Account deleted'}
