"""Admin-only daily creation counts for today and the preceding days (7, 30 or 90 in total)."""
from datetime import date, datetime, time, timedelta
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session
from auth import get_admin_user
from database import get_db
from services.agreement_builder import AgreementDraft
import models

router = APIRouter()


def daily_counts(db, model, start, end):
    day = func.date(model.created_at)
    rows = (db.query(day, func.count(model.id))
            .filter(model.created_at >= start, model.created_at < end)
            .group_by(day).all())
    return {str(day)[:10]: int(count) for day, count in rows}


RANGES = (7, 30, 90)


@router.get('/admin/activity-seven-days')
def activity_seven_days(days: int = Query(7), db: Session = Depends(get_db), _=Depends(get_admin_user)):
    # The path keeps its original name; `days` widens the range for the dashboard's presets.
    if days not in RANGES:
        raise HTTPException(422, 'Range must be 7, 30 or 90 days')
    # Match created_at's database calendar instead of assuming naive dates are UTC.
    today = db.query(func.current_date()).scalar()
    if not isinstance(today, date):
        today = date.fromisoformat(str(today)[:10])
    span = days
    days = [today - timedelta(days=n) for n in range(span - 1, -1, -1)]
    start = datetime.combine(days[0], time.min)
    end = datetime.combine(today + timedelta(days=1), time.min)
    users = daily_counts(db, models.User, start, end)
    analyses = daily_counts(db, models.Analysis, start, end)
    agreements = daily_counts(db, AgreementDraft, start, end)
    return {
        'calendar': 'Database calendar',
        'days': [dict(date=d.isoformat(), users=users.get(d.isoformat(), 0),
                      analyses=analyses.get(d.isoformat(), 0),
                      agreements=agreements.get(d.isoformat(), 0)) for d in days],
    }
