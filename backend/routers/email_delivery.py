from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from auth import get_current_user
from database import get_db
from models import Analysis, User
from services.agreement_builder import DraftDocument
from services.email_delivery import deliver, analysis_text, draft_text, subject_line
from services.email_templates import analysis_email_html, draft_email_html, public_app_url

router = APIRouter()


@router.post('/analyses/{analysis_id}/email')
def email_analysis(analysis_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    analysis = db.query(Analysis).filter(Analysis.id == analysis_id, Analysis.user_id == user.id).first()
    if not analysis:
        raise HTTPException(404, 'Analysis not found')
    return deliver(db, user, 'analysis', subject_line('Plainsight report: ', analysis.file_name), analysis_text(analysis),
                   'plainsight-analysis.txt', html=analysis_email_html(analysis, public_app_url()))


@router.post('/agreements/email')
def email_draft(document: DraftDocument, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    # Validate and send the editor's current draft, including unsaved edits.
    # Recipient is always loaded from the authenticated account, never the request.
    return deliver(db, user, 'draft', subject_line('Plainsight draft: ', document.title), draft_text(document),
                   'plainsight-agreement-draft.txt', html=draft_email_html(document))
