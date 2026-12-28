"""Opt-in hosted settings; local defaults remain unchanged."""
import os
from urllib.parse import urlsplit

LOCAL_ORIGINS = ("http://localhost:5173", "http://127.0.0.1:5173")


def allowed_origins():
    raw = os.getenv("KLINIKFLOW_ALLOWED_ORIGINS")
    if raw is None:
        return list(LOCAL_ORIGINS)
    result = []
    for item in raw.split(","):
        origin = item.strip().rstrip("/")
        parsed = urlsplit(origin)
        if (
            parsed.scheme not in ("http", "https")
            or not parsed.hostname
            or parsed.username is not None
            or parsed.password is not None
            or parsed.path
            or parsed.query
            or parsed.fragment
            or "\\" in origin
            or any(c.isspace() for c in origin)
            or "*" in origin
        ):
            raise ValueError("KLINIKFLOW_ALLOWED_ORIGINS must contain exact HTTP(S) origins")
        # Validate port, and use canonical host casing for browser Origin matching.
        _ = parsed.port
        canonical = parsed.scheme + "://" + parsed.netloc.lower()
        if canonical not in result:
            result.append(canonical)
    if not result:
        raise ValueError("KLINIKFLOW_ALLOWED_ORIGINS must not be empty")
    return result


def public_registration_enabled():
    value = os.getenv("KLINIKFLOW_PUBLIC_REGISTRATION", "true").strip().lower()
    if value not in ("true", "false"):
        raise ValueError("KLINIKFLOW_PUBLIC_REGISTRATION must be true or false")
    return value == "true"


def postgres_driver_url(value):
    """Render URLs may omit the SQLAlchemy driver; preserve the remaining DSN."""
    for prefix in ("postgres://", "postgresql://"):
        if value.startswith(prefix):
            return "postgresql+psycopg://" + value[len(prefix):]
    return value
