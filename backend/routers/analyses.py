from services.contract_chat import ChatDocument
from fastapi import APIRouter, Depends, HTTPException, File, UploadFile
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool
from config import MAX_FILE_BYTES, MAX_TEXT_CHARS
from services.documents import extract_document, validate_text
from database import get_db
from auth import get_current_user
from services.analysis import analyse
import models

router = APIRouter()

class AnalyseRequest(BaseModel):
    text: str = Field(min_length=50, max_length=MAX_TEXT_CHARS)
    file_name: str = Field(default="Pasted Text", min_length=1, max_length=255)
    file_size: int = Field(default=0, ge=0, le=MAX_FILE_BYTES)


@router.post("/analyse/upload")
async def analyse_upload(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    try:
        content = await file.read(MAX_FILE_BYTES + 1)
    finally:
        await file.close()
    text, filename = await run_in_threadpool(extract_document, file.filename, content)
    return await analyse_doc(AnalyseRequest(text=text, file_name=filename, file_size=len(content)), db, current_user)


@router.post("/analyse")
async def analyse_doc(
    data: AnalyseRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    text = validate_text(data.text)
    result = await analyse(text, data.file_name.strip() or "Pasted Text", data.file_size)

    analysis = models.Analysis(
        user_id      = current_user.id,
        file_name    = result["file_name"],
        file_size    = result["file_size"],
        risk_score   = result["risk_score"],
        risk_level   = result["risk_level"],
        summary      = result["summary"],
        flags        = result["flags"],
        categories   = result["categories"],
        word_count   = result["word_count"],
        clause_count = result["clause_count"],
        ai_powered   = result["ai_powered"],
    )
    db.add(analysis)
    db.add(ChatDocument(analysis=analysis, text=text))
    db.commit()
    db.refresh(analysis)

    return {
        "success":    True,
        "id":         analysis.id,
        "ai_powered": analysis.ai_powered,
    }

@router.get("/analyses")
def list_analyses(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    analyses = db.query(models.Analysis).filter(
        models.Analysis.user_id == current_user.id
    ).order_by(models.Analysis.created_at.desc()).all()

    return [_format(a) for a in analyses]

@router.get("/analyses/{analysis_id}")
def get_analysis(
    analysis_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    analysis = db.query(models.Analysis).filter(
        models.Analysis.id == analysis_id,
        models.Analysis.user_id == current_user.id
    ).first()
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
    return _format(analysis)

@router.delete("/analyses/{analysis_id}")
def delete_analysis(
    analysis_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    analysis = db.query(models.Analysis).filter(
        models.Analysis.id == analysis_id,
        models.Analysis.user_id == current_user.id
    ).first()
    if not analysis:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(analysis)
    db.commit()
    return {"success": True}

def _format(a: models.Analysis) -> dict:
    return {
        "id":           a.id,
        "file_name":    a.file_name,
        "file_size":    a.file_size,
        "risk_score":   a.risk_score,
        "risk_level":   a.risk_level,
        "risk_label":   a.risk_label,
        "risk_color":   a.risk_color,
        "summary":      a.summary,
        "flags":        a.flags,
        "categories":   a.categories,
        "word_count":   a.word_count,
        "clause_count": a.clause_count,
        "ai_powered":   a.ai_powered,
        "created_at":   a.created_at.isoformat() if a.created_at else None,
        "user_name":    a.user.name if a.user else None,
    }
