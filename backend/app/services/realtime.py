"""Lightweight in-memory Server-Sent Events (SSE) broadcaster per user."""
from __future__ import annotations

import asyncio
import json
from collections import defaultdict
from typing import Any, AsyncGenerator, Dict, Set
import structlog

logger = structlog.get_logger(__name__)

_SUBSCRIBERS: Dict[str, Set[asyncio.Queue]] = defaultdict(set)
_MAIN_LOOP: asyncio.AbstractEventLoop | None = None


def register_loop() -> None:
    """Capture the running FastAPI event loop for sync-to-async publishing."""
    global _MAIN_LOOP
    try:
        _MAIN_LOOP = asyncio.get_running_loop()
    except RuntimeError:
        pass


def subscribe(user_id: str) -> asyncio.Queue:
    register_loop()
    queue: asyncio.Queue = asyncio.Queue(maxsize=50)
    _SUBSCRIBERS[str(user_id)].add(queue)
    return queue


def unsubscribe(user_id: str, queue: asyncio.Queue) -> None:
    key = str(user_id)
    if key in _SUBSCRIBERS:
        _SUBSCRIBERS[key].discard(queue)
        if not _SUBSCRIBERS[key]:
            del _SUBSCRIBERS[key]


def _enqueue(queue: asyncio.Queue, payload: Dict[str, Any]) -> None:
    try:
        if queue.full():
            queue.get_nowait()
        queue.put_nowait(payload)
    except Exception:
        pass


def publish_user_event(user_id: str, event_type: str, data: Dict[str, Any]) -> None:
    """Push an event to all active SSE connections for a user (safe from sync or async)."""
    queues = list(_SUBSCRIBERS.get(str(user_id), ()))
    if not queues:
        return
    payload = {"type": event_type, "data": data}
    try:
        loop = asyncio.get_running_loop()
        for q in queues:
            _enqueue(q, payload)
    except RuntimeError:
        if _MAIN_LOOP and _MAIN_LOOP.is_running():
            for q in queues:
                _MAIN_LOOP.call_soon_threadsafe(_enqueue, q, payload)


async def event_stream(user_id: str) -> AsyncGenerator[str, None]:
    """Yield SSE-formatted chunks with periodic keepalive comments."""
    queue = subscribe(user_id)
    try:
        yield f"event: connected\ndata: {json.dumps({'ok': True})}\n\n"
        while True:
            try:
                item = await asyncio.wait_for(queue.get(), timeout=25.0)
                yield f"event: {item['type']}\ndata: {json.dumps(item['data'], default=str)}\n\n"
            except asyncio.TimeoutError:
                yield ": keepalive\n\n"
    finally:
        unsubscribe(user_id, queue)
