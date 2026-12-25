from datetime import date, datetime, time, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.business_logic.dashboard_service import DashboardService, CLINIC_TZ
from backend.core.security import create_access_token
from backend.data_access.dashboard_repository import DashboardRepository
from backend.database.base import Base
from backend.database.connection import get_db
from backend.main import app
from backend.models import Doctor, Patient, Queue, Registration, Schedule, User, Visit


@pytest.fixture
def factory(tmp_path):
    engine = create_engine(
        f"sqlite:///{tmp_path / 'dashboard.sqlite3'}",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(engine)
    factory = sessionmaker(bind=engine)
    try:
        yield factory
    finally:
        engine.dispose()


def test_empty_summary(factory):
    with factory() as db:
        summary = DashboardService(DashboardRepository(db)).get_summary()
        assert summary.total_patients == summary.total_doctors == summary.visits_today == summary.active_queues == 0


def test_counts_and_wita_midnight_boundary(factory):
    with factory() as db:
        db.add(User(id=1, full_name="QA Doctor", email="doctor@example.test", hashed_password="not-used", role="doctor"))
        db.add(Doctor(id=1, user_id=1, specialization="Umum", license_number="QA-001"))
        db.add(Schedule(id=1, doctor_id=1, practice_date=date(2026, 12, 25), start_time=time(8), end_time=time(12), quota=4))
        db.flush()
        for i, status in enumerate(("waiting", "called", "completed", "completed"), start=1):
            db.add(Patient(id=i, name=f"QA Patient {i}", birth_date=date(2000, 1, 1), phone="081234567890", address="QA"))
            db.add(Registration(id=i, patient_id=i, schedule_id=1, complaint="QA"))
            db.add(Queue(id=i, registration_id=i, queue_number=i, status=status))
        # UTC 16:00 is exactly midnight on the following day in Makassar.
        for i, instant in enumerate((
            datetime(2026, 12, 24, 15, 59, 59, tzinfo=timezone.utc),
            datetime(2026, 12, 24, 16, 0, 0, tzinfo=timezone.utc),
            datetime(2026, 12, 25, 15, 59, 59, tzinfo=timezone.utc),
            datetime(2026, 12, 25, 16, 0, 0, tzinfo=timezone.utc),
        ), start=1):
            db.add(Visit(registration_id=i, diagnosis="QA", treatment="QA", visit_time=instant))
        db.commit()
        service = DashboardService(DashboardRepository(db))
        summary = service.get_summary(datetime(2026, 12, 25, 1, tzinfo=timezone.utc))
        assert summary.model_dump() == {
            "total_patients": 4, "total_doctors": 1, "visits_today": 2,
            "active_queues": 2, "clinic_date": date(2026, 12, 25),
        }
        next_day = service.get_summary(datetime(2026, 12, 25, 16, tzinfo=timezone.utc))
        assert next_day.clinic_date == date(2026, 12, 26)
        assert next_day.visits_today == 1
        db.get(Queue, 1).status = "completed"
        db.commit()
        assert service.get_summary().active_queues == 1


def test_summary_auth_and_aggregate_response(factory):
    with factory() as db:
        db.add_all([
            User(id=i, full_name=f"QA {role}", email=f"{role}@example.test", hashed_password="not-used", role=role)
            for i, role in enumerate(("admin", "staff", "doctor"), 1)
        ])
        db.add(User(id=4, full_name="Inactive", email="inactive@example.test", hashed_password="not-used", role="staff", is_active=False))
        db.commit()

    def isolated_db():
        with factory() as db:
            yield db

    app.dependency_overrides[get_db] = isolated_db
    try:
        with TestClient(app) as client:
            assert client.get("/api/dashboard/summary").status_code == 401
            assert client.get("/api/dashboard/summary", headers={"Authorization": "Bearer invalid"}).status_code == 401
            for user_id in (1, 2, 3):
                token = create_access_token(str(user_id))
                response = client.get("/api/dashboard/summary", headers={"Authorization": f"Bearer {token}"})
                assert response.status_code == 200
                assert response.json() == {
                    "total_patients": 0, "total_doctors": 0, "visits_today": 0,
                    "active_queues": 0, "clinic_date": datetime.now(timezone.utc).astimezone(CLINIC_TZ).date().isoformat(),
                }
            token = create_access_token("4")
            assert client.get("/api/dashboard/summary", headers={"Authorization": f"Bearer {token}"}).status_code == 401
    finally:
        app.dependency_overrides.pop(get_db, None)
