from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from backend.core.hosting import allowed_origins, postgres_driver_url, public_registration_enabled
from backend.main import app
from backend.models.user import User
from backend.presentation.auth_routes import get_auth_service
from scripts.bootstrap_hosted_accounts import bootstrap_target, ensure_demo_accounts, DEMO_USERS


def test_local_defaults_unchanged(monkeypatch):
    monkeypatch.delenv("KLINIKFLOW_ALLOWED_ORIGINS", raising=False)
    monkeypatch.delenv("KLINIKFLOW_PUBLIC_REGISTRATION", raising=False)
    assert allowed_origins() == ["http://localhost:5173", "http://127.0.0.1:5173"]
    assert public_registration_enabled() is True


def test_hosted_origin_is_explicit(monkeypatch):
    monkeypatch.setenv("KLINIKFLOW_ALLOWED_ORIGINS", "https://demo.example.com, https://demo.example.com/")
    assert allowed_origins() == ["https://demo.example.com"]


@pytest.mark.parametrize("value", ["*", "", "https://*.example.com", "https://example.com/path",
                                   "https://name:password@example.com", "https://example.com?q=x"])
def test_invalid_origin_fails_closed(monkeypatch, value):
    monkeypatch.setenv("KLINIKFLOW_ALLOWED_ORIGINS", value)
    with pytest.raises(ValueError):
        allowed_origins()


def test_hosted_driver_url_preserves_dsn():
    sample = "user:example@dpg-demo/clinic?sslmode=require"
    assert postgres_driver_url("postgres://" + sample) == "postgresql+psycopg://" + sample
    assert postgres_driver_url("postgresql://" + sample) == "postgresql+psycopg://" + sample
    assert postgres_driver_url("postgresql+psycopg://" + sample) == "postgresql+psycopg://" + sample


def test_hosted_public_registration_can_be_disabled(monkeypatch):
    monkeypatch.setenv("KLINIKFLOW_PUBLIC_REGISTRATION", "false")
    mock = Mock()
    app.dependency_overrides[get_auth_service] = lambda: mock
    try:
        response = TestClient(app).post("/auth/register", json={
            "full_name": "Demo User", "email": "demo@example.com", "password": "example-password"
        })
        assert response.status_code == 403
        mock.register.assert_not_called()
    finally:
        app.dependency_overrides.pop(get_auth_service, None)


def test_bootstrap_requires_explicit_hosted_target():
    assert bootstrap_target({}) is None
    with pytest.raises(ValueError):
        bootstrap_target({"KLINIKFLOW_BOOTSTRAP_ACCOUNTS": "true"})
    base = {"KLINIKFLOW_BOOTSTRAP_ACCOUNTS": "true", "RENDER": "true",
            "KLINIKFLOW_ENV": "hosted-demo", "KLINIKFLOW_HOSTED_DB_NAME": "demo_db",
            "KLINIKFLOW_HOSTED_DB_HOST": "dpg-example"}
    with pytest.raises(ValueError):
        bootstrap_target(dict(base, DATABASE_URL="postgresql://user:test@localhost/demo_db"))
    with pytest.raises(ValueError):
        bootstrap_target(dict(base, DATABASE_URL="postgresql://user:test@dpg-example/other_db"))
    url = bootstrap_target(dict(base, DATABASE_URL="postgresql://user:test@dpg-example/demo_db"))
    assert url.database == "demo_db" and url.drivername == "postgresql+psycopg"


def test_bootstrap_is_idempotent_and_never_overwrites_existing_accounts():
    engine = create_engine("sqlite:///:memory:")
    User.__table__.create(engine)
    fake_passwords = {item[3]: f"fictitious-long-password-{i}" for i,item in enumerate(DEMO_USERS)}
    try:
        with Session(engine) as db:
            assert ensure_demo_accounts(db, fake_passwords) is True
            before = {u.email: (u.role, u.hashed_password) for u in db.scalars(select(User)).all()}
            assert len(before) == 3
            assert ensure_demo_accounts(db, {}) is False
            after = {u.email: (u.role, u.hashed_password) for u in db.scalars(select(User)).all()}
            assert before == after
    finally:
        engine.dispose()
