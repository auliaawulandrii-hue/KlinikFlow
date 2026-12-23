import pytest

from backend.audit_log.tracker import LogEntry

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


logs = [
    LogEntry("127.0.0.1", "/", 200),
    LogEntry("127.0.0.1", "/health", 200),
    LogEntry("127.0.0.1", "/missing", 404),
    LogEntry("127.0.0.1", "/example", 500)
]


@pytest.mark.parametrize(
    "generator",
    [
        StatusReport(),
        ErrorReport(),
        SuccessReport()
    ]
)
def test_report_service(generator):
    service = ReportService(generator)

    result = service.generate_report(logs)

    assert result["total_requests"] == 4


def test_status_report():
    result = StatusReport().generate(logs)

    assert result["http_200"] == 2
    assert result["http_404"] == 1
    assert result["http_500"] == 1


def test_error_report():
    result = ErrorReport().generate(logs)

    assert result["client_errors"] == 1
    assert result["server_errors"] == 1


def test_success_report():
    result = SuccessReport().generate(logs)

    assert result["successful_requests"] == 2


def test_csv_exporter():
    exporter = CSVExporter()

    result = exporter.export(
        {"total_requests": 4}
    )

    assert "total_requests,4" in result