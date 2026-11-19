"""Censored admin listings; content access remains owner-only."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, load_only
from auth import get_admin_user
from services.document_privacy import deny_document_admin
from database import get_db
import models
from services.agreement_builder import AgreementDraft

router = APIRouter()

def metadata(draft, user):
    return {
        'id': draft.id, 'title': 'Private document',
        'owner_name': user.name if user else 'Deleted user',
        'owner_email': user.email if user else '',
        'updated_at': draft.updated_at.isoformat() if draft.updated_at else None,
    }

@router.get('/admin/agreements')
def list_drafts(page: int = Query(1, ge=1), db: Session = Depends(get_db), admin=Depends(get_admin_user)):
    # Listings show metadata only, so skip loading each draft's brief and document.
    query = (db.query(AgreementDraft, models.User).outerjoin(models.User, AgreementDraft.user_id == models.User.id)
             .options(load_only(AgreementDraft.id, AgreementDraft.user_id, AgreementDraft.updated_at)))
    total = query.count()
    rows = query.order_by(AgreementDraft.updated_at.desc(), AgreementDraft.id.desc()).offset((page - 1) * 25).limit(25).all()
    return {'items': [metadata(draft, user) for draft, user in rows], 'total': total, 'page': page, 'page_size': 25}

@router.get('/admin/agreements/{draft_id}')
def get_draft(draft_id: int, _=Depends(deny_document_admin)):
    return None
