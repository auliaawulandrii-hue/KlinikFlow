"""Optional PostgreSQL test using a newly created disposable database, never live tables.

Requires permission to create databases on the configured local server.
Run from root: python -m scripts.verify_postgres
"""
import os
import subprocess
import sys
from datetime import date
from pathlib import Path
from uuid import uuid4

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from backend.database.connection import engine
from backend.data_access.repository import PatientRepository
from backend.data_access.registration_repository import RegistrationRepository

ROOT = Path(__file__).resolve().parents[1]


def main():
    if engine.dialect.name != "postgresql":
        raise RuntimeError("PostgreSQL connection required")
    name = "klinikflow_qa_" + uuid4().hex
    # Safe generated identifier; no user input is interpolated.
    maintenance = create_engine(engine.url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    created = False
    isolated = None
    try:
        with maintenance.connect() as conn:
            conn.exec_driver_sql(f'CREATE DATABASE "{name}"')
            created = True
        target = engine.url.set(database=name)
        child_env = dict(os.environ, DATABASE_URL=target.render_as_string(hide_password=False))
        result = subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "head"],
            cwd=ROOT, env=child_env, capture_output=True, text=True,
        )
        if result.returncode:
            raise RuntimeError("Migration failed in disposable PostgreSQL database") from None
        isolated = create_engine(target)
        expected = {"patients", "users", "doctors", "schedules", "registrations", "queues", "visits", "audit_logs"}
        assert expected <= set(inspect(isolated).get_table_names())
        with Session(isolated) as db:
            revision = db.execute(text("SELECT version_num FROM alembic_version")).scalar_one()
            print("Migration from empty PostgreSQL database:", revision)
            repo = PatientRepository(db)
            obj = repo.create({"name": "Pasien QA", "birth_date": date(2000, 1, 1), "phone": "081234567890", "address": "Alamat QA"})
            identifier = obj.id
        with Session(isolated) as db:
            repo = PatientRepository(db)
            assert repo.get_by_id(identifier).name == "Pasien QA"
            assert repo.update(identifier, {"name": "Pasien QA Diubah"}).name == "Pasien QA Diubah"
            assert repo.delete(identifier) and repo.get_by_id(identifier) is None
            try:
                RegistrationRepository(db).create({"patient_id": 999, "schedule_id": 999, "complaint": "QA"})
            except IntegrityError:
                pass
            else:
                raise AssertionError("Foreign key validation failed")
            assert RegistrationRepository(db).get_all() == []
        print("PostgreSQL CREATE/READ/UPDATE/DELETE, FK enforcement and rollback: PASS")
    finally:
        if isolated is not None:
            isolated.dispose()
        if created:
            with maintenance.connect() as conn:
                conn.exec_driver_sql(f'DROP DATABASE "{name}"')
            print("Disposable PostgreSQL database removed; live tables untouched.")
        maintenance.dispose()


if __name__ == "__main__":
    main()
