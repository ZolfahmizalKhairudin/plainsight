from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from auth import get_current_user
from database import get_db
import models
from services.agreement_builder import AgreementDraft, AgreementBrief, SaveDraft, generate_agreement
from services.agreement_history import AgreementVersion, draft_version, snapshot
from services.agreement_quality import make_quality, trusted_quality, DraftAudit, AUDIT_PROMPT
from services.gemini_json import request_json
from services.progress import progress_response
import os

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
    return {**summary(draft), 'brief': draft.brief, 'document': draft.document, 'version': draft_version(draft)}

@router.post('/agreements/generate')
async def generate(brief: AgreementBrief, user: models.User = Depends(get_current_user)):
    return await generate_agreement(brief)

@router.post('/agreements/generate/stream')
async def generate_stream(brief: AgreementBrief, user: models.User = Depends(get_current_user)):
    async def work(progress):
        document = await generate_agreement(brief, progress)
        return {'document': document.model_dump()}
    return progress_response(work)

@router.post('/agreements/check')
def check(data: SaveDraft, user: models.User = Depends(get_current_user)):
    return make_quality(data.brief, data.document)

@router.post('/agreements/review')
async def review(data: SaveDraft, user: models.User = Depends(get_current_user)):
    key = os.getenv('GEMINI_API_KEY', '').strip()
    if not key: raise HTTPException(503, 'AI review isn’t available right now. The built-in checks still work.')
    try:
        audit = await request_json(AUDIT_PROMPT, {'brief': data.brief.model_dump(mode='json'), 'draft': data.document.model_dump(exclude={'quality'})}, DraftAudit, key, reasoning=False)
        return make_quality(data.brief, data.document, audit)
    except Exception:
        raise HTTPException(502, 'The full review could not be validated. Your current draft is preserved; please retry.') from None

@router.get('/agreements/{draft_id}/versions')
def versions(draft_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    draft = owned(draft_id, db, user)
    rows = db.query(AgreementVersion).filter_by(draft_id=draft.id).order_by(AgreementVersion.id.desc()).all()
    return [{'id': row.id, 'version': row.version, 'created_at': row.created_at.isoformat()} for row in rows]

@router.get('/agreements/{draft_id}/versions/{version_id}')
def version_detail(draft_id: int, version_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    owned(draft_id, db, user)
    row = db.query(AgreementVersion).filter_by(id=version_id, draft_id=draft_id).first()
    if not row: raise HTTPException(404, 'Version not found')
    return {'id': row.id, 'draft_id': row.draft_id, 'version': row.version, 'brief': row.brief, 'document': row.document}


def reviewed_document(data):
    document = data.document
    document.quality = trusted_quality(data.brief, document) or make_quality(data.brief, document)
    return document.model_dump()

@router.get('/agreements')
def drafts(db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    rows = db.query(AgreementDraft).filter(AgreementDraft.user_id == user.id).order_by(AgreementDraft.updated_at.desc(), AgreementDraft.id.desc()).all()
    return [summary(row) for row in rows]

@router.post('/agreements', status_code=201)
def create(data: SaveDraft, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    draft = AgreementDraft(user_id=user.id, title=data.document.title,
        brief=data.brief.model_dump(mode='json'), document=reviewed_document(data))
    db.add(draft)
    db.flush()
    snapshot(db, draft)
    db.commit()
    db.refresh(draft)
    return detail(draft)

@router.get('/agreements/{draft_id}')
def read(draft_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return detail(owned(draft_id, db, user))

@router.put('/agreements/{draft_id}')
def update(draft_id: int, data: SaveDraft, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    draft = db.query(AgreementDraft).filter_by(id=draft_id, user_id=user.id).populate_existing().with_for_update().first()
    if draft is None: raise HTTPException(404, 'Draft not found')
    if data.expected_version is None:
        raise HTTPException(428, 'Reload the saved draft before updating it. Its current version is required to protect changes made in another tab.')
    if data.expected_version != draft_version(draft):
        raise HTTPException(409, 'This saved draft changed in another tab. Your edits are preserved; reload the saved version before overwriting it.')
    snapshot(db, draft)
    draft.title = data.document.title
    draft.brief = data.brief.model_dump(mode='json')
    draft.document = reviewed_document(data)
    db.flush()
    snapshot(db, draft)
    db.commit()
    db.refresh(draft)
    return detail(draft)

@router.delete('/agreements/{draft_id}')
def delete(draft_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    db.delete(owned(draft_id, db, user))
    db.commit()
    return {'success': True}
