import asyncio

import httpx
import pytest
from fastapi import HTTPException

from services import contract_chat

DOCUMENT = 'The tenant pays rent of RM 1,500 on the first day of each month. ' * 5


def _fake_gemini(monkeypatch, statuses, waits):
    class FakeClient:
        def __init__(self, **kwargs): pass
        async def __aenter__(self): return self
        async def __aexit__(self, *args): pass
        async def post(self, *args, **kwargs):
            if statuses.pop(0) == 503:
                return httpx.Response(503, json={'error': {'message': 'This model is currently experiencing high demand.'}})
            return httpx.Response(200, json={'choices': [{'finish_reason': 'stop', 'message': {'content': '{}'}}]})

    async def no_wait(seconds): waits.append(seconds)
    monkeypatch.setenv('GEMINI_API_KEY', 'key')
    monkeypatch.setenv('GEMINI_MODEL', 'gemini-test')
    monkeypatch.setattr(httpx, 'AsyncClient', FakeClient)
    monkeypatch.setattr(contract_chat.asyncio, 'sleep', no_wait)
    monkeypatch.setattr(contract_chat, 'validated_reply', lambda content, document: {'answer': 'ok'})


def test_busy_gemini_is_retried(monkeypatch):
    statuses, waits = [503, 503, 200], []
    _fake_gemini(monkeypatch, statuses, waits)
    request = contract_chat.ChatRequest(question='When is rent due?')
    assert asyncio.run(contract_chat.answer_document(DOCUMENT, 'lease.txt', request)) == {'answer': 'ok'}
    assert statuses == [] and waits == [1, 3]


def test_gemini_that_stays_busy_logs_its_reason(monkeypatch, caplog):
    statuses, waits = [503, 503, 503], []
    _fake_gemini(monkeypatch, statuses, waits)
    request = contract_chat.ChatRequest(question='When is rent due?')
    with pytest.raises(HTTPException):
        asyncio.run(contract_chat.answer_document(DOCUMENT, 'lease.txt', request))
    assert statuses == [] and 'HTTP 503 (This model is currently experiencing high demand.)' in caplog.text
