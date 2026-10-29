from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from database import get_db
from auth import get_admin_user
from schemas import AdminUserUpdate
from routers.auth import check_email, commit_user, apply_profile
from routers.analyses import _format
from services.uploads import delete_user_images
import models

router = APIRouter()

@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), _=Depends(get_admin_user)):
    total_users    = db.query(models.User).count()
    total_analyses = db.query(models.Analysis).count()
    high_risk      = db.query(models.Analysis).filter(models.Analysis.risk_level == "high").count()
    ai_powered     = db.query(models.Analysis).filter(models.Analysis.ai_powered == True).count()
    recent_users   = db.query(models.User).order_by(models.User.created_at.desc()).limit(5).all()
    recent_analyses = db.query(models.Analysis).order_by(models.Analysis.created_at.desc()).limit(5).all()

    return {
        "total_users":    total_users,
        "total_analyses": total_analyses,
        "high_risk":      high_risk,
        "ai_powered":     ai_powered,
        "recent_users":   [_fmt_user(u) for u in recent_users],
        "recent_analyses":[_fmt_analysis(a) for a in recent_analyses],
    }

@router.get("/users")
def list_users(search: str = "", db: Session = Depends(get_db), _=Depends(get_admin_user)):
    q = db.query(models.User)
    if search:
        q = q.filter(
            models.User.name.ilike(f"%{search}%") |
            models.User.email.ilike(f"%{search}%") |
            models.User.username.ilike(f"%{search}%")
        )
    users = q.order_by(models.User.created_at.desc()).all()
    return [_fmt_user(u) for u in users]

@router.get("/users/{user_id}")
def get_user(user_id: int, db: Session = Depends(get_db), _=Depends(get_admin_user)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    analyses = db.query(models.Analysis).filter(models.Analysis.user_id == user_id).order_by(models.Analysis.created_at.desc()).all()
    return {**_fmt_user(user), "analyses": [_fmt_analysis(a) for a in analyses]}

@router.put("/users/{user_id}")
def update_user(user_id: int, data: AdminUserUpdate, db: Session = Depends(get_db), admin=Depends(get_admin_user)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    changes = data.model_dump(exclude_unset=True)
    if user_id == admin.id and changes.get("is_admin") is False:
        raise HTTPException(400, "Cannot remove your own admin access")
    if "email" in changes:
        check_email(db, changes["email"], user_id)
    apply_profile(db, user, changes)
    commit_user(db, user)
    return _fmt_user(user)

@router.delete("/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db), admin=Depends(get_admin_user)):
    if user_id == admin.id:
        raise HTTPException(status_code=400, detail="Cannot delete your own account")
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    images = (user.avatar, user.cover)
    db.delete(user)
    db.commit()
    delete_user_images(*images)
    return {"success": True}

@router.get("/analyses")
def list_analyses(search: str = "", risk: str = "", db: Session = Depends(get_db), _=Depends(get_admin_user)):
    q = db.query(models.Analysis)
    if search:
        q = q.filter(models.Analysis.file_name.ilike(f"%{search}%"))
    if risk:
        q = q.filter(models.Analysis.risk_level == risk)
    analyses = q.order_by(models.Analysis.created_at.desc()).all()
    return [_fmt_analysis(a) for a in analyses]

@router.get("/analyses/{analysis_id}")
def get_analysis(analysis_id: int, db: Session = Depends(get_db), _=Depends(get_admin_user)):
    analysis = db.get(models.Analysis, analysis_id)
    if not analysis:
        raise HTTPException(404, "Analysis not found")
    return _format(analysis)


@router.delete("/analyses/{analysis_id}")
def delete_analysis(analysis_id: int, db: Session = Depends(get_db), _=Depends(get_admin_user)):
    a = db.query(models.Analysis).filter(models.Analysis.id == analysis_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(a)
    db.commit()
    return {"success": True}

def _fmt_user(u):
    return {
        "id": u.id, "name": u.name, "email": u.email,
        "first_name": u.first_name, "last_name": u.last_name, "username": u.username,
        "role": u.role, "company": u.company, "avatar": u.avatar,
        "is_admin": u.is_admin,
        "analyses_count": len(u.analyses) if u.analyses else 0,
        "created_at": u.created_at.isoformat() if u.created_at else None,
    }

def _fmt_analysis(a):
    return {
        "id": a.id, "file_name": a.file_name,
        "risk_score": a.risk_score, "risk_level": a.risk_level,
        "risk_label": a.risk_label, "risk_color": a.risk_color,
        "ai_powered": a.ai_powered,
        "user_name": a.user.name if a.user else "Deleted",
        "created_at": a.created_at.isoformat() if a.created_at else None,
    }
