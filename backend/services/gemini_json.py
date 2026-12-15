"""Bounded Gemini JSON transport with private, actionable diagnostics."""
import asyncio
import json
import logging
import os
import re
import httpx
from pydantic import BaseModel, ValidationError

ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'
logger = logging.getLogger(__name__)
# Stages whose structured (json_schema) request Gemini rejected while JSON-object mode worked.
# A warm server skips the doomed structured call for them, saving a round trip per review.
_schema_rejected = set()
# Models that rejected reasoning_effort. Gemini 3 thinks at a high level unless asked otherwise,
# which makes each review pass several times slower; medium keeps them quicker while staying careful.
_effort_rejected = set()
# Used when the main model stays busy; GEMINI_FALLBACK_MODEL picks another one.
DEFAULT_BACKUPS = ('gemini-3.6-flash', 'gemini-3.5-flash-lite')


def backup_model(main):
    chosen = os.getenv('GEMINI_FALLBACK_MODEL', '').strip()
    if chosen:
        return chosen if chosen != main else None
    return next(name for name in DEFAULT_BACKUPS if name != main)

class GeminiReviewError(ValueError):
    """Messages contain fixed diagnostic text only, never provider/document content."""
    def __init__(self, code, stage, message):
        self.code, self.stage = code, stage
        super().__init__(f'{stage}: {message} [{code}]')


def _http_error(status, stage):
    mapping = {
        400: ('bad_request', 'Gemini rejected the request; check configured model and supported parameters'),
        401: ('authentication', 'Gemini rejected the API key'),
        403: ('access_denied', 'Gemini denied access; check project permissions and regional access'),
        404: ('model_unavailable', 'Configured Gemini model was not found or is unavailable to this project'),
        413: ('input_limit', 'Gemini rejected the input size; split this document'),
        429: ('quota', 'Gemini quota or rate limit reached; check the project limits and retry later'),
    }
    code, message = mapping.get(status, ('provider_unavailable', 'Gemini returned a service error; retry later'))
    return GeminiReviewError(code, stage, f'{message} (HTTP {status})')


def _error_reason(response):
    """Gemini's own short reason for a rejected request, for the server log only."""
    try:
        body = response.json()
        body = body[0] if isinstance(body, list) and body else body
        return str(body['error']['message'])[:300]
    except (ValueError, KeyError, TypeError, IndexError):
        return 'no reason given'


async def request_json(system, payload, schema: type[BaseModel], key, timeout=45, *, retry_unavailable=True, temperature=None, reasoning=True):
    # Use the same effective model as /ai/status, including its existing default.
    from services.ai_availability import current_config
    model = current_config()[1]
    stage = schema.__name__
    if not model:
        raise GeminiReviewError('configuration', stage, 'Set GEMINI_MODEL to an available Gemini model')
    output_schema = schema.model_json_schema()
    def strict_objects(value):
        if isinstance(value, dict):
            value.pop('default', None)
            if value.get('type') == 'object' and 'properties' in value:
                value['required'] = list(value['properties'])
                value['additionalProperties'] = False
            for child in value.values(): strict_objects(child)
        elif isinstance(value, list):
            for child in value: strict_objects(child)
    strict_objects(output_schema)
    response_format = {'type': 'json_schema', 'json_schema': {'name': stage, 'strict': True, 'schema': output_schema}}
    if os.getenv('GEMINI_JSON_SCHEMA', 'true').lower() == 'false' or stage in _schema_rejected:
        response_format = {'type': 'json_object'}
    request = {'model': model, 'messages': [
        {'role': 'system', 'content': system + '\nReturn a single JSON object, without code fences or commentary.\nOUTPUT SCHEMA:\n' + json.dumps(schema.model_json_schema())},
        {'role': 'user', 'content': json.dumps(payload, ensure_ascii=False)},
    ], 'response_format': response_format, 'max_tokens': 8192}
    if temperature is not None:
        request['temperature'] = temperature
    effort = os.getenv('GEMINI_REASONING_EFFORT', 'medium').strip().lower()
    if reasoning and effort and model not in _effort_rejected:
        request['reasoning_effort'] = effort
    dropped_effort = False
    busy_waits = [1, 3]
    backup = backup_model(model)
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            headers = {'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'}
            while True:
                response = await client.post(ENDPOINT, headers=headers, json=request)
                if response.status_code == 503 and retry_unavailable and busy_waits:
                    # Gemini is briefly overloaded; wait a little longer each time.
                    await asyncio.sleep(busy_waits.pop(0))
                    continue
                if response.status_code == 503 and retry_unavailable and backup:
                    logger.warning('%s: %s stayed busy (%s); trying %s', stage, request['model'], _error_reason(response), backup)
                    request = {**request, 'model': backup}
                    backup = None
                    continue
                if response.status_code == 400 and 'reasoning_effort' in request:
                    logger.warning('%s: request with reasoning_effort returned HTTP 400 (%s); retrying once without it',
                                   stage, _error_reason(response))
                    request = {k: v for k, v in request.items() if k != 'reasoning_effort'}
                    dropped_effort = True
                    continue
                if response.status_code == 400 and request['response_format']['type'] == 'json_schema':
                    # Keep local schema validation when Gemini rejects structured mode.
                    logger.warning('%s: structured request returned HTTP 400 (%s); retrying once in JSON-object mode with local validation',
                                   stage, _error_reason(response))
                    request = {**request, 'response_format': {'type': 'json_object'}}
                    continue
                break
            if response.is_success and request['response_format']['type'] == 'json_object' and response_format['type'] == 'json_schema':
                _schema_rejected.add(stage)
            elif response.is_success and dropped_effort:
                # Only the effort setting changed, so it alone caused the rejection.
                _effort_rejected.add(request['model'])
    except httpx.TimeoutException:
        raise GeminiReviewError('timeout', stage, 'Gemini review timed out') from None
    except httpx.RequestError:
        raise GeminiReviewError('connection', stage, 'Could not reach Gemini') from None
    if not response.is_success:
        if response.status_code == 400:
            raise GeminiReviewError('bad_request', stage, 'Gemini rejected the request even in ' + request['response_format']['type'] + ' mode (HTTP 400); check model/input limits and request support')
        logger.warning('%s: Gemini returned HTTP %s (%s)', stage, response.status_code, _error_reason(response))
        raise _http_error(response.status_code, stage)
    try:
        choice = response.json()['choices'][0]
        finish = choice.get('finish_reason')
        if finish == 'length':
            raise GeminiReviewError('output_limit', stage, 'Gemini reached its output-token limit before completing the review')
        if finish not in (None, 'stop'):
            raise GeminiReviewError('blocked_output', stage, 'Gemini stopped without a complete JSON response')
        content = choice['message']['content']
        if not isinstance(content, str) or not content.strip():
            raise GeminiReviewError('empty_output', stage, 'Gemini returned no JSON text')
    except GeminiReviewError:
        raise
    except (ValueError, KeyError, TypeError, IndexError, AttributeError):
        raise GeminiReviewError('response_shape', stage, 'Gemini returned an unexpected response envelope') from None
    content = content.strip()
    fence = re.fullmatch(r'```(?:json)?\s*(\{.*\})\s*```', content, flags=re.S | re.I)
    if fence:
        content = fence.group(1)
    try:
        return schema.model_validate_json(content)
    except ValidationError as error:
        # Log only Pydantic error-type codes, never field values or provider text.
        kinds = sorted({item['type'] for item in error.errors(include_input=False, include_context=False)})
        raise GeminiReviewError('schema_validation', stage, 'Gemini JSON failed validation (' + ', '.join(kinds) + ')') from None
