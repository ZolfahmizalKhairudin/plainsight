"""Admin-only, database-paginated user and analysis lists."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from database import get_db
from auth import get_admin_user
from routers.admin import _fmt_users, _fmt_analysis, document_query
import models

router = APIRouter()

def paginate(query, page, formatter=None, format_rows=None):
    """One page of 25 rows. format_rows formats the whole page at once (for batched lookups)."""
    total = query.count()
    pages = max(1, (total + 24) // 25)
    page = min(page, pages)
    rows = query.offset((page - 1) * 25).limit(25).all()
    items = format_rows(rows) if format_rows else [formatter(row) for row in rows]
    return {'items': items, 'total': total, 'page': page, 'pages': pages, 'page_size': 25}

@router.get('/admin/paged/users')
def users(search: str = Query('', max_length=200), page: int = Query(1, ge=1), db: Session = Depends(get_db), admin=Depends(get_admin_user)):
    query = db.query(models.User)
    if search.strip():
        pattern = '%' + search.strip() + '%'
        query = query.filter(models.User.name.ilike(pattern) | models.User.email.ilike(pattern) | models.User.username.ilike(pattern))
    query = query.order_by(models.User.created_at.desc(), models.User.id.desc())
    return paginate(query, page, format_rows=lambda rows: _fmt_users(db, rows))

@router.get('/admin/paged/analyses')
def analyses(search: str = Query('', max_length=200), page: int = Query(1, ge=1), db: Session = Depends(get_db), admin=Depends(get_admin_user)):
    query = document_query(db, search).order_by(models.Analysis.created_at.desc(), models.Analysis.id.desc())
    return paginate(query, page, _fmt_analysis)
