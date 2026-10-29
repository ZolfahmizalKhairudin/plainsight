"""Admin-only, database-paginated user and analysis lists."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from database import get_db
from auth import get_admin_user
from routers.admin import _fmt_user, _fmt_analysis
import models

router = APIRouter()

def paginate(query, page, formatter):
    total = query.count()
    pages = max(1, (total + 24) // 25)
    page = min(page, pages)
    return {'items': [formatter(row) for row in query.offset((page - 1) * 25).limit(25).all()],
            'total': total, 'page': page, 'pages': pages, 'page_size': 25}

@router.get('/admin/paged/users')
def users(search: str = Query('', max_length=200), page: int = Query(1, ge=1), db: Session = Depends(get_db), admin=Depends(get_admin_user)):
    query = db.query(models.User)
    if search.strip():
        pattern = '%' + search.strip() + '%'
        query = query.filter(models.User.name.ilike(pattern) | models.User.email.ilike(pattern) | models.User.username.ilike(pattern))
    query = query.order_by(models.User.created_at.desc(), models.User.id.desc())
    return paginate(query, page, _fmt_user)

@router.get('/admin/paged/analyses')
def analyses(search: str = Query('', max_length=200), risk: str = Query('', pattern=r'^(high|medium|low|ok)?$'), page: int = Query(1, ge=1), db: Session = Depends(get_db), admin=Depends(get_admin_user)):
    query = db.query(models.Analysis)
    if search.strip(): query = query.filter(models.Analysis.file_name.ilike('%' + search.strip() + '%'))
    if risk: query = query.filter(models.Analysis.risk_level == risk)
    query = query.order_by(models.Analysis.created_at.desc(), models.Analysis.id.desc())
    return paginate(query, page, _fmt_analysis)
