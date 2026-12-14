import asyncio
import json
import httpx
from pydantic import BaseModel
from services import gemini_json


class Probe(BaseModel):
    note: str


def test_schema_rejection_is_remembered_per_stage(monkeypatch, caplog):
    modes = []

    def reply(request):
        mode = json.loads(request.content)['response_format']['type']
        modes.append(mode)
        if mode == 'json_schema':
            return httpx.Response(400, json=[{'error': {'code': 400, 'message': 'Unsupported schema keyword'}}])
        return httpx.Response(200, json={'choices': [{'finish_reason': 'stop', 'message': {'content': '{"note": "ok"}'}}]})

    real_client = httpx.AsyncClient
    monkeypatch.setattr(gemini_json.httpx, 'AsyncClient', lambda **kw: real_client(transport=httpx.MockTransport(reply), **kw))
    monkeypatch.setattr(gemini_json, '_schema_rejected', set())
    monkeypatch.setattr(gemini_json, '_effort_rejected', set())
    monkeypatch.delenv('GEMINI_JSON_SCHEMA', raising=False)
    monkeypatch.delenv('GEMINI_REASONING_EFFORT', raising=False)

    first = asyncio.run(gemini_json.request_json('system', {}, Probe, 'test-key'))
    second = asyncio.run(gemini_json.request_json('system', {}, Probe, 'test-key'))

    assert first.note == second.note == 'ok'
    # The first review retries without reasoning_effort, then without the schema; the next one skips the schema.
    assert modes == ['json_schema', 'json_schema', 'json_object', 'json_object']
    assert 'Unsupported schema keyword' in caplog.text


def test_a_failed_fallback_is_not_remembered(monkeypatch):
    monkeypatch.setattr(gemini_json.httpx, 'AsyncClient',
                        lambda **kw: REAL(transport=httpx.MockTransport(lambda r: httpx.Response(400, json={})), **kw))
    monkeypatch.setattr(gemini_json, '_schema_rejected', set())
    monkeypatch.delenv('GEMINI_JSON_SCHEMA', raising=False)
    try:
        asyncio.run(gemini_json.request_json('system', {}, Probe, 'test-key'))
    except gemini_json.GeminiReviewError as error:
        assert error.code == 'bad_request'
    else:
        raise AssertionError('expected a bad_request error')
    assert gemini_json._schema_rejected == set()
    assert gemini_json._effort_rejected == set()


REAL = httpx.AsyncClient


def _ok(note='ok'):
    return httpx.Response(200, json={'choices': [{'finish_reason': 'stop', 'message': {'content': json.dumps({'note': note})}}]})


def _isolate(monkeypatch, reply):
    monkeypatch.setattr(gemini_json.httpx, 'AsyncClient', lambda **kw: REAL(transport=httpx.MockTransport(reply), **kw))
    monkeypatch.setattr(gemini_json, '_schema_rejected', set())
    monkeypatch.setattr(gemini_json, '_effort_rejected', set())
    monkeypatch.delenv('GEMINI_JSON_SCHEMA', raising=False)
    monkeypatch.delenv('GEMINI_REASONING_EFFORT', raising=False)


def test_reviews_ask_for_low_reasoning_effort_by_default(monkeypatch):
    sent = []
    _isolate(monkeypatch, lambda r: (sent.append(json.loads(r.content)), _ok())[1])
    asyncio.run(gemini_json.request_json('system', {}, Probe, 'test-key'))
    # Low thinking keeps each review pass quick; the default thinking level is far slower.
    assert sent[0]['reasoning_effort'] == 'low'


def test_reasoning_effort_can_be_configured_or_left_out(monkeypatch):
    sent = []
    _isolate(monkeypatch, lambda r: (sent.append(json.loads(r.content)), _ok())[1])
    monkeypatch.setenv('GEMINI_REASONING_EFFORT', 'medium')
    asyncio.run(gemini_json.request_json('system', {}, Probe, 'test-key'))
    monkeypatch.setenv('GEMINI_REASONING_EFFORT', '')
    asyncio.run(gemini_json.request_json('system', {}, Probe, 'test-key'))
    assert sent[0]['reasoning_effort'] == 'medium'
    assert 'reasoning_effort' not in sent[1]


def test_a_model_that_rejects_reasoning_effort_is_retried_without_it_and_remembered(monkeypatch):
    sent = []

    def reply(request):
        body = json.loads(request.content)
        sent.append(body)
        if 'reasoning_effort' in body:
            return httpx.Response(400, json=[{'error': {'code': 400, 'message': 'reasoning_effort is not supported'}}])
        return _ok()

    _isolate(monkeypatch, reply)
    asyncio.run(gemini_json.request_json('system', {}, Probe, 'test-key'))
    asyncio.run(gemini_json.request_json('system', {}, Probe, 'test-key'))
    assert ['reasoning_effort' in body for body in sent] == [True, False, False]
    # Structured output was never the problem, so it stays on.
    assert all(body['response_format']['type'] == 'json_schema' for body in sent)
