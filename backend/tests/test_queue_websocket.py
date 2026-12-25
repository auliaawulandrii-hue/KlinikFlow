from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock

import jwt
import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from backend.core.security import JWT_ALGORITHM, SECRET_KEY, create_access_token
from backend.data_access.user_repository import UserRepository
from backend.main import app
from backend.presentation.queue_routes import get_queue_service
from backend.presentation.visit_routes import get_visit_service


@pytest.fixture
def client(monkeypatch):
    # Uji autentikasi JWT asli, tetapi hindari perubahan data klinik.
    monkeypatch.setattr(
        UserRepository, "get_by_id",
        lambda self, user_id: SimpleNamespace(
            id=user_id, role={1: "staff", 2: "doctor"}[user_id], is_active=True
        ) if user_id in (1, 2) else None,
    )
    service = MagicMock()
    service.create_queue.return_value = SimpleNamespace(
        id=10, registration_id=1, queue_number=1, status="waiting", called_at=None
    )
    service.update_queue_status.return_value = SimpleNamespace(
        id=10, registration_id=1, queue_number=1, status="called", called_at=None
    )
    visit_service = MagicMock()
    visit_service.create_visit.return_value = SimpleNamespace(
        id=20, registration_id=1, diagnosis="Simulasi", treatment="Simulasi",
        notes=None, visit_time=datetime.now(timezone.utc)
    )
    visit_service.update_visit.return_value = SimpleNamespace(
        id=20, registration_id=1, diagnosis="Simulasi diperbarui", treatment="Simulasi",
        notes=None, visit_time=datetime.now(timezone.utc)
    )
    app.dependency_overrides[get_queue_service] = lambda: service
    app.dependency_overrides[get_visit_service] = lambda: visit_service
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.pop(get_queue_service, None)
        app.dependency_overrides.pop(get_visit_service, None)


def authenticate(socket, token):
    socket.send_json({"type": "auth", "token": token})
    assert socket.receive_json() == {"event": "connected"}


def test_queue_events_reach_two_clients_and_reconnect(client):
    token = create_access_token("1")
    headers = {"Authorization": f"Bearer {token}"}
    with client.websocket_connect("/ws/queues") as first:
        authenticate(first, token)
        with client.websocket_connect("/ws/queues") as second:
            authenticate(second, create_access_token("2"))
            response = client.post("/api/queues", json={"registration_id": 1}, headers=headers)
            assert response.status_code == 201
            for socket in (first, second):
                assert socket.receive_json() == {"event": "queue_created", "queue_id": 10}

            response = client.patch("/api/queues/10/status", json={"status": "called"}, headers=headers)
            assert response.status_code == 200
            for socket in (first, second):
                assert socket.receive_json() == {
                    "event": "queue_status_updated", "queue_id": 10, "status": "called"
                }
    with client.websocket_connect("/ws/queues") as reconnected:
        authenticate(reconnected, token)


def test_visit_events_reach_staff_and_doctor(client):
    staff_token = create_access_token("1")
    doctor_token = create_access_token("2")
    doctor_headers = {"Authorization": f"Bearer {doctor_token}"}
    staff_headers = {"Authorization": f"Bearer {staff_token}"}
    payload = {"registration_id": 1, "diagnosis": "Simulasi", "treatment": "Simulasi"}
    with client.websocket_connect("/ws/queues") as staff:
        authenticate(staff, staff_token)
        with client.websocket_connect("/ws/queues") as doctor:
            authenticate(doctor, doctor_token)
            denied = client.post("/api/visits", json=payload, headers=staff_headers)
            assert denied.status_code == 403

            response = client.post("/api/visits", json=payload, headers=doctor_headers)
            assert response.status_code == 201
            for socket in (staff, doctor):
                assert socket.receive_json() == {"event": "visit_created", "visit_id": 20}

            response = client.patch("/api/visits/20", json={"diagnosis": "Simulasi diperbarui"}, headers=doctor_headers)
            assert response.status_code == 200
            for socket in (staff, doctor):
                assert socket.receive_json() == {"event": "visit_updated", "visit_id": 20}


@pytest.mark.parametrize("token", ["invalid-token", "", None])
def test_reject_invalid_or_missing_token(client, token):
    with client.websocket_connect("/ws/queues") as socket:
        socket.send_json({"type": "auth", "token": token})
        with pytest.raises(WebSocketDisconnect) as error:
            socket.receive_json()
        assert error.value.code == 1008


def test_reject_expired_token(client):
    token = jwt.encode(
        {"sub": "1", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        SECRET_KEY, algorithm=JWT_ALGORITHM
    )
    with client.websocket_connect("/ws/queues") as socket:
        socket.send_json({"type": "auth", "token": token})
        with pytest.raises(WebSocketDisconnect) as error:
            socket.receive_json()
        assert error.value.code == 1008


def test_reject_unknown_account(client):
    with client.websocket_connect("/ws/queues") as socket:
        socket.send_json({"type": "auth", "token": create_access_token("999")})
        with pytest.raises(WebSocketDisconnect) as error:
            socket.receive_json()
        assert error.value.code == 1008
