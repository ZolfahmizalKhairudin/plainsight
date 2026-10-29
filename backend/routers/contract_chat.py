from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from auth import get_current_user
from database import get_db
import models
from services.contract_chat import ChatDocument, ChatRequest, answer_document, usable_text

router = APIRouter()

def owned_analysis(analysis_id, db, user):
    query = db.query(models.Analysis).filter(models.Analysis.id == analysis_id)
    if not user.is_admin:
        query = query.filter(models.Analysis.user_id == user.id)
    analysis = query.first()
    if analysis is None:
        raise HTTPException(404, 'Analysis not found')
    return analysis

@router.get('/analyses/{analysis_id}/chat')
def chat_info(analysis_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    analysis = owned_analysis(analysis_id, db, user)
    source = db.get(ChatDocument, analysis.id)
    ready = bool(source and usable_text(source.text))
    return {'id': analysis.id, 'file_name': analysis.file_name, 'ready': ready,
            'reason': '' if ready else 'Upload and analyse this file again. This report has no readable source text saved for chat.'}

@router.post('/analyses/{analysis_id}/chat')
async def chat(analysis_id: int, request: ChatRequest, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    analysis = owned_analysis(analysis_id, db, user)
    source = db.get(ChatDocument, analysis.id)
    if source is None:
        raise HTTPException(409, 'Upload and analyse this file again to enable document chat.')
    return await answer_document(source.text, analysis.file_name, request)
