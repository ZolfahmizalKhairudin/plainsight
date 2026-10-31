"""Admin-only editing of existing saved agreement content, with stale-save checks."""
import hashlib
import json
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session
from database import get_db
from routers.admin_agreements import require_admin
from services.agreement_builder import AgreementDraft, DraftDocument, AgreementBrief
from services.agreement_history import snapshot
from services.agreement_quality import make_quality, trusted_quality

router = APIRouter()

class EditRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    document: DraftDocument
    version: str = Field(pattern=r'^[0-9a-f]{64}$')

def version(draft):
    value = {'title': draft.title, 'document': draft.document, 'brief': draft.brief}
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False, default=str).encode()).hexdigest()

def response(draft):
    return {'id': draft.id, 'document': draft.document, 'version': version(draft)}

@router.get('/admin/agreements/{draft_id}/edit')
def load(draft_id: int, db: Session = Depends(get_db), admin=Depends(require_admin)):
    draft = db.get(AgreementDraft, draft_id)
    if draft is None: raise HTTPException(404, 'Agreement not found')
    return response(draft)

@router.put('/admin/agreements/{draft_id}/edit')
def save(draft_id: int, data: EditRequest, db: Session = Depends(get_db), admin=Depends(require_admin)):
    draft = db.query(AgreementDraft).filter(AgreementDraft.id == draft_id).populate_existing().with_for_update().first()
    if draft is None: raise HTTPException(404, 'Agreement not found')
    if version(draft) != data.version:
        raise HTTPException(409, 'This agreement changed after you opened it. Copy your edits, cancel, and reopen the editor to review the latest version.')
    snapshot(db, draft)
    brief = AgreementBrief.model_validate(draft.brief)
    data.document.quality = trusted_quality(brief, data.document) or make_quality(brief, data.document)
    draft.title = data.document.title
    draft.document = data.document.model_dump()
    db.flush()
    snapshot(db, draft)
    db.commit()
    db.refresh(draft)
    return response(draft)

@router.delete('/admin/agreements/{draft_id}/edit')
def delete_agreement(
    draft_id: int,
    db: Session = Depends(get_db),
    admin=Depends(require_admin),
):
    draft = db.get(AgreementDraft, draft_id)

    if draft is None:
        raise HTTPException(404, 'Agreement not found')

    db.delete(draft)
    db.commit()

    return {'success': True}