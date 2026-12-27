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

@pytest.fixture
def seeded_patient_detail(test_db):
    from datetime import datetime, time, timezone
    from backend.models import Doctor, Patient, Queue, Schedule, User, Visit

    with test_db() as session:
        first = Patient(name="QA Detail Alpha", birth_date=date(2000, 12, 27),
                        phone="081234567890", address="Alamat fiktif QA Alpha")
        other = Patient(name="QA Detail Beta", birth_date=date(2001, 1, 1),
                        phone="081234567891", address="Alamat fiktif QA Beta")
        empty = Patient(name="QA Detail Empty", birth_date=date(2002, 1, 1),
                        phone="08123456789", address="Alamat fiktif QA Empty")
        doctor_user = User(full_name="QA Doctor One", email="qa-one@example.invalid",
                           hashed_password="fake-test-hash", role="doctor")
        other_user = User(full_name="QA Doctor Two", email="qa-two@example.invalid",
                          hashed_password="fake-test-hash", role="doctor")
        session.add_all([first, other, empty, doctor_user, other_user])
        session.flush()
        doctor = Doctor(user_id=doctor_user.id, specialization="Umum", license_number="QA-LIC-1")
        doctor_two = Doctor(user_id=other_user.id, specialization="Umum", license_number="QA-LIC-2")
        session.add_all([doctor, doctor_two])
        session.flush()
        sched = Schedule(doctor_id=doctor.id, practice_date=date(2026, 12, 29),
                         start_time=time(8), end_time=time(12), quota=10)
        sched_other = Schedule(doctor_id=doctor_two.id, practice_date=date(2026, 12, 30),
                               start_time=time(8), end_time=time(12), quota=10)
        sched_empty = Schedule(doctor_id=doctor.id, practice_date=date(2026, 12, 31),
                               start_time=time(8), end_time=time(12), quota=10)
        session.add_all([sched, sched_other, sched_empty])
        session.flush()
        def reg(patient, schedule, complaint, day):
            return Registration(patient_id=patient.id, schedule_id=schedule.id,
                                registration_time=datetime(2026, 12, day, tzinfo=timezone.utc),
                                complaint=complaint, status="registered")
        own = reg(first, sched, "Keluhan fiktif milik pasien pertama", 22)
        assigned_elsewhere = reg(first, sched_other, "Keluhan fiktif jadwal dokter lain", 23)
        no_queue = reg(first, sched_empty, "Keluhan fiktif belum antrean", 24)
        unrelated = reg(other, sched, "Keluhan fiktif pasien berbeda", 25)
        session.add_all([own, assigned_elsewhere, no_queue, unrelated])
        session.flush()
        session.add_all([
            Queue(registration_id=own.id, queue_number=1, status="completed"),
            Queue(registration_id=assigned_elsewhere.id, queue_number=2, status="called"),
            Visit(registration_id=own.id, diagnosis="Diagnosis QA milik sendiri",
                  treatment="Tindakan fiktif", notes="Catatan fiktif"),
            Visit(registration_id=assigned_elsewhere.id, diagnosis="Diagnosis QA dokter lain",
                  treatment="Tindakan fiktif lain", notes="Catatan lain"),
            Visit(registration_id=unrelated.id, diagnosis="Diagnosis pasien berbeda",
                  treatment="Tindakan dibatasi", notes="Catatan pasien lain"),
        ])
        ids = {
            "first": first.id, "other": other.id, "empty": empty.id,
            "doctor": doctor_user.id, "other_doctor": other_user.id,
            "own": own.id, "elsewhere": assigned_elsewhere.id,
            "no_queue": no_queue.id, "unrelated": unrelated.id,
        }
        session.commit()
        return ids


@pytest.mark.parametrize("role", ["admin", "staff", "doctor"])
def test_patient_detail_role_scoped_history_and_read_only(client, seeded_patient_detail, test_db, role):
    ids = seeded_patient_detail
    viewer_id = ids["doctor"] if role == "doctor" else 999
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=viewer_id, role=role, is_active=True)

    # Observe only the clinical SQLite engine; audit writes use a separate fixture.
    statements = []
    engine = test_db.kw["bind"]
    def capture(conn, cursor, statement, parameters, context, executemany):
        statements.append(statement)
    event.listen(engine, "before_cursor_execute", capture)
    try:
        response = client.get(f"/api/patients/{ids['first']}/detail")
    finally:
        event.remove(engine, "before_cursor_execute", capture)

    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert statements and all(statement.lstrip().upper().startswith("SELECT") for statement in statements)
    data = response.json()
    assert data["patient"]["name"] == "QA Detail Alpha"
    assert data["patient"]["phone"] == "081234567890"
    assert data["age_years"] >= 25
    assert [row["registration_id"] for row in data["history"]] == [ids["no_queue"], ids["elsewhere"], ids["own"]]
    history = {row["registration_id"]: row for row in data["history"]}
    assert ids["unrelated"] not in history
    assert history[ids["no_queue"]]["queue_number"] is None
    assert history[ids["no_queue"]]["visit_id"] is None
    assert history[ids["own"]]["doctor_name"] == "QA Doctor One"
    assert history[ids["own"]]["queue_status"] == "completed"
    assert history[ids["own"]]["visit_id"] is not None
    assert history[ids["own"]]["clinical_access"] is (role == "doctor")
    assert history[ids["own"]]["diagnosis"] == ("Diagnosis QA milik sendiri" if role == "doctor" else None)
    assert history[ids["elsewhere"]]["clinical_access"] is False
    assert history[ids["elsewhere"]]["diagnosis"] is None
    assert history[ids["elsewhere"]]["complaint"] is None
    assert "Diagnosis pasien berbeda" not in response.text
    assert "Diagnosis QA dokter lain" not in response.text
    assert "hashed_password" not in response.text
    if role != "doctor":
        assert all(row[field] is None for row in data["history"] for field in ("complaint", "diagnosis", "treatment", "notes"))


def test_patient_detail_empty_legacy_and_not_found(client, seeded_patient_detail):
    ids = seeded_patient_detail
    response = client.get(f"/api/patients/{ids['empty']}/detail")
    assert response.status_code == 200
    data = response.json()
    assert data["patient"]["phone"] == "08123456789"
    assert data["history"] == []
    assert client.get("/api/patients/999999/detail").status_code == 404
    assert client.get("/api/patients/not-an-id/detail").status_code == 422


def test_patient_detail_authentication_and_roles(client, seeded_patient_detail):
    identifier = seeded_patient_detail["first"]
    app.dependency_overrides.pop(get_current_user, None)
    assert client.get(f"/api/patients/{identifier}/detail").status_code == 401
    app.dependency_overrides[get_current_user] = lambda: SimpleNamespace(id=999, role="visitor", is_active=True)
    assert client.get(f"/api/patients/{identifier}/detail").status_code == 403


def test_patient_detail_calculate_age():
    from backend.business_logic.patient_detail_service import calculate_age
    assert calculate_age(date(2000, 12, 27), date(2026, 12, 26)) == 25
    assert calculate_age(date(2000, 12, 27), date(2026, 12, 27)) == 26
    assert calculate_age(date(2027, 1, 1), date(2026, 12, 26)) is None
