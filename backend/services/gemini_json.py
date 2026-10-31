"""Shared bounded Gemini transport; never logs credentials, prompts or private text."""
import json
import os
import httpx
from pydantic import BaseModel

ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'


async def request_json(system, payload, schema: type[BaseModel], key, timeout=45):
    model = os.getenv('GEMINI_MODEL', '').strip()
    if not model:
        raise ValueError('Set GEMINI_MODEL to a model available to your Google AI Studio project')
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
    response_format = {'type': 'json_schema', 'json_schema': {
        'name': schema.__name__, 'strict': True, 'schema': output_schema}}
    # Compatibility escape hatch for a configured model without JSON-schema output.
    # Local schema/evidence validation always remains enabled.
    if os.getenv('GEMINI_JSON_SCHEMA', 'true').lower() == 'false':
        response_format = {'type': 'json_object'}
    async with httpx.AsyncClient(timeout=timeout) as client:
        response = await client.post(ENDPOINT, headers={'Authorization': f'Bearer {key}', 'Content-Type': 'application/json'},
            json={'model': model, 'messages': [
                {'role': 'system', 'content': system + '\nOUTPUT SCHEMA:\n' + json.dumps(schema.model_json_schema())},
                {'role': 'user', 'content': json.dumps(payload, ensure_ascii=False)},
            ], 'response_format': response_format, 'max_tokens': 8192})
    if response.status_code == 429:
        raise ValueError('Gemini quota reached; retry later')
    if not response.is_success:
        raise ValueError(f'Gemini HTTP {response.status_code}; check model access, key and service availability')
    try:
        choice = response.json()['choices'][0]
        if choice.get('finish_reason') not in (None, 'stop'):
            raise ValueError('Incomplete or blocked output')
        content = choice['message']['content']
        return schema.model_validate_json(content)
    except (ValueError, KeyError, TypeError, IndexError):
        raise ValueError('Gemini returned incomplete output or JSON outside the required schema') from None
