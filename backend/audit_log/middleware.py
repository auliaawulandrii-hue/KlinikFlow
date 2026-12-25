from datetime import datetime, timezone
import ipaddress
import logging

from fastapi import Request
from starlette.concurrency import run_in_threadpool

from backend.audit_log.tracker import LogEntry, MemoryLogTracker

logger = logging.getLogger(__name__)
log_tracker = MemoryLogTracker()


def safe_ip(value):
    try:
        return str(ipaddress.ip_address(value))
    except (ValueError, TypeError):
        return "unknown"


async def audit_middleware(request: Request, call_next):
    status_code = 500
    try:
        response = await call_next(request)
        status_code = response.status_code
        return response
    finally:
        # Use a route template, never the raw URL, query string, body or headers.
        route = request.scope.get("route")
        endpoint = (getattr(route, "path", None) or "[unmatched]")[:255]
        ip_address = safe_ip(request.client.host if request.client else None)
        method = request.method.upper()[:16]
        entry = LogEntry(ip_address, endpoint, status_code)
        try:
            await run_in_threadpool(
                request.app.state.audit_service.record,
                entry, method, datetime.now(timezone.utc)
            )
        except Exception:
            # Audit failure must not replace the request's original response/error.
            logger.warning("Unable to record audit event.")