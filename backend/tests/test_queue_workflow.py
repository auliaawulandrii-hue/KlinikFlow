from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from backend.business_logic.queue_service import QueueService
from backend.business_logic.visit_service import VisitService
from backend.core.security import create_access_token
from backend.data_access.user_repository import UserRepository
from backend.main import app
from backend.presentation.queue_routes import get_queue_service
from backend.presentation.visit_routes import get_visit_service


def make_services(status, examined=False):
    row = SimpleNamespace(
        id=10, registration_id=1, queue_number=3, status=status,
        called_at=datetime.now(timezone.utc) if status != "waiting" else None,
    )
    queue_repo = MagicMock()
    queue_repo.get_by_id.return_value = row
    queue_repo.get_by_registration.return_value = row

    def change_status(queue_id, new_status, called_at):
        row.status = new_status
        row.called_at = called_at
        return row

    queue_repo.update_status.side_effect = change_status
    registration_repo = MagicMock()
    registration_repo.get_by_id.return_value = SimpleNamespace(id=1, schedule_id=7)
    visit_repo = MagicMock()
    visit_repo.get_by_registration.return_value = SimpleNamespace(id=20) if examined else None

    def save_visit(data):
        result = SimpleNamespace(id=20, **data, visit_time=datetime.now(timezone.utc))
        visit_repo.get_by_registration.return_value = result
        return result

    visit_repo.create.side_effect = save_visit
    return (
        QueueService(queue_repo, registration_repo, visit_repo),
        VisitService(visit_repo, registration_repo, queue_repo),
        row,
        queue_repo,
    )


@pytest.mark.parametrize("status,examined,target,expected_code", [
    ("called", False, "completed", 409),
    ("completed", True, "called", 409),
    ("waiting", False, "completed", 400),
    ("called", True, "waiting", 409),
    ("completed", False, "waiting", 400),
])
def test_reject_invalid_transition(status, examined, target, expected_code):
    queue_service, _, row, repo = make_services(status, examined)
    with pytest.raises(HTTPException) as error:
        queue_service.update_queue_status(10, target)
    assert error.value.status_code == expected_code
    assert row.status == status
    repo.update_status.assert_not_called()


@pytest.mark.parametrize("status,examined,target", [
    ("waiting", False, "called"),
    ("called", False, "waiting"),
    ("called", True, "completed"),
    ("completed", False, "called"),
])
def test_allow_valid_transition(status, examined, target):
    queue_service, _, row, repo = make_services(status, examined)
    result = queue_service.update_queue_status(10, target)
    assert result.status == row.status == target
    repo.get_by_id.assert_called_with(10, for_update=True)
    if target == "waiting":
        assert row.called_at is None
    else:
        assert row.called_at is not None


def test_recover_legacy_queue_through_api_and_websocket(monkeypatch):
    # All clinical data in this test is simulated; no database records are changed.
    queue_service, visit_service, row, repo = make_services("completed", False)
    monkeypatch.setattr(
        UserRepository, "get_by_id",
        lambda self, user_id: SimpleNamespace(
            id=user_id, role={1: "staff", 2: "doctor"}[user_id], is_active=True
        ) if user_id in (1, 2) else None,
    )
    app.dependency_overrides[get_queue_service] = lambda: queue_service
    app.dependency_overrides[get_visit_service] = lambda: visit_service

    staff_token = create_access_token("1")
    doctor_token = create_access_token("2")
    staff_headers = {"Authorization": f"Bearer {staff_token}"}
    doctor_headers = {"Authorization": f"Bearer {doctor_token}"}
    try:
        with TestClient(app) as client:
            with client.websocket_connect("/ws/queues") as doctor:
                doctor.send_json({"type": "auth", "token": doctor_token})
                assert doctor.receive_json() == {"event": "connected"}

                response = client.patch("/api/queues/10/status", json={"status": "called"}, headers=staff_headers)
                assert response.status_code == 200
                assert doctor.receive_json() == {"event": "queue_status_updated", "queue_id": 10, "status": "called"}

                response = client.patch("/api/queues/10/status", json={"status": "completed"}, headers=staff_headers)
                assert response.status_code == 409
                assert row.status == "called"

                response = client.post("/api/visits", json={
                    "registration_id": 1, "diagnosis": "Simulasi", "treatment": "Simulasi"
                }, headers=doctor_headers)
                assert response.status_code == 201
                assert doctor.receive_json() == {"event": "visit_created", "visit_id": 20}
                repo.get_by_registration.assert_called_with(1, for_update=True)

                response = client.patch("/api/queues/10/status", json={"status": "completed"}, headers=staff_headers)
                assert response.status_code == 200
                assert doctor.receive_json() == {"event": "queue_status_updated", "queue_id": 10, "status": "completed"}

                response = client.patch("/api/queues/10/status", json={"status": "called"}, headers=staff_headers)
                assert response.status_code == 409
                assert row.status == "completed"
    finally:
        app.dependency_overrides.pop(get_queue_service, None)
        app.dependency_overrides.pop(get_visit_service, None)
