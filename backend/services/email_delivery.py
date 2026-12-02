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


def rejection_reason(response):
    """Log fixed diagnostic labels, never provider text, keys, addresses or OTPs."""
    try:
        payload = response.json()
        if not isinstance(payload, dict):
            return 'unclassified_response'
        message = str(payload.get('message', '')).lower()
        code = str(payload.get('code', '')).lower()
    except (ValueError, TypeError):
        return 'unclassified_response'
    if any(word in message for word in ('unrecognised ip', 'unrecognized ip', 'ip not authorized', 'ip not authorised', 'unauthorized ip', 'unauthorised ip', 'ip address is not authorized', 'ip address is not authorised')):
        return 'ip_not_authorized'
    if 'key not found' in message or 'invalid api key' in message or 'api key is invalid' in message:
        return 'api_key_not_recognized'
    if any(word in message for word in ('key is not enabled', 'key not enabled', 'key is disabled', 'key is deactivated', 'key has expired', 'key expired')):
        return 'api_key_inactive_or_expired'
    if any(word in message for word in ('access denied', 'permission', 'scope')):
        return 'api_key_permission_denied'
    if any(word in message for word in ('account is not activated', 'account has not been activated', 'account is suspended', 'account has been suspended', 'account is blocked')):
        return 'account_not_active'
    if 'sender' in message and any(word in message for word in ('valid', 'verif', 'authenticat')):
        return 'sender_not_verified'
    if 'not verified' in message:
        return 'verification_required'
    if code == 'unauthorized':
        return 'authentication_rejected_unspecified'
    return 'unclassified_response'


def email_html(body, verification_code=None, verification_url=None, verification_label='Verify email'):
    content = escape(body)
    if verification_code and re.fullmatch(r'[0-9]{6}', verification_code):
        content = content.replace(verification_code,
            '<strong style="display:inline-block;font-size:30px;font-weight:800;letter-spacing:8px;color:#25301f">' + verification_code + '</strong>', 1)
    if verification_url:
        from urllib.parse import urlsplit
        parsed = urlsplit(verification_url)
        if parsed.scheme not in ('https', 'http') or not parsed.netloc:
            raise ValueError('Invalid email verification URL')
        link = '<a href="' + escape(verification_url, quote=True) + '" style="display:inline-block;background:#405a35;color:#fff;padding:14px 22px;border-radius:10px;text-decoration:none;font-weight:700">' + escape(verification_label) + '</a>'
        content = content.replace(escape(verification_url), link, 1)
    return '<!doctype html><html><body style="font-family:Georgia,serif;color:#25301f;background:#f7f9f3;padding:24px"><div style="max-width:720px;margin:auto;border:1px solid #ccd5c1;border-radius:16px;padding:24px;background:#fff"><h2>Plainsight</h2><div style="white-space:pre-wrap;overflow-wrap:anywhere">' + content + '</div></div></body></html>'


def send_email(recipient, subject, body, attachment_name=None, *, verification_code=None, verification_url=None, verification_label='Verify email', html=None):
    key, sender, name = email_config()
    payload = {'sender': {'email': sender, 'name': name}, 'to': [{'email': recipient}],
               'subject': subject[:200], 'textContent': body,
               'htmlContent': html or email_html(body, verification_code, verification_url, verification_label)}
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
        logger.warning('Email provider rejected request (HTTP %s; reason=%s).', response.status_code, rejection_reason(response))
        if response.status_code in (401, 403):
            raise HTTPException(502, 'Email service authentication or access was rejected. The administrator should check the Brevo API key, permissions and authorized IP settings.')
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
                f'Welcome, {user.first_name or user.name}!\n\nYour Plainsight account is ready.\n\nAnalyse a document, ask questions about its terms, or create an agreement draft.\n\nYou can email yourself reports and drafts using the Send to email buttons.\n\nYour email address was verified during signup.\n\nThe Plainsight team')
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
        for key, label in [('text','Original excerpt'),('explanation','Potential concern'),('source','Review source'),('verification','Context check'),('suggestion','Suggestion')]:
            if flag.get(key): parts.append(f'{label}: {flag[key]}')
        for quote in flag.get('context_quotes', []):
            parts.append('Related context: ' + quote.get('text', ''))
    metadata = a.review_record.details if getattr(a, 'review_record', None) else {}
    warnings = metadata.get('extraction', {}).get('warnings', []) + metadata.get('limitations', [])
    if warnings: parts += ['REVIEW LIMITATIONS', *warnings]
    if metadata.get('questions'):
        parts.append('QUESTIONS TO CLARIFY — NOT INCLUDED IN THE SCORE')
        for question in metadata['questions']:
            parts += [question['title'], question['text'], question.get('verification','')]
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
    if document.quality:
        parts.append('REVIEW CHECKS — NOT PART OF THE AGREED TERMS')
        if document.quality.ai_review == 'stale': parts.append('The wording changed after its last review. Recheck the current draft.')
        for issue in document.quality.issues:
            parts += [issue.level.upper() + ': ' + issue.title, issue.detail]
    parts.append('This is a draft for review, not a signed or legally approved agreement.')
    return '\n\n'.join(parts)
