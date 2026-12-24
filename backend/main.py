from fastapi import FastAPI
from typing import Literal
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware

from backend.audit_log.middleware import (
    audit_middleware,
    log_tracker
)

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

from backend.presentation.handlers import (
    register_exception_handlers
)

from backend.presentation.auth_routes import (
    router as auth_router
)

app = FastAPI(
    title="KlinikFlow API",
    description="Sistem Manajemen Klinik Terintegrasi",
    version="0.1.0"
)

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
app.include_router(router)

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
def get_audit_logs():
    return log_tracker.get_summary()

report_generators = {
    "status": StatusReport(),
    "errors": ErrorReport(),
    "success": SuccessReport()
}


@app.get("/reports")
def get_report(
    kind: Literal[
        "status",
        "errors",
        "success"
    ] = "status"
):
    generator = report_generators[kind]

    service = ReportService(generator)

    return service.generate_report(
        log_tracker.history.copy()
    )


@app.get("/reports/export")
def export_report(
    kind: Literal[
        "status",
        "errors",
        "success"
    ] = "status"
):
    generator = report_generators[kind]

    service = ReportService(generator)

    report = service.generate_report(
        log_tracker.history.copy()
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