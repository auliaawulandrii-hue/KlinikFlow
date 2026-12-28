"""Create three fictional demo accounts only in a deliberately configured Render DB.

Run as python -m scripts.bootstrap_hosted_accounts after migrations.
Never reads local .env for opt-in or credentials; never resets existing accounts.
"""
import os
from sqlalchemy import select, func, text
from sqlalchemy.engine import make_url

from backend.core.hosting import postgres_driver_url

DEMO_USERS = (
    ("admin-demo@example.com", "Admin Demo", "admin", "KLINIKFLOW_DEMO_ADMIN_PASSWORD"),
    ("staff-demo@example.com", "Staff Demo", "staff", "KLINIKFLOW_DEMO_STAFF_PASSWORD"),
    ("doctor-demo@example.com", "Dokter Demo", "doctor", "KLINIKFLOW_DEMO_DOCTOR_PASSWORD"),
)


def bootstrap_target(env):
    flag = env.get("KLINIKFLOW_BOOTSTRAP_ACCOUNTS", "false").strip().lower()
    if flag == "false":
        return None
    if flag != "true":
        raise ValueError("Set KLINIKFLOW_BOOTSTRAP_ACCOUNTS to true or false")
    if env.get("RENDER") != "true" or env.get("KLINIKFLOW_ENV") != "hosted-demo":
        raise ValueError("Bootstrap is restricted to the Render hosted-demo environment")
    dsn = env.get("DATABASE_URL")
    if not dsn:
        raise ValueError("Explicit cloud DATABASE_URL is required")
    url = make_url(postgres_driver_url(dsn))
    # Render managed PostgreSQL internal hosts start with dpg-. Require an
    # independent, exact confirmation of both the intended host and DB name.
    if (
        url.drivername != "postgresql+psycopg"
        or not url.host
        or not url.host.startswith("dpg-")
        or url.host != env.get("KLINIKFLOW_HOSTED_DB_HOST")
        or not url.database
        or url.database != env.get("KLINIKFLOW_HOSTED_DB_NAME")
    ):
        raise ValueError("Explicit Render database host/name confirmation required")
    return url


def ensure_demo_accounts(db, env):
    from backend.models.user import User
    from backend.core.security import hash_password

    existing = db.scalars(select(User).where(User.email.in_([item[0] for item in DEMO_USERS]))).all()
    if existing:
        expected = {email: role for email, _, role, _ in DEMO_USERS}
        if len(existing) != len(DEMO_USERS) or any(
            expected.get(user.email) != user.role or not user.is_active for user in existing
        ):
            raise ValueError("Demo accounts conflict; no account was modified")
        return False
    if db.scalar(select(func.count()).select_from(User)):
        raise ValueError("Existing non-demo accounts found; refusing initial bootstrap")
    passwords = [env.get(key, "") for _, _, _, key in DEMO_USERS]
    if any(not 12 <= len(p) <= 128 for p in passwords) or len(set(passwords)) != len(DEMO_USERS):
        raise ValueError("Provide three distinct demo passwords of 12–128 characters")
    for (email, name, role, _), password in zip(DEMO_USERS, passwords):
        db.add(User(email=email, full_name=name, role=role,
                    hashed_password=hash_password(password), is_active=True))
    db.commit()
    return True


def main():
    try:
        target = bootstrap_target(os.environ)
        if target is None:
            print("Hosted account bootstrap disabled.")
            return 0
        from backend.database.connection import SessionLocal, engine
        if engine.url != target:
            raise ValueError("DB target differs from explicit cloud configuration")
        with SessionLocal() as db:
            if db.scalar(text("SELECT current_database()")) != target.database:
                raise ValueError("Connected DB does not match confirmed cloud DB")
            created = ensure_demo_accounts(db, os.environ)
        print("Demo accounts created." if created else "Demo accounts already exist; no changes made.")
        return 0
    except Exception as error:
        # Do not print DSNs, passwords, or database exception content.
        print("Hosted account bootstrap stopped: " + type(error).__name__)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
