"""Admin-only deletion of saved agreement drafts."""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from auth import get_admin_user
from services.agreement_builder import AgreementDraft

router = APIRouter()

@router.delete('/admin/agreements/{draft_id}/delete')
def delete_agreement(draft_id: int, db: Session = Depends(get_db), admin=Depends(get_admin_user)):
    draft = db.get(AgreementDraft, draft_id)
    if draft is None:
        raise HTTPException(404, 'Agreement not found')
    db.delete(draft)
    db.commit()
    return {'success': True}
