"""Admin-only deletion of saved agreement drafts."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from routers.admin_agreements import require_admin
from services.agreement_builder import AgreementDraft

router = APIRouter()

@router.delete('/admin/agreements/{draft_id}/delete')
def delete_agreement(draft_id: int, db: Session = Depends(get_db), admin=Depends(require_admin)):
    draft = db.get(AgreementDraft, draft_id)
    if draft is None:
        raise HTTPException(404, 'Agreement not found')
    db.delete(draft)
    db.commit()
    return {'success': True}
