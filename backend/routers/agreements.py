from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from auth import get_current_user
from database import get_db
import models
from services.agreement_builder import AgreementDraft, AgreementBrief, SaveDraft, generate_agreement

router = APIRouter()

def owned(draft_id, db, user):
    draft = db.query(AgreementDraft).filter(AgreementDraft.id == draft_id, AgreementDraft.user_id == user.id).first()
    if draft is None:
        raise HTTPException(404, 'Draft not found')
    return draft

def summary(draft):
    return {'id': draft.id, 'title': draft.title,
            'updated_at': draft.updated_at.isoformat() if draft.updated_at else None}

def detail(draft):
    return {**summary(draft), 'brief': draft.brief, 'document': draft.document}

@router.post('/agreements/generate')
async def generate(brief: AgreementBrief, user: models.User = Depends(get_current_user)):
    return await generate_agreement(brief)

@router.get('/agreements')
def drafts(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    rows = db.query(AgreementDraft).filter(AgreementDraft.user_id == user.id).order_by(AgreementDraft.updated_at.desc(), AgreementDraft.id.desc()).all()
    return [summary(row) for row in rows]

@router.post('/agreements', status_code=201)
def create(data: SaveDraft, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    draft = AgreementDraft(user_id=user.id, title=data.document.title,
        brief=data.brief.model_dump(mode='json'), document=data.document.model_dump())
    db.add(draft)
    db.commit()
    db.refresh(draft)
    return detail(draft)

@router.get('/agreements/{draft_id}')
def read(draft_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return detail(owned(draft_id, db, user))

@router.put('/agreements/{draft_id}')
def update(draft_id: int, data: SaveDraft, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    draft = owned(draft_id, db, user)
    draft.title = data.document.title
    draft.brief = data.brief.model_dump(mode='json')
    draft.document = data.document.model_dump()
    db.commit()
    db.refresh(draft)
    return detail(draft)

@router.delete('/agreements/{draft_id}')
def delete(draft_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    db.delete(owned(draft_id, db, user))
    db.commit()
    return {'success': True}
