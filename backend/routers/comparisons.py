from typing import Literal
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.orm import Session
from auth import get_current_user
from database import get_db
from routers.analyses import owned as owned_analysis
from routers.agreements import owned as owned_draft
from services.agreement_history import AgreementVersion
from services.comparison import compare_documents
import models

router = APIRouter()

class DocumentRef(BaseModel):
    model_config = ConfigDict(extra='forbid')
    kind: Literal['analysis', 'draft']
    id: int = Field(gt=0)
    version_id: int | None = Field(default=None, gt=0)

class ComparisonRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    before: DocumentRef
    after: DocumentRef


def resolve(ref, db, user):
    if ref.kind == 'analysis':
        if ref.version_id: raise HTTPException(422, 'Analysis references do not have draft version IDs')
        row = owned_analysis(ref.id, db, user)
        if not row.chat_document:
            raise HTTPException(422, 'This older analysis has no source text. Analyse the document again to compare it.')
        return {'title': row.file_name, 'text': row.chat_document.text, 'flags': row.flags or [],
                'risk_score': row.risk_score, 'risk_level': row.risk_level, 'ai_powered': row.ai_powered, 'analysis_id': row.id,
                'scoring_version': (row.review_record.details if row.review_record else {}).get('scoring_version')}
    draft = owned_draft(ref.id, db, user)
    doc = draft.document
    label = 'Current saved draft'
    if ref.version_id:
        version = db.query(AgreementVersion).filter_by(id=ref.version_id, draft_id=draft.id).first()
        if not version: raise HTTPException(404, 'Draft version not found')
        doc = version.document
        label = 'Saved ' + version.created_at.isoformat()
    text = doc['title'] + '\n\n' + '\n\n'.join(f'{i + 1}. {section["heading"]}\n{section["body"]}' for i, section in enumerate(doc['sections']))
    return {'title': doc['title'], 'text': text, 'flags': [], 'draft_id': draft.id, 'version_label': label}

@router.post('/comparisons')
def compare(data: ComparisonRequest, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return compare_documents(resolve(data.before, db, user), resolve(data.after, db, user))
