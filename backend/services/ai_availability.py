"""Process-local observations from real AI analyses; never stores document text."""
import functools
import os
import time
from datetime import datetime, timezone

# MODEL_EXPRESSION is copied from the installed ai_analyse model assignment.
def current_config():
    key = os.getenv('GEMINI_API_KEY', '').strip()
    if key in {'your_actual_gemini_key', 'paste_your_gemini_key_here', 'YOUR_GEMINI_API_KEY'}:
        key = ''
    model = os.getenv('GEMINI_MODEL', 'gemini-3.5-flash-lite').strip() or 'gemini-3.5-flash-lite'
    return key, model

_observation = None


def record(status, config):
    global _observation
    _observation = (config, time.monotonic(), {
        'ai_status': status,
        'source': 'analysis',
        'checked_at': datetime.now(timezone.utc).isoformat(),
    })


def recent_observation(config):
    if _observation is None or _observation[0] != config:
        return None
    lifetime = 300 if _observation[2]['ai_status'] == 'online' else 60
    if time.monotonic() - _observation[1] < lifetime:
        return dict(_observation[2])
    return None


def track_analysis(function):
    @functools.wraps(function)
    async def tracked(*args, **kwargs):
        config = current_config()
        try:
            result = await function(*args, **kwargs)
        except Exception:
            record('unavailable', config)
            raise
        if isinstance(result, dict) and result.get('ai_powered') is True:
            record('online', config)
        else:
            record('unknown', config)
        return result
    return tracked
