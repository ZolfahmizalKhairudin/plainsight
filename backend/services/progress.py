"""Request-scoped progress: actual stages, bounded time, cancellation and heartbeats."""
import asyncio
import json
from contextlib import suppress
from fastapi import HTTPException
from starlette.responses import StreamingResponse


def progress_response(work):
    async def stream():
        queue = asyncio.Queue(maxsize=320)
        async def emit(stage, message):
            await queue.put({'type': 'stage', 'stage': stage, 'message': message})
        async def run():
            try:
                async with asyncio.timeout(240):
                    result = await work(emit)
                await queue.put({'type': 'complete', **result})
            except HTTPException as error:
                await queue.put({'type': 'error', 'status': error.status_code, 'message': str(error.detail)})
            except TimeoutError:
                await queue.put({'type': 'error', 'status': 504, 'message': 'The request took too long. Retry or split the document.'})
            except asyncio.CancelledError:
                raise
            except Exception:
                # No private text/provider response is returned to the browser.
                await queue.put({'type': 'error', 'status': 500, 'message': 'The request could not complete. Please retry.'})
        task = asyncio.create_task(run())
        try:
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=10)
                except asyncio.TimeoutError:
                    event = {'type': 'heartbeat'}
                yield json.dumps(event, ensure_ascii=False) + '\n'
                if event['type'] in ('complete', 'error'):
                    break
        finally:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
    return StreamingResponse(stream(), media_type='application/x-ndjson', headers={
        'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no', 'X-Content-Type-Options': 'nosniff'})
