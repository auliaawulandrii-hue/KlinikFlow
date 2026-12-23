from collections import Counter

from backend.business_logic.interfaces import (
    IReportGenerator
)

class StatusReport(IReportGenerator):

    def generate(self, logs) -> dict:
        counts = Counter(
            log.status_code for log in logs
        )

        return {
            "total_requests": len(logs),
            "http_200": counts[200],
            "http_404": counts[404],
            "http_500": counts[500]
        }


class ErrorReport(IReportGenerator):

    def generate(self, logs) -> dict:
        return {
            "total_requests": len(logs),
            "client_errors": sum(
                400 <= log.status_code < 500
                for log in logs
            ),
            "server_errors": sum(
                500 <= log.status_code < 600
                for log in logs
            )
        }


class SuccessReport(IReportGenerator):

    def generate(self, logs) -> dict:
        return {
            "total_requests": len(logs),
            "successful_requests": sum(
                200 <= log.status_code < 300
                for log in logs
            )
        }