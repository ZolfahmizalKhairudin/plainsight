from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from database import get_db
from routers.admin_agreements import require_admin, metadata
from services.agreement_builder import AgreementDraft
import models

router = APIRouter()

@router.get('/admin/agreements-search')
def search_agreements(search: str = Query('', max_length=200), page: int = Query(1, ge=1), db: Session = Depends(get_db), admin=Depends(require_admin)):
    query = db.query(AgreementDraft, models.User).outerjoin(models.User, AgreementDraft.user_id == models.User.id)
    if search.strip():
        pattern = '%' + search.strip() + '%'
        query = query.filter(AgreementDraft.title.ilike(pattern) | models.User.name.ilike(pattern) | models.User.email.ilike(pattern) | models.User.username.ilike(pattern))
    total = query.count()
    pages = max(1, (total + 24) // 25)
    page = min(page, pages)
    rows = query.order_by(AgreementDraft.updated_at.desc(), AgreementDraft.id.desc()).offset((page - 1) * 25).limit(25).all()
    return {'items': [metadata(draft, user) for draft, user in rows], 'total': total, 'page': page, 'pages': pages, 'page_size': 25}
