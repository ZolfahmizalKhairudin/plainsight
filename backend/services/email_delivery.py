"""Transactional email through Brevo HTTPS. Never logs credentials or documents."""
import base64
import logging
import os
import re
from datetime import datetime, timedelta, timezone
from html import escape

import httpx
from fastapi import HTTPException
from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, func
from database import Base, SessionLocal
from models import User

logger = logging.getLogger(__name__)


class EmailDelivery(Base):
    __tablename__ = 'email_deliveries'
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    kind = Column(String(20), nullable=False)
    status = Column(String(20), nullable=False, default='attempted')
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc), index=True)


def email_config():
    key = os.getenv('BREVO_API_KEY', '').strip()
    sender = os.getenv('EMAIL_FROM_ADDRESS', '').strip()
    name = os.getenv('EMAIL_FROM_NAME', 'Plainsight').strip() or 'Plainsight'
    if not key or not re.fullmatch(r'[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+', sender):
        raise HTTPException(503, 'Email is not enabled yet. Please contact the administrator.')
    return key, sender, name


def send_email(recipient, subject, body, attachment_name=None):
    key, sender, name = email_config()
    payload = {'sender': {'email': sender, 'name': name}, 'to': [{'email': recipient}],
               'subject': subject[:200], 'textContent': body,
               'htmlContent': '<!doctype html><html><body style="font-family:Georgia,serif;color:#25301f;background:#f7f9f3;padding:24px"><div style="max-width:720px;margin:auto;border:1px solid #ccd5c1;border-radius:16px;padding:24px;background:#fff"><h2>Plainsight</h2><div style="white-space:pre-wrap;overflow-wrap:anywhere">' + escape(body) + '</div></div></body></html>'}
    if attachment_name:
        # Self-contained, UTF-8 report; no external URLs or source-file attachments.
        payload['attachment'] = [{'name': attachment_name, 'content': base64.b64encode(body.encode('utf-8')).decode('ascii')}]
    try:
        with httpx.Client(timeout=20) as client:
            response = client.post('https://api.brevo.com/v3/smtp/email',
                headers={'api-key': key, 'accept': 'application/json'}, json=payload)
    except httpx.RequestError:
        raise HTTPException(502, 'The email service could not be reached. Delivery may be uncertain; check your inbox before retrying.') from None
    if response.status_code == 429:
        raise HTTPException(429, 'The email service limit was reached. Please try again later.')
    if not response.is_success:
        logger.warning('Email provider rejected request (HTTP %s).', response.status_code)
        raise HTTPException(502, 'The email service rejected this message. Ask the administrator to check sender verification and account limits.')
    try:
        if not response.json().get('messageId'):
            raise ValueError()
    except (ValueError, AttributeError):
        raise HTTPException(502, 'Email delivery could not be confirmed. Check your inbox before trying again.') from None


def reserve_delivery(db, user_id, kind):
    """Serialize per user in PostgreSQL; attempts (including failures) count."""
    email_config()
    db.query(User).filter(User.id == user_id).with_for_update().first()
    now = datetime.now(timezone.utc)
    query = db.query(EmailDelivery).filter(EmailDelivery.user_id == user_id)
    if query.filter(EmailDelivery.created_at >= now - timedelta(seconds=60)).first():
        db.rollback()
        raise HTTPException(429, 'Please wait one minute before sending another email.')
    if query.filter(EmailDelivery.created_at >= now - timedelta(hours=24)).count() >= 20:
        db.rollback()
        raise HTTPException(429, 'Daily email limit reached. Please try again tomorrow.')
    attempt = EmailDelivery(user_id=user_id, kind=kind, status='attempted')
    db.add(attempt)
    db.commit()
    db.refresh(attempt)
    return attempt


def deliver(db, user, kind, subject, body, attachment_name=None):
    attempt = reserve_delivery(db, user.id, kind)
    try:
        send_email(user.email, subject, body, attachment_name)
    except HTTPException:
        attempt.status = 'unconfirmed'
        db.commit()
        raise
    attempt.status = 'accepted'
    db.commit()
    return {'message': 'Email accepted for delivery. Check your inbox and spam folder.'}


def welcome_email(user_id):
    # Best effort after signup: an email outage must not undo account creation.
    try:
        with SessionLocal() as db:
            user = db.get(User, user_id)
            if not user:
                return
            deliver(db, user, 'welcome', 'Welcome to Plainsight',
                f'Welcome, {user.first_name or user.name}!\n\nYour Plainsight account is ready.\n\nAnalyse a document, ask questions about its terms, or create an agreement draft.\n\nYou can email yourself reports and drafts using the Email me buttons.\n\nThis welcome message does not verify ownership of your email address.\n\nThe Plainsight team')
    except Exception:
        logger.warning('Welcome email could not be sent; signup completed successfully.')


def analysis_text(a):
    parts = ['PLAINSIGHT ANALYSIS REPORT', a.file_name or 'Document',
             f'Risk: {a.risk_label} ({a.risk_score}/100)',
             f'Analysis method: {"AI-powered" if a.ai_powered else "Built-in rules"}',
             f'Words: {a.word_count} | Estimated clauses: {a.clause_count}',
             'SUMMARY', a.summary or 'No summary available.', 'CATEGORY SCORES']
    for key, value in (a.categories or {}).items():
        parts.append(f'{key}: {value}')
    parts.append('FINDINGS')
    for i, flag in enumerate(a.flags or [], 1):
        parts.append(f'{i}. {flag.get("title", "Finding")}')
        for key, value in flag.items():
            if key != 'title' and value is not None:
                parts.append(f'{key.replace("_", " ").capitalize()}: {value}')
    if not a.flags:
        parts.append('No flags recorded. This does not guarantee that the agreement is safe to sign.')
    parts.append('This report supports review and does not guarantee legal validity or replace professional advice.')
    return '\n\n'.join(parts)


def draft_text(document):
    parts = [document.title, 'DRAFT — FOR REVIEW']
    for i, section in enumerate(document.sections, 1):
        heading = re.sub(r'^\s*\d+(?:\.\d+)*[.)]?\s+', '', section.heading)
        parts += [f'{i}. {heading}', section.body]
    if document.missing_details:
        parts += ['DETAILS TO COMPLETE', *document.missing_details]
    if document.suggestions:
        parts.append('OPTIONAL SUGGESTIONS — NOT PART OF THE AGREED TERMS')
        for suggestion in document.suggestions:
            parts += [suggestion.title, suggestion.reason]
            if suggestion.proposed_clause:
                parts.append('Proposed wording: ' + suggestion.proposed_clause)
    parts.append('This is a draft for review, not a signed or legally approved agreement.')
    return '\n\n'.join(parts)
