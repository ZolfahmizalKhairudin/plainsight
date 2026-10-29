"""Read-only admin access to saved agreement drafts."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from auth import get_current_user
from database import get_db
import models
from services.agreement_builder import AgreementDraft

router = APIRouter()

def require_admin(user: models.User = Depends(get_current_user)):
    if not user.is_admin:
        raise HTTPException(403, 'Administrator access required')
    return user

def metadata(draft, user):
    return {
        'id': draft.id, 'title': draft.title,
        'owner_name': user.name if user else 'Deleted user',
        'owner_email': user.email if user else '',
        'agreement_type': draft.brief.get('agreement_type', ''),
        'updated_at': draft.updated_at.isoformat() if draft.updated_at else None,
    }

@router.get('/admin/agreements')
def list_drafts(page: int = Query(1, ge=1), db: Session = Depends(get_db), admin=Depends(require_admin)):
    query = db.query(AgreementDraft, models.User).outerjoin(models.User, AgreementDraft.user_id == models.User.id)
    total = query.count()
    rows = query.order_by(AgreementDraft.updated_at.desc(), AgreementDraft.id.desc()).offset((page - 1) * 25).limit(25).all()
    return {'items': [metadata(draft, user) for draft, user in rows], 'total': total, 'page': page, 'page_size': 25}

@router.get('/admin/agreements/{draft_id}')
def get_draft(draft_id: int, db: Session = Depends(get_db), admin=Depends(require_admin)):
    row = db.query(AgreementDraft, models.User).outerjoin(models.User, AgreementDraft.user_id == models.User.id).filter(AgreementDraft.id == draft_id).first()
    if row is None:
        raise HTTPException(404, 'Saved agreement not found')
    draft, user = row
    return {**metadata(draft, user), 'brief': draft.brief, 'document': draft.document}
