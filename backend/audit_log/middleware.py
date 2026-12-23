from fastapi import Request

from backend.audit_log.tracker import (
    LogEntry,
    MemoryLogTracker
)


log_tracker = MemoryLogTracker()


async def audit_middleware(
    request: Request,
    call_next
):
    status_code = 500

    try:
        response = await call_next(request)
        status_code = response.status_code

        return response

    finally:
        ip_address = (
            request.client.host
            if request.client
            else "unknown"
        )

        route = request.scope.get("route")
        endpoint = getattr(
            route,
            "path",
            "[unmatched]"
        )

        entry = LogEntry(
            ip_address=ip_address,
            endpoint=endpoint,
            status_code=status_code
        )

        log_tracker.record_log(entry)
