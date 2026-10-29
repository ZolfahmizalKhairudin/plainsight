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
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient
from database import Base, engine
from main import app


@pytest.fixture
def client():
    Base.metadata.drop_all(engine)
    with TestClient(app) as instance:
        yield instance
    Base.metadata.drop_all(engine)


@pytest.fixture
def registered(client):
    response = client.post('/api/auth/register', json={
        'name': 'Test User', 'email': 'user@example.com', 'password': 'Password123',
    })
    assert response.status_code == 201, response.text
    data = response.json()
    return data, {'Authorization': f"Bearer {data['token']}"}
