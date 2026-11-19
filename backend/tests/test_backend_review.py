"""Sign-in guessing limits, batched list queries and the history index."""
from contextlib import contextmanager

from sqlalchemy import event, inspect

import models
from database import SessionLocal, engine
from helpers import register_user
from services import login_guard
from services.review_records import AnalysisReview


@contextmanager
def count_queries():
    queries = []
    listener = lambda *args: queries.append(args[2])
    event.listen(engine, 'before_cursor_execute', listener)
    try:
        yield queries
    finally:
        event.remove(engine, 'before_cursor_execute', listener)


def add_analyses(user_id, count, reviewed=True):
    with SessionLocal() as db:
        for number in range(count):
            row = models.Analysis(user_id=user_id, file_name=f'contract-{number}.pdf', summary='Summary',
                                  flags=[], categories={}, risk_level='low')
            db.add(row)
            db.flush()
            if reviewed:
                db.add(AnalysisReview(analysis_id=row.id, details={'scoring_version': 'test'}))
        db.commit()


def make_admin(user_id):
    with SessionLocal() as db:
        db.get(models.User, user_id).is_admin = True
        db.commit()


def test_repeated_failed_sign_ins_are_refused_for_a_while(client, registered):
    for _ in range(login_guard.LIMIT):
        wrong = client.post('/api/auth/login', json={'email': 'user@example.com', 'password': 'wrong'})
        assert wrong.status_code == 401
    # Even the right password waits once the limit is reached.
    blocked = client.post('/api/auth/login', json={'email': 'user@example.com', 'password': 'Password123'})
    assert blocked.status_code == 429
    assert 'Too many failed sign-in attempts' in blocked.json()['detail']
    # Other accounts are unaffected.
    register_user(client, 'second@example.com')
    assert client.post('/api/auth/login', json={'email': 'second@example.com', 'password': 'Password123'}).status_code == 200


def test_a_successful_sign_in_clears_earlier_failures(client, registered):
    for _ in range(login_guard.LIMIT - 1):
        client.post('/api/auth/login', json={'email': 'user@example.com', 'password': 'wrong'})
    assert client.post('/api/auth/login', json={'email': 'user@example.com', 'password': 'Password123'}).status_code == 200
    for _ in range(login_guard.LIMIT - 1):
        assert client.post('/api/auth/login', json={'email': 'user@example.com', 'password': 'wrong'}).status_code == 401


def test_unknown_accounts_get_the_same_answer(client, registered):
    unknown = client.post('/api/auth/login', json={'email': 'nobody@example.com', 'password': 'Password123'})
    wrong = client.post('/api/auth/login', json={'email': 'user@example.com', 'password': 'nope'})
    assert unknown.status_code == wrong.status_code == 401
    assert unknown.json() == wrong.json()


def test_history_list_does_not_query_once_per_analysis(client, registered):
    data, headers = registered
    add_analyses(data['user']['id'], 6)
    with count_queries() as queries:
        response = client.get('/api/analyses', headers=headers)
    assert response.status_code == 200
    rows = response.json()
    assert len(rows) == 6
    assert all(row['review'] == {'scoring_version': 'test'} for row in rows)
    assert all(row['user_name'] == 'Test User' for row in rows)
    # Session check, the list, and one batch for review records; not one per row.
    assert len(queries) <= 4, queries


def test_admin_lists_count_analyses_in_one_batch(client, registered):
    data, headers = registered
    make_admin(data['user']['id'])
    other = register_user(client, 'second@example.com', first='Second', last='Person').json()
    add_analyses(data['user']['id'], 3)
    add_analyses(other['user']['id'], 2, reviewed=False)

    with count_queries() as queries:
        paged = client.get('/api/admin/paged/users', headers=headers).json()
    counts = {item['email']: item['analyses_count'] for item in paged['items']}
    assert counts == {'user@example.com': 3, 'second@example.com': 2}
    assert len(queries) <= 5, queries

    full = {item['email']: item['analyses_count'] for item in client.get('/api/admin/users', headers=headers).json()}
    assert full == counts
    single = client.get(f"/api/admin/users/{other['user']['id']}", headers=headers).json()
    assert single['analyses_count'] == 2
    dashboard = client.get('/api/admin/dashboard', headers=headers).json()
    assert {u['email']: u['analyses_count'] for u in dashboard['recent_users']} == counts


def test_admin_analysis_list_fills_names_from_the_join(client, registered):
    data, headers = registered
    make_admin(data['user']['id'])
    other = register_user(client, 'second@example.com', first='Second', last='Person').json()
    add_analyses(data['user']['id'], 2)
    add_analyses(other['user']['id'], 2)
    with count_queries() as queries:
        page = client.get('/api/admin/paged/analyses', headers=headers).json()
    assert sorted(item['user_name'] for item in page['items']) == ['Second Person', 'Second Person', 'Test User', 'Test User']
    assert all(item['file_name'] == 'Private document' for item in page['items'])
    assert len(queries) <= 4, queries
    searched = client.get('/api/admin/paged/analyses?search=Second', headers=headers).json()
    assert [item['user_name'] for item in searched['items']] == ['Second Person', 'Second Person']


def test_history_index_exists(client):
    names = {index['name'] for index in inspect(engine).get_indexes('analyses')}
    assert 'ix_analyses_user_created' in names
