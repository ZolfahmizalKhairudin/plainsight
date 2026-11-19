from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session, contains_eager, load_only
from database import get_db
from auth import get_admin_user
from services.document_privacy import deny_document_admin
from schemas import AdminUserUpdate
from routers.auth import check_email, commit_user, apply_profile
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

    return {
        "total_users":    total_users,
        "total_analyses": total_analyses,
        "high_risk":      high_risk,
        "ai_powered":     ai_powered,
        "recent_users":   _fmt_users(db, recent_users),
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
    return _fmt_users(db, users)

@router.get("/users/{user_id}")
def get_user(user_id: int, db: Session = Depends(get_db), _=Depends(get_admin_user)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return _fmt_users(db, [user])[0]

@router.put("/users/{user_id}")
def update_user(user_id: int, data: AdminUserUpdate, db: Session = Depends(get_db), admin=Depends(get_admin_user)):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    changes = data.model_dump(exclude_unset=True)
    if user_id == admin.id and changes.get("is_admin") is False:
        raise HTTPException(400, "Cannot remove your own admin access")
    if user_id != admin.id and "email" in changes and changes["email"] != user.email:
        raise HTTPException(403, "Only the account owner can change their email address")
    if "email" in changes:
        check_email(db, changes["email"], user_id)
    apply_profile(db, user, changes)
    commit_user(db, user)
    return _fmt_users(db, [user])[0]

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

def document_query(db, search=''):
    # Search public account metadata only; title matching would reveal hidden names.
    # The join also fills each row's user, and only the listed columns are read,
    # so a page of results is one query instead of one per row.
    q = (db.query(models.Analysis).outerjoin(models.User, models.Analysis.user_id == models.User.id)
         .options(contains_eager(models.Analysis.user),
                  load_only(models.Analysis.id, models.Analysis.user_id, models.Analysis.created_at)))
    if search.strip():
        pattern = '%' + search.strip() + '%'
        q = q.filter(models.User.name.ilike(pattern) | models.User.email.ilike(pattern) | models.User.username.ilike(pattern))
    return q

@router.get("/analyses")
def list_analyses(search: str = "", db: Session = Depends(get_db), _=Depends(get_admin_user)):
    rows = document_query(db, search).order_by(models.Analysis.created_at.desc(), models.Analysis.id.desc()).all()
    return [_fmt_analysis(a) for a in rows]

@router.get("/analyses/{analysis_id}")
def get_analysis(analysis_id: int, _=Depends(deny_document_admin)):
    # Kept as an explicit denial for old bookmarks and API clients.
    raise HTTPException(403, 'Document contents are private to their owner.')


@router.delete("/analyses/{analysis_id}")
def delete_analysis(analysis_id: int, db: Session = Depends(get_db), _=Depends(get_admin_user)):
    a = db.query(models.Analysis).filter(models.Analysis.id == analysis_id).first()
    if not a:
        raise HTTPException(status_code=404, detail="Not found")
    db.delete(a)
    db.commit()
    return {"success": True}

def analysis_counts(db, users):
    """Number of analyses per user, in one grouped query instead of loading every analysis."""
    ids = [u.id for u in users]
    if not ids:
        return {}
    rows = (db.query(models.Analysis.user_id, func.count(models.Analysis.id))
            .filter(models.Analysis.user_id.in_(ids)).group_by(models.Analysis.user_id).all())
    return dict(rows)

def _fmt_users(db, users):
    counts = analysis_counts(db, users)
    return [_fmt_user(u, counts.get(u.id, 0)) for u in users]

def _fmt_user(u, analyses_count):
    return {
        "id": u.id, "name": u.name, "email": u.email,
        "first_name": u.first_name, "last_name": u.last_name, "username": u.username,
        "role": u.role, "company": u.company, "avatar": u.avatar,
        "is_admin": u.is_admin,
        "analyses_count": analyses_count,
        "created_at": u.created_at.isoformat() if u.created_at else None,
    }

def _fmt_analysis(a):
    return {
        "id": a.id, "file_name": "Private document",
        "user_name": a.user.name if a.user else "Deleted user",
        "created_at": a.created_at.isoformat() if a.created_at else None,
    }
