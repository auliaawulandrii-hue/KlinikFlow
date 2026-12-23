
from fastapi import FastAPI

from backend.audit_log.middleware import (
    audit_middleware,
    log_tracker
)


app = FastAPI(
    title="KlinikFlow API",
    description="Sistem Manajemen Klinik Terintegrasi",
    version="0.1.0"
)


# Registrasi Audit Middleware
app.middleware("http")(audit_middleware)


@app.get("/")
def home():
    return {
        "application": "KlinikFlow",
        "message": "Backend KlinikFlow berhasil dijalankan"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }


@app.get("/audit-logs")
def get_audit_logs():
    return log_tracker.get_summary()
