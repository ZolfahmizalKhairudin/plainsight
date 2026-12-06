import asyncio
import hashlib
import logging
from fastapi import APIRouter, Depends, HTTPException, File, UploadFile, Form
from sqlalchemy import Column, ForeignKey, Integer, String
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, relationship, backref, load_only, selectinload
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool
from config import MAX_FILE_BYTES, MAX_TEXT_CHARS
from services.documents import extract_document_details, validate_text
from database import Base, SessionLocal, get_db
from auth import get_current_user
from services.document_privacy import deny_document_admin
from services.document_uploads import receive_upload
from routers.document_uploads import DocumentUploadTicket
from services.analysis import analyse
from services.gemini_json import GeminiReviewError
from services.contract_chat import ChatDocument
from services.review_records import AnalysisReview
from services.evidence import EvidenceIndex
from services.progress import progress_response
import models

router = APIRouter()
logger = logging.getLogger(__name__)

class AnalysisSubmission(Base):
    __tablename__ = 'analysis_submissions'
    user_id = Column(Integer, ForeignKey('users.id', ondelete='CASCADE'), primary_key=True)
    request_id = Column(String(80), primary_key=True)
    input_hash = Column(String(64), nullable=False)
    analysis_id = Column(Integer, ForeignKey('analyses.id', ondelete='CASCADE'), nullable=False)
    analysis = relationship('Analysis', backref=backref('submissions', cascade='all, delete-orphan'))

class AnalyseRequest(BaseModel):
    text: str = Field(min_length=50, max_length=MAX_TEXT_CHARS)
    file_name: str = Field(default='Pasted Text', min_length=1, max_length=255)
    file_size: int = Field(default=0, ge=0, le=MAX_FILE_BYTES)
    request_id: str | None = Field(default=None, pattern=r'^[A-Za-z0-9_-]{8,80}$')


def _existing(db, user_id, request_id, digest):
    if not request_id:
        return None
    row = db.get(AnalysisSubmission, (user_id, request_id))
    if row:
        if row.input_hash != digest:
            raise HTTPException(409, 'This retry belongs to different text. Start a new analysis.')
        analysis = db.get(models.Analysis, row.analysis_id)
        if not analysis.ai_powered:
            raise HTTPException(409, 'This submission used built-in checks. Reload the page and submit the document again for a Gemini review.')
        return {'success': True, 'id': analysis.id, 'ai_powered': analysis.ai_powered, 'reused': True}


async def perform_analysis(data, db, user_id, extraction=None, progress=None):
    text = validate_text(data.text)
    digest = hashlib.sha256((data.file_name + '\n' + text).encode()).hexdigest()
    existing = _existing(db, user_id, data.request_id, digest)
    if existing:
        return existing
    if progress: await progress('validation', 'Checking readable text and document limits')
    try:
        result = await analyse(text, data.file_name.strip() or 'Pasted Text', data.file_size, progress=progress)
    except GeminiReviewError as error:
        logger.warning('AI review failed: %s', error)
        if error.code in {'configuration', 'authentication', 'access_denied', 'model_unavailable'}:
            raise HTTPException(503, 'Gemini review is unavailable. Contact the site administrator.') from None
        if error.code == 'input_limit':
            raise HTTPException(422, 'Gemini could not process this document size. Try splitting it into smaller documents.') from None
        if error.code == 'timeout':
            raise HTTPException(504, 'Gemini review timed out. Please try again.') from None
        if error.code in {'provider_unavailable', 'connection', 'quota'}:
            raise HTTPException(503, 'Gemini is temporarily unavailable. Wait a moment, then try again.') from None
        raise HTTPException(502, 'Gemini could not complete the review. Please try again.') from None
    if progress: await progress('saving', 'Saving the report and its source text to your account')
    analysis = models.Analysis(user_id=user_id, **{key: result[key] for key in (
        'file_name', 'file_size', 'risk_score', 'risk_level', 'summary', 'flags', 'categories', 'word_count', 'clause_count', 'ai_powered')})
    db.add(analysis)
    db.add(ChatDocument(analysis=analysis, text=text))
    db.add(AnalysisReview(analysis=analysis, details={**result.get('review', {}),
        'scoring_version': result.get('scoring_version'),
        'extraction': extraction or {'format': 'pasted_text', 'warnings': [], 'ocr_pages': 0}}))
    if data.request_id:
        db.flush()
        db.add(AnalysisSubmission(user_id=user_id, request_id=data.request_id, input_hash=digest, analysis_id=analysis.id))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = _existing(db, user_id, data.request_id, digest)
        if existing:
            return existing
        raise
    db.refresh(analysis)
    return {'success': True, 'id': analysis.id, 'ai_powered': analysis.ai_powered}


async def _read_upload(file):
    try:
        content = await file.read(MAX_FILE_BYTES + 1)
    finally:
        await file.close()
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(413, 'Document must be 10 MB or smaller')
    return content

@router.post('/analyse/upload')
async def analyse_upload(file: UploadFile = File(...), db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    content = await _read_upload(file)
    document = await run_in_threadpool(extract_document_details, file.filename, content)
    return await perform_analysis(AnalyseRequest(text=document.text, file_name=document.filename, file_size=len(content)), db, user.id, document.metadata)

@router.post('/analyse')
async def analyse_doc(data: AnalyseRequest, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    return await perform_analysis(data, db, current_user.id)

@router.post('/analyse/stream')
async def analyse_stream(data: AnalyseRequest, user: models.User = Depends(get_current_user)):
    user_id = user.id
    async def work(progress):
        with SessionLocal() as db:
            return await perform_analysis(data, db, user_id, progress=progress)
    return progress_response(work)

@router.post('/analyse/upload/stream')
async def upload_stream(file: UploadFile = File(...), request_id: str = Form(pattern=r'^[A-Za-z0-9_-]{8,80}$'), user: models.User = Depends(get_current_user)):
    content = await _read_upload(file)
    return upload_progress(file.filename, content, request_id, user.id)


class StoredAnalysisUpload(DocumentUploadTicket):
    request_id: str = Field(pattern=r'^[A-Za-z0-9_-]{8,80}$')


@router.post('/analyse/stored-upload/stream')
async def stored_upload_stream(data: StoredAnalysisUpload, user: models.User = Depends(get_current_user)):
    filename, content = await receive_upload(user.id, data.ticket)
    return upload_progress(filename, content, data.request_id, user.id)


def upload_progress(filename, content, request_id, user_id):
    async def work(progress):
        await progress('extraction', 'Reading the uploaded document')
        loop = asyncio.get_running_loop()
        def from_worker(stage, message):
            loop.call_soon_threadsafe(lambda: asyncio.create_task(progress(stage, message)))
        document = await run_in_threadpool(extract_document_details, filename, content, from_worker)
        with SessionLocal() as db:
            return await perform_analysis(AnalyseRequest(text=document.text, file_name=document.filename,
                file_size=len(content), request_id=request_id), db, user_id, document.metadata, progress)
    return progress_response(work)


def owned(analysis_id, db, user):
    analysis = db.query(models.Analysis).filter(models.Analysis.id == analysis_id, models.Analysis.user_id == user.id).first()
    if not analysis:
        raise HTTPException(404, 'Analysis not found')
    return analysis


def source_detail(analysis):
    if not analysis.chat_document:
        raise HTTPException(404, 'Source text is unavailable for this older analysis. Analyse the document again to enable clause highlighting.')
    text = analysis.chat_document.text
    index = EvidenceIndex(text)
    flags, _ = index.ground(analysis.flags or [])
    return {'analysis_id': analysis.id, 'text': text, 'flags': flags,
            'extraction': (analysis.review_record.details if analysis.review_record else {}).get('extraction', {})}

@router.get('/analyses/{analysis_id}/source')
def get_source(analysis_id: int, db: Session = Depends(get_db), user: models.User = Depends(get_current_user)):
    return source_detail(owned(analysis_id, db, user))

@router.get('/admin/analyses/{analysis_id}/source')
def admin_source(analysis_id: int, _=Depends(deny_document_admin)):
    return None

@router.get('/analyses')
def list_analyses(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    # Findings, summaries and categories stay on the report page (GET /analyses/{id}), so they are
    # neither read from the database nor sent here. Review records load in one query for the whole list.
    A = models.Analysis
    rows = (db.query(A).options(load_only(*(getattr(A, key) for key in LIST_COLUMNS)), selectinload(A.review_record))
            .filter(A.user_id == current_user.id).order_by(A.created_at.desc()).all())
    return [{**{key: getattr(a, key) for key in LIST_COLUMNS if key != 'created_at'},
             'risk_label': a.risk_label, 'review': a.review_record.details if a.review_record else None,
             'created_at': a.created_at.isoformat() if a.created_at else None, 'user_name': current_user.name} for a in rows]

@router.get('/analyses/{analysis_id}')
def get_analysis(analysis_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    return _format(owned(analysis_id, db, current_user))

@router.delete('/analyses/{analysis_id}')
def delete_analysis(analysis_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    db.delete(owned(analysis_id, db, current_user)); db.commit()
    return {'success': True}


LIST_COLUMNS = ('id', 'file_name', 'file_size', 'risk_score', 'risk_level', 'word_count', 'clause_count', 'ai_powered', 'created_at')


def _format(a):
    return {**{key: getattr(a, key) for key in ('id', 'file_name', 'file_size', 'risk_score', 'risk_level', 'risk_label',
        'risk_color', 'summary', 'flags', 'categories', 'word_count', 'clause_count', 'ai_powered')},
        'review': a.review_record.details if a.review_record else None,
        'created_at': a.created_at.isoformat() if a.created_at else None,
        'user_name': a.user.name if a.user else None}
