import asyncio
import json
import time

import jwt
from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from starlette.concurrency import run_in_threadpool

from backend.core.security import JWT_ALGORITHM, SECRET_KEY
from backend.core.hosting import allowed_origins
from backend.database.connection import SessionLocal
from backend.presentation.auth_dependencies import get_current_user


ALLOWED_ROLES = {"admin", "doctor", "staff"}
ALLOWED_ORIGINS = set(allowed_origins())


def authenticate(token: str) -> float:
    """Validasi JWT dan status akun tanpa menahan sesi DB selama WebSocket aktif."""
    claims = jwt.decode(
        token, SECRET_KEY, algorithms=[JWT_ALGORITHM],
        options={"require": ["sub", "exp"]},
    )
    with SessionLocal() as db:
        user = get_current_user(token=token, db=db)
        if str(user.role or "").strip().lower() not in ALLOWED_ROLES:
            raise HTTPException(status_code=403, detail="Akses ditolak")
    return float(claims["exp"])


class QueueConnectionManager:
    def __init__(self):
        self.connections: dict[WebSocket, float] = {}
        self.lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket, expires_at: float):
        async with self.lock:
            await asyncio.wait_for(
                websocket.send_json({"event": "connected"}), timeout=5
            )
            self.connections[websocket] = expires_at

    async def disconnect(self, websocket: WebSocket):
        async with self.lock:
            self.connections.pop(websocket, None)

    async def _send(self, websocket: WebSocket, event: dict):
        try:
            await asyncio.wait_for(websocket.send_json(event), timeout=3)
            return True
        except Exception:
            return False

    async def broadcast(self, event: dict):
        async with self.lock:
            active = [
                ws for ws, expiry in self.connections.items()
                if expiry > time.time()
            ]
            results = await asyncio.gather(
                *(self._send(ws, event) for ws in active)
            )
            for ws, sent in zip(active, results):
                if not sent:
                    self.connections.pop(ws, None)
                    try:
                        await asyncio.wait_for(ws.close(code=1011), timeout=1)
                    except Exception:
                        pass


queue_manager = QueueConnectionManager()
router = APIRouter(tags=["Queue WebSocket"])


@router.websocket("/ws/queues")
async def queue_updates(websocket: WebSocket):
    # Token dikirim dalam pesan pertama, bukan query URL/log server.
    origin = websocket.headers.get("origin")
    if origin is not None and origin not in ALLOWED_ORIGINS:
        await websocket.close(code=1008, reason="Origin tidak diizinkan")
        return

    await websocket.accept()
    try:
        message = json.loads(
            await asyncio.wait_for(websocket.receive_text(), timeout=10)
        )
        if not isinstance(message, dict) or message.get("type") != "auth":
            await websocket.close(code=1008, reason="Autentikasi diperlukan")
            return
        token = message.get("token")
        if not isinstance(token, str) or not token:
            await websocket.close(code=1008, reason="Token diperlukan")
            return

        expiry = await run_in_threadpool(authenticate, token)
        if expiry <= time.time():
            await websocket.close(code=1008, reason="Sesi kedaluwarsa")
            return

        await queue_manager.connect(websocket, expiry)

        while True:
            remaining = expiry - time.time()
            if remaining <= 0:
                await websocket.close(code=1008, reason="Sesi kedaluwarsa")
                return
            try:
                await asyncio.wait_for(websocket.receive_text(), timeout=remaining)
            except asyncio.TimeoutError:
                await websocket.close(code=1008, reason="Sesi kedaluwarsa")
                return
    except WebSocketDisconnect:
        pass
    except (jwt.InvalidTokenError, HTTPException, ValueError, TypeError, asyncio.TimeoutError):
        await websocket.close(code=1008, reason="Autentikasi tidak valid")
    finally:
        await queue_manager.disconnect(websocket)
