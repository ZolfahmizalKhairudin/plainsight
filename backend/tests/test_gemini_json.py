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
    monkeypatch.delenv('GEMINI_JSON_SCHEMA', raising=False)

    first = asyncio.run(gemini_json.request_json('system', {}, Probe, 'test-key'))
    second = asyncio.run(gemini_json.request_json('system', {}, Probe, 'test-key'))

    assert first.note == second.note == 'ok'
    # The first review pays for the rejected structured call once; the next one skips it.
    assert modes == ['json_schema', 'json_object', 'json_object']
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


REAL = httpx.AsyncClient
