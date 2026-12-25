"""Isolated database/API integration: never create or delete live clinic records."""
from datetime import date, timedelta
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import sessionmaker
from backend.database.base import Base
from backend.database.connection import get_db
from backend.main import app
from backend.models import Registration
from backend.data_access.repository import PatientRepository
from backend.data_access.registration_repository import RegistrationRepository
from backend.business_logic.service import PatientService
from backend.business_logic.exceptions import InvalidPatientError, PatientNotFoundError
from backend.presentation.auth_dependencies import get_current_user

PAYLOAD = {"name": "Pasien Uji", "birth_date": "2000-01-01", "phone": "0812345678901", "address": "Alamat Uji"}


@pytest.fixture
def test_db(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'clinical-tests.sqlite3'}", connect_args={"check_same_thread": False})

    @event.listens_for(engine, "connect")
    def enable_fk(dbapi_connection, _):
        dbapi_connection.execute("PRAGMA foreign_keys=ON")

    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine)
    try:
        yield factory
    finally:
        engine.dispose()


@pytest.fixture
def client(test_db):
    def session_dependency():
        with test_db() as session:
            yield session

    app.dependency_overrides[get_db] = session_dependency
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=999, role="admin", is_active=True)
    try:
        with TestClient(app) as client:
            yield client
    finally:
        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_current_user, None)


def test_crud_api_with_persistence(client, test_db):
    created = client.post("/api/patients", json=PAYLOAD)
    assert created.status_code == 201
    identifier = created.json()["id"]
    with test_db() as session:
        assert PatientRepository(session).get_by_id(identifier).name == PAYLOAD["name"]
    assert client.get(f"/api/patients/{identifier}").status_code == 200
    assert any(row["id"] == identifier for row in client.get("/api/patients").json())
    updated = client.put(f"/api/patients/{identifier}", json={**PAYLOAD, "name": "Pasien Uji Diubah"})
    assert updated.status_code == 200 and updated.json()["name"] == "Pasien Uji Diubah"
    with test_db() as session:
        assert PatientRepository(session).get_by_id(identifier).name == "Pasien Uji Diubah"
    assert client.delete(f"/api/patients/{identifier}").status_code == 204
    assert client.get(f"/api/patients/{identifier}").status_code == 404


@pytest.mark.parametrize("change", [{"name": ""}, {"phone": 123}, {"phone": "123"}, {"birth_date": "invalid"}, {"birth_date": (date.today() + timedelta(days=1)).isoformat()}, {"name": "   "}])
def test_invalid_patient_api(client, change):
    assert client.post("/api/patients", json={**PAYLOAD, **change}).status_code == 422
    assert client.get("/api/patients").json() == []


def test_custom_exceptions(test_db):
    with test_db() as session:
        service = PatientService(PatientRepository(session))
        with pytest.raises(InvalidPatientError):
            service.create_patient({**PAYLOAD, "name": "  ", "birth_date": date(2000, 1, 1)})
        with pytest.raises(PatientNotFoundError):
            service.get_patient(999)
        with pytest.raises(InvalidPatientError):
            service.create_patient({**PAYLOAD, "birth_date": date.today() + timedelta(days=1)})


def test_foreign_key_violation_rollback(test_db):
    with test_db() as session:
        repository = RegistrationRepository(session)
        with pytest.raises(IntegrityError):
            repository.create({"patient_id": 999, "schedule_id": 999, "complaint": "Data uji"})
        assert repository.get_all() == []



def test_duplicate_account_and_password_is_hashed(client, test_db):
    from backend.models import User
    from backend.core.security import verify_password
    payload = {"full_name": "Akun Uji", "email": "test@example.com", "password": "Test-only-password"}
    response = client.post("/auth/register", json=payload)
    assert response.status_code == 201
    assert response.json()["role"] == "staff" and "hashed_password" not in response.json()
    assert client.post("/auth/register", json=payload).status_code == 409
    with test_db() as session:
        user = session.get(User, response.json()["id"])
        assert user.hashed_password != payload["password"]
        assert verify_password(payload["password"], user.hashed_password)


@pytest.mark.parametrize("phone", [
    "08123456789",        # 11 digits
    "08123456789012",     # 14 digits
    "0912345678901",      # wrong prefix
    "+6281234567890",     # international prefix
    "08123456789a1",      # letters
    "08 1234567890",      # spaces
    "0812345678901\n",   # trailing newline
    812345678901,
    "",
])
def test_strict_phone_validation_on_create_and_update(client, phone):
    valid = client.post("/api/patients", json=PAYLOAD)
    assert valid.status_code == 201
    identifier = valid.json()["id"]
    for response in (
        client.post("/api/patients", json={**PAYLOAD, "phone": phone}),
        client.put(f"/api/patients/{identifier}", json={**PAYLOAD, "phone": phone}),
    ):
        assert response.status_code == 422
        assert any(
            error["loc"][-1] == "phone" and "13 digit" in error["msg"] and "08" in error["msg"]
            for error in response.json()["detail"]
        )
    assert client.get(f"/api/patients/{identifier}").json()["phone"] == PAYLOAD["phone"]
    assert len(client.get("/api/patients").json()) == 1


@pytest.mark.parametrize("phone", ["081234567890", "0812345678901"])
def test_phone_accepts_both_12_and_13_digits(client, phone):
    created = client.post("/api/patients", json={**PAYLOAD, "phone": phone})
    assert created.status_code == 201
    identifier = created.json()["id"]
    assert created.json()["phone"] == phone
    updated = client.put(f"/api/patients/{identifier}", json={**PAYLOAD, "phone": phone})
    assert updated.status_code == 200
    assert updated.json()["phone"] == phone


def test_legacy_phone_readable_but_update_requires_valid_phone(client, test_db):
    with test_db() as session:
        # An older record can legitimately contain a previously accepted phone.
        existing = PatientRepository(session).create({
            **PAYLOAD, "birth_date": date(2000, 1, 1), "phone": "08123456789",
        })
        identifier = existing.id
    assert client.get("/api/patients").status_code == 200
    assert client.get(f"/api/patients/{identifier}").json()["phone"] == "08123456789"
    assert client.put(f"/api/patients/{identifier}", json={**PAYLOAD, "phone": "08123456789"}).status_code == 422
    corrected = client.put(f"/api/patients/{identifier}", json=PAYLOAD)
    assert corrected.status_code == 200
    assert corrected.json()["id"] == identifier
    assert corrected.json()["phone"] == PAYLOAD["phone"]


def test_direct_business_service_rejects_invalid_phone(test_db):
    with test_db() as session:
        service = PatientService(PatientRepository(session))
        with pytest.raises(InvalidPatientError, match="13 digit"):
            service.create_patient({**PAYLOAD, "birth_date": date(2000, 1, 1), "phone": "08123456789"})
        assert service.get_all_patients() == []


def test_deleting_patient_does_not_renumber_permanent_ids(client):
    created = [client.post("/api/patients", json=PAYLOAD) for _ in range(3)]
    assert all(response.status_code == 201 for response in created)
    ids = [response.json()["id"] for response in created]
    assert client.delete(f"/api/patients/{ids[1]}").status_code == 204
    assert [row["id"] for row in client.get("/api/patients").json()] == [ids[0], ids[2]]
