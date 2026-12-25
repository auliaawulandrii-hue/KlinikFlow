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


def test_ocp_extension_without_modifying_report_service():
    from backend.business_logic.interfaces import IReportGenerator

    class UniqueEndpointReport(IReportGenerator):
        def generate(self, logs):
            return {"total_requests": len(logs), "unique_endpoints": len({row.endpoint for row in logs})}

    # Existing caller unchanged: new implementation can be injected.
    assert ReportService(UniqueEndpointReport()).generate_report(logs) == {"total_requests": 4, "unique_endpoints": 4}


def test_isp_independent_interfaces():
    from backend.business_logic.interfaces import IDataExporter, IReportGenerator
    assert IReportGenerator.__abstractmethods__ == {"generate"}
    assert IDataExporter.__abstractmethods__ == {"export"}
    assert not hasattr(StatusReport(), "export")
    assert not hasattr(CSVExporter(), "generate")
