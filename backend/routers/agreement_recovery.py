"""Account-scoped draft recovery, with optimistic concurrency across tabs."""
import json
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, Path, Query
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import delete, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from auth import get_current_user
from database import get_db
from services.agreement_history import AgreementRecovery
from services.agreement_builder import AgreementDraft
import models

router = APIRouter()
Context = Path(pattern=r'^(?:new|draft-[1-9][0-9]{0,17})$')

class Checkpoint(BaseModel):
    model_config = ConfigDict(extra='forbid')
    revision: int = Field(ge=0)
    state: dict
    @field_validator('state')
    @classmethod
    def bounded_state(cls, state):
        if set(state) - {'brief','draft','draftId','briefChanged','sectionIndex','at','savedVersion'}:
            raise ValueError('Unknown recovery fields')
        if not isinstance(state.get('brief'), dict) or len(json.dumps(state, ensure_ascii=False)) > 350000:
            raise ValueError('Recovery state is invalid or too large')
        brief = state['brief']
        for key, value in brief.items():
            if key == 'details':
                if not isinstance(value, dict) or len(value) > 12 or any(not isinstance(v, str) or len(v) > 1500 for v in value.values()):
                    raise ValueError('Invalid type-specific recovery details')
            elif value is not None and (not isinstance(value, str) or len(value) > 4000):
                raise ValueError('Invalid brief recovery value')
        document = state.get('draft')
        if document is not None:
            if not isinstance(document, dict) or not isinstance(document.get('title'), str) or len(document['title']) > 200:
                raise ValueError('Invalid recovery document')
            sections = document.get('sections')
            if not isinstance(sections, list) or not 1 <= len(sections) <= 30:
                raise ValueError('Invalid recovery sections')
            for section in sections:
                if not isinstance(section, dict) or any(not isinstance(section.get(key), str) or len(section[key]) > bound for key, bound in [('heading',150),('body',5000)]):
                    raise ValueError('Invalid recovery section')
        return state


def authorize_context(context, db, user):
    if context != 'new':
        draft = db.query(AgreementDraft).filter_by(id=int(context[6:]), user_id=user.id).first()
        if not draft: raise HTTPException(404, 'Draft not found')


def valid_row(row):
    expiry = row.expires_at.replace(tzinfo=timezone.utc) if row.expires_at.tzinfo is None else row.expires_at
    return expiry > datetime.now(timezone.utc)

@router.get('/agreement-recovery/{context}')
def read(context: str = Context, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    authorize_context(context, db, user)
    row = db.get(AgreementRecovery, (user.id, context))
    if row and valid_row(row):
        return {'revision': row.revision, 'state': row.state, 'updated_at': row.updated_at.isoformat()}
    if row:
        db.delete(row); db.commit()
    return {'revision': 0, 'state': None}

@router.put('/agreement-recovery/{context}')
def save(data: Checkpoint, context: str = Context, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    authorize_context(context, db, user)
    expected_id = None if context == 'new' else int(context[6:])
    if data.state.get('draftId') not in (None, expected_id):
        raise HTTPException(422, 'Recovery does not match this draft')
    now = datetime.now(timezone.utc)
    # Remove expired checkpoints for this account without reading their content.
    db.execute(delete(AgreementRecovery).where(AgreementRecovery.user_id == user.id, AgreementRecovery.expires_at <= now))
    values = dict(state=data.state, revision=data.revision + 1, updated_at=now, expires_at=now + timedelta(days=7))
    if data.revision == 0:
        db.add(AgreementRecovery(user_id=user.id, context=context, **values))
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            raise HTTPException(409, 'A newer recovery exists. Keep your local work and reload to review it.') from None
    else:
        result = db.execute(update(AgreementRecovery).where(AgreementRecovery.user_id == user.id,
            AgreementRecovery.context == context, AgreementRecovery.revision == data.revision).values(**values))
        if result.rowcount != 1:
            db.rollback()
            raise HTTPException(409, 'This draft was edited in another tab or the recovery expired. Your local work is preserved; reload to review the latest checkpoint.')
        db.commit()
    return {'revision': data.revision + 1, 'updated_at': now.isoformat()}

@router.delete('/agreement-recovery/{context}')
def discard(context: str = Context, revision: int = Query(ge=0), db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    authorize_context(context, db, user)
    row = db.get(AgreementRecovery, (user.id, context))
    if row and row.revision != revision:
        raise HTTPException(409, 'A newer recovery exists. Reload to review it before discarding.')
    if row: db.delete(row); db.commit()
    return {'success': True}

@router.get('/agreement-recoveries/latest')
def latest(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    rows = db.query(AgreementRecovery).filter(AgreementRecovery.user_id == user.id,
        AgreementRecovery.expires_at > datetime.now(timezone.utc)).order_by(AgreementRecovery.updated_at.desc()).limit(50).all()
    for row in rows:
        if row.context != 'new' and not db.query(AgreementDraft.id).filter_by(id=int(row.context[6:]), user_id=user.id).first():
            continue
        return {'context': row.context, 'revision': row.revision, 'state': row.state}
    return {'context': 'new', 'revision': 0, 'state': None}
