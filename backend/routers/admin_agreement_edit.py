"""Compatibility routes: document editing is private; admin deletion is allowed."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from auth import get_admin_user
from database import get_db
from services.document_privacy import deny_document_admin
from routers.admin_agreement_delete import delete_agreement as delete_saved_agreement

router = APIRouter()


@router.get('/admin/agreements/{draft_id}/edit')
def load(draft_id: int, _=Depends(deny_document_admin)):
    # The dependency always refuses access, including for administrators.
    return None


@router.put('/admin/agreements/{draft_id}/edit')
def save(draft_id: int, _=Depends(deny_document_admin)):
    return None


@router.delete('/admin/agreements/{draft_id}/edit')
def delete_agreement(draft_id: int, db: Session = Depends(get_db), admin=Depends(get_admin_user)):
    return delete_saved_agreement(draft_id, db, admin)
