"""All pytest audit writes use a per-test SQLite database, never the live clinic DB."""
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from backend.audit_log.service import AuditService
from backend.data_access.audit_log_repository import AuditLogRepository
from backend.models.audit_log import AuditLog
from backend.main import app


@pytest.fixture(autouse=True)
def isolated_audit_repository(tmp_path):
    engine = create_engine(f"sqlite:///{tmp_path / 'audit-tests.sqlite3'}", connect_args={"check_same_thread": False})
    AuditLog.__table__.create(engine)
    repo = AuditLogRepository(sessionmaker(bind=engine))
    original = app.state.audit_service
    app.state.audit_service = AuditService(repo)
    try:
        yield repo
    finally:
        app.state.audit_service = original
        engine.dispose()
