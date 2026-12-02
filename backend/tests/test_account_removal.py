"""Deleting an account removes everything tied to it, and nothing that belongs to anyone else."""
import time
from datetime import datetime, timedelta, timezone
import pytest
from config import UPLOAD_DIR
from database import SessionLocal
from helpers import register_user
from models import Analysis, DeletedEmail, User
from routers.analyses import AnalysisSubmission
from services import login_guard
from services.agreement_builder import AgreementDraft
from services.agreement_history import AgreementRecovery, AgreementVersion
from services.contract_chat import ChatDocument
from services.document_editor import EditedDocument
from services.email_delivery import EmailDelivery
from services.email_security import EmailChallenge, EmailRate, digest
from services.review_records import AnalysisReview
from test_app import CONTRACT

DRAFT = {'brief': {'agreement_type': 'Tenancy', 'purpose': 'Rent a home for a fixed term under mutually agreed conditions.'},
         'document': {'title': 'Private draft', 'sections': [{'heading': 'Payment', 'body': 'Rent is payable monthly.'}]}}


def headers_for(result):
    return {'Authorization': f"Bearer {result['token']}"}


def fill_account(client, email, username):
    """Create one of every kind of record an account can own, through the API where there is one."""
    result = register_user(client, email, username=username).json()
    user_id, headers = result['user']['id'], headers_for(result)
    response = client.post('/api/analyse', headers=headers, json={
        'text': CONTRACT, 'file_name': 'contract.txt', 'request_id': f'request-{username}'})
    assert response.status_code == 200, response.text
    assert client.post('/api/agreements', headers=headers, json=DRAFT).status_code == 201
    avatar = f'avatars/test-{username}.png'
    (UPLOAD_DIR / 'avatars').mkdir(parents=True, exist_ok=True)
    (UPLOAD_DIR / avatar).write_bytes(b'png')
    now = datetime.now(timezone.utc)
    with SessionLocal() as db:
        db.get(User, user_id).avatar = avatar
        db.add(AgreementRecovery(user_id=user_id, context='builder', state={'step': 1},
                                 expires_at=now + timedelta(days=7), updated_at=now))
        db.add(EditedDocument(user_id=user_id, title='Edited', original_text='Original text.', text='Edited text.'))
        db.add(EmailDelivery(user_id=user_id, kind='report'))
        db.add(EmailChallenge(id=f'change-{username}', purpose='email_change', email=f'new-{email}',
                              user_id=user_id, code_hash='x', data={'old_email': email}, expires_at=time.time() + 600))
        db.add(EmailChallenge(id=f'reset-{username}', purpose='reset', email=email, code_hash='x',
                              data={}, expires_at=time.time() + 600))
        db.commit()
        login_guard.failed(db, email)
        login_guard.failed(db, username)
        db.add(EmailRate(key=digest('mail:' + email), started=time.time(), count=1, last_sent=time.time()))
        db.commit()
    return user_id, headers, avatar


def records_for(user_id, email, username):
    with SessionLocal() as db:
        analysis_ids = [a for (a,) in db.query(Analysis.id).filter(Analysis.user_id == user_id)]
        draft_ids = [d for (d,) in db.query(AgreementDraft.id).filter(AgreementDraft.user_id == user_id)]
        rate_keys = [digest('login:' + email), digest('login:' + username), digest('mail:' + email)]
        return {
            'user': db.query(User).filter(User.id == user_id).count(),
            'analyses': len(analysis_ids),
            'chat documents': db.query(ChatDocument).filter(ChatDocument.analysis_id.in_(analysis_ids or [-1])).count(),
            'reviews': db.query(AnalysisReview).filter(AnalysisReview.analysis_id.in_(analysis_ids or [-1])).count(),
            'submissions': db.query(AnalysisSubmission).filter(AnalysisSubmission.user_id == user_id).count(),
            'drafts': len(draft_ids),
            'versions': db.query(AgreementVersion).filter(AgreementVersion.draft_id.in_(draft_ids or [-1])).count(),
            'recovery': db.query(AgreementRecovery).filter(AgreementRecovery.user_id == user_id).count(),
            'edited documents': db.query(EditedDocument).filter(EditedDocument.user_id == user_id).count(),
            'email deliveries': db.query(EmailDelivery).filter(EmailDelivery.user_id == user_id).count(),
            'email codes': db.query(EmailChallenge).filter(
                (EmailChallenge.user_id == user_id) | (EmailChallenge.email == email)).count(),
            'sign-in and email limits': db.query(EmailRate).filter(EmailRate.key.in_(rate_keys)).count(),
        }


@pytest.mark.parametrize('who', ['admin', 'self'])
def test_deleting_an_account_removes_everything_tied_to_it(client, who):
    target_id, target_headers, avatar = fill_account(client, 'gone@example.com', 'gone_user')
    keeper_id, _, keeper_avatar = fill_account(client, 'keeper@example.com', 'keeper_user')
    before = records_for(target_id, 'gone@example.com', 'gone_user')
    assert all(count > 0 for count in before.values()), [k for k, v in before.items() if not v]

    if who == 'admin':
        admin = register_user(client, 'boss@example.com', username='boss_user').json()
        with SessionLocal() as db:
            db.get(User, admin['user']['id']).is_admin = True
            db.commit()
        response = client.delete(f'/api/admin/users/{target_id}', headers=headers_for(admin))
    else:
        response = client.delete('/api/auth/me', headers=target_headers)
    assert response.status_code == 200, response.text

    after = records_for(target_id, 'gone@example.com', 'gone_user')
    assert all(count == 0 for count in after.values()), {k: v for k, v in after.items() if v}
    assert not (UPLOAD_DIR / avatar).exists()

    # The other account is untouched.
    kept = records_for(keeper_id, 'keeper@example.com', 'keeper_user')
    assert all(count > 0 for count in kept.values()), kept
    assert (UPLOAD_DIR / keeper_avatar).exists()

    # The old session no longer works.
    assert client.get('/api/auth/me', headers=target_headers).status_code == 401

    # The email is held for 60 days: no new account, not even a signup code. Only a hash is kept.
    held = register_user(client, 'gone@example.com', username='gone_user')
    assert held.status_code == 409 and 'deleted recently' in held.json()['detail'], held.text
    code = client.post('/api/auth/signup-code', json={'email': 'GONE@example.com'})
    assert code.status_code == 409, code.text
    with SessionLocal() as db:
        rows = db.query(DeletedEmail).all()
        assert len(rows) == 1 and 'gone' not in rows[0].email_hash
        # After 60 days the hold ends and the email can sign up again, without inherited limits.
        rows[0].deleted_at = datetime.now(timezone.utc) - timedelta(days=61)
        db.commit()
    assert register_user(client, 'gone@example.com', username='gone_user').status_code == 201
    with SessionLocal() as db:
        assert db.query(DeletedEmail).count() == 0
