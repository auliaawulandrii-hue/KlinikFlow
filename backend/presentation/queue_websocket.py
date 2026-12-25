
import asyncio
from typing import Set

from fastapi import APIRouter, WebSocket, WebSocketDisconnect


class QueueConnectionManager:
    def __init__(self):
        self.connections: Set[WebSocket] = set()
        self.lock = asyncio.Lock()

    async def connect(self, websocket: WebSocket):
        await websocket.accept()

        async with self.lock:
            self.connections.add(websocket)

    async def disconnect(self, websocket: WebSocket):
        async with self.lock:
            self.connections.discard(websocket)

    async def broadcast(self, event: dict):
        async with self.lock:
            connections = list(self.connections)

        for connection in connections:
            try:
                await connection.send_json(event)
            except Exception:
                await self.disconnect(connection)


queue_manager = QueueConnectionManager()

router = APIRouter(tags=["Queue WebSocket"])


@router.websocket("/ws/queues")
async def queue_updates(websocket: WebSocket):
    await queue_manager.connect(websocket)

    try:
        while True:
            await websocket.receive_text()

    except WebSocketDisconnect:
        await queue_manager.disconnect(websocket)

    except Exception:
        await queue_manager.disconnect(websocket)