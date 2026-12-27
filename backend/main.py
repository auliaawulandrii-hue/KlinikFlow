from fastapi import FastAPI, Depends, HTTPException, Query, Request
from typing import Literal
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware

from backend.audit_log.middleware import (
    audit_middleware,
    log_tracker
)

from backend.audit_log.service import AuditService, AuditStorageUnavailable
from backend.data_access.audit_log_repository import AuditLogRepository
from backend.database.connection import SessionLocal
from backend.presentation.auth_dependencies import require_roles

from backend.business_logic.report_service import (
    ReportService
)

from backend.business_logic.report_generators import (
    StatusReport,
    ErrorReport,
    SuccessReport
)

from backend.business_logic.exporters import (
    CSVExporter
)

from backend.presentation.routes import router
from backend.presentation.dashboard_routes import router as dashboard_router

from backend.presentation.handlers import (
    register_exception_handlers
)

from backend.presentation.auth_routes import (
    router as auth_router
)

from backend.presentation.doctor_routes import (
    router as doctor_router
)

from backend.presentation.schedule_routes import (
    router as schedule_router
)

from backend.presentation.registration_routes import (
    router as registration_router
)

from backend.presentation.queue_routes import (
    router as queue_router
)

from backend.presentation.visit_routes import (
    router as visit_router
)

from backend.presentation.ai_evaluator_routes import (
    router as ai_evaluator_router
)

from backend.presentation.queue_websocket import (
    router as queue_websocket_router
)

app = FastAPI(
    title="KlinikFlow API",
    description="Sistem Manajemen Klinik Terintegrasi",
    version="0.1.0"
)

app.state.audit_service = AuditService(AuditLogRepository(SessionLocal), log_tracker)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(dashboard_router)
app.include_router(router)
app.include_router(doctor_router)
app.include_router(schedule_router)
app.include_router(registration_router)
app.include_router(queue_router)
app.include_router(visit_router)
app.include_router(ai_evaluator_router)
app.include_router(queue_websocket_router)

register_exception_handlers(app)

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
def get_audit_logs(
    request: Request,
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_user=Depends(require_roles("admin")),
):
    try:
        return request.app.state.audit_service.summary(limit=limit, offset=offset)
    except AuditStorageUnavailable:
        raise HTTPException(status_code=503, detail="Riwayat audit database belum tersedia.")


def persistent_report_entries(request: Request):
    try:
        return request.app.state.audit_service.report_entries()
    except AuditStorageUnavailable:
        raise HTTPException(status_code=503, detail="Data laporan audit belum tersedia.")

report_generators = {
    "status": StatusReport(),
    "errors": ErrorReport(),
    "success": SuccessReport()
}


@app.get("/reports")
def get_report(
    request: Request,
    kind: Literal[
        "status",
        "errors",
        "success"
    ] = "status",
    current_user=Depends(require_roles("admin", "staff", "doctor")),
):
    generator = report_generators[kind]

    service = ReportService(generator)

    return service.generate_report(
        persistent_report_entries(request)
    )


@app.get("/reports/export")
def export_report(
    request: Request,
    kind: Literal[
        "status",
        "errors",
        "success"
    ] = "status",
    current_user=Depends(require_roles("admin", "staff", "doctor")),
):
    generator = report_generators[kind]

    service = ReportService(generator)

    report = service.generate_report(
        persistent_report_entries(request)
    )

    exporter = CSVExporter()

    return Response(
        content=exporter.export(report),
        media_type="text/csv",
        headers={
            "Content-Disposition":
            "attachment; filename=clinic-report.csv"
        }
    )