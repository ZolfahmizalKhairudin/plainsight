"""AI status matches analysis v2: real outcomes take priority over probe cache."""
import asyncio
import time
from datetime import datetime, timezone
import httpx
from fastapi import APIRouter, Depends, Response
from auth import get_current_user
from services.ai_availability import current_config, recent_observation

router = APIRouter()
_lock = asyncio.Lock()
_cache = None
_until = 0
_config = None


async def probe(config):
    key, model = config
    status = 'unknown'
    try:
        async with httpx.AsyncClient(timeout=20) as client:
            result = await client.post(
                'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
                headers={'Authorization': f'Bearer {key}'},
                json={'model': model, 'messages': [{'role': 'user', 'content': 'Reply only OK.'}], 'max_tokens': 32},
            )
        if result.is_success:
            choices = result.json().get('choices')
            if isinstance(choices, list) and choices:
                status = 'online'
        elif result.status_code in (401, 403, 404, 429, 500, 502, 503, 504):
            status = 'unavailable'
        # Invalid probe parameters, slow responses or transport errors alone
        # do not prove that a full document analysis will fail.
    except (httpx.RequestError, ValueError, TypeError, AttributeError):
        pass
    return {'ai_status': status, 'source': 'probe', 'checked_at': datetime.now(timezone.utc).isoformat()}


@router.get('/ai/status')
async def ai_status(response: Response, user=Depends(get_current_user)):
    global _cache, _until, _config
    response.headers['Cache-Control'] = 'no-store'
    config = current_config()
    if not config[0]:
        return {'ai_status': 'unconfigured', 'source': 'configuration'}
    if not config[1]:
        return {'ai_status': 'unavailable', 'source': 'configuration'}
    observation = recent_observation(config)
    if observation:
        return observation
    async with _lock:
        observation = recent_observation(config)
        if observation:
            return observation
        if _config == config and _cache is not None and time.monotonic() < _until:
            return _cache
        checked = await probe(config)
        _config, _cache = config, checked
        _until = time.monotonic() + (60 if checked['ai_status'] == 'online' else 15)
        # A real analysis may finish while the independent probe is running.
        return recent_observation(config) or checked
