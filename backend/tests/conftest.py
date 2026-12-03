import os
import sys
import tempfile
from pathlib import Path
import pytest

# Always isolated from the user's MySQL database, .env and uploads.
_test_storage = tempfile.TemporaryDirectory(prefix='plainsight-tests-')
os.environ['DATABASE_URL'] = 'sqlite:///' + str(Path(_test_storage.name) / 'tests.db')
os.environ['SECRET_KEY'] = 'automated-tests-only-not-a-deployment-secret-12345'
os.environ['UPLOAD_DIR'] = str(Path(_test_storage.name) / 'uploads')
os.environ['GROQ_API_KEY'] = ''
os.environ['GEMINI_API_KEY'] = ''
os.environ['GEMINI_MODEL'] = 'test-model'
os.environ['APP_ENV'] = 'development'
os.environ['STORAGE_BACKEND'] = 'local'
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient
from database import Base, engine
from main import app
from services import analysis


def pytest_sessionfinish():
    # Windows cannot remove the temporary SQLite file while its pool is open.
    engine.dispose()
    _test_storage.cleanup()


@pytest.fixture
def client(monkeypatch):
    async def review_document(system, payload, schema, key, **kwargs):
        if schema is analysis.CandidateReport:
            return schema(flags=[])
        return schema(decisions=[
            analysis.FindingDecision(index=item['index'], verdict='supported', risk=item['risk'],
                reason='Supported in this test fixture.', risk_reason='High because the term is one-sided.', context_quotes=[])
            for item in payload['candidates']
        ], limitations=[])

    monkeypatch.setattr(analysis, 'gemini_api_key', lambda: 'test-key')
    monkeypatch.setattr(analysis, 'request_json', review_document)
    Base.metadata.drop_all(engine)
    with TestClient(app) as instance:
        yield instance
    Base.metadata.drop_all(engine)


@pytest.fixture
def registered(client):
    from helpers import register_user
    response = register_user(client, 'user@example.com', first='Test', last='User')
    assert response.status_code == 201, response.text
    data = response.json()
    return data, {'Authorization': f"Bearer {data['token']}"}
