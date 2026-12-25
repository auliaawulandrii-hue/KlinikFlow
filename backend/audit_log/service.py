from collections import deque
from datetime import datetime, timezone
from threading import RLock
from uuid import uuid4
import logging

from backend.audit_log.tracker import MemoryLogTracker


logger = logging.getLogger(__name__)


class AuditStorageUnavailable(Exception):
    """Safe domain error when the persistent audit store cannot be read."""


class AuditService:
    def __init__(self, repository, tracker=None, max_pending=1000):
        self.repository = repository
        self.tracker = tracker if tracker is not None else MemoryLogTracker()
        self.pending = deque()
        self.max_pending = max_pending
        self.dropped = 0
        self.lock = RLock()

    def record(self, entry, method, recorded_at=None):
        row = {
            "event_key": uuid4().hex,
            "ip_address": entry.ip_address,
            "endpoint": entry.endpoint,
            "status_code": entry.status_code,
            "method": method,
            "recorded_at": recorded_at or datetime.now(timezone.utc),
            "source": "http",
        }
        # Always retain the original immutable data and collections in memory.
        with self.lock:
            self.tracker.record_log(entry)
            try:
                self.repository.save(row)
            except Exception:
                if len(self.pending) >= self.max_pending:
                    self.pending.popleft()
                    self.dropped += 1
                self.pending.append(row)
                # No exception details, raw URL, credentials or clinical data in logs.
                logger.warning("Audit storage unavailable; request preserved in memory buffer.")
                return
            # Flush a limited number per successful request after the database recovers.
            for _ in range(min(20, len(self.pending))):
                try:
                    self.repository.save(self.pending[0])
                    self.pending.popleft()
                except Exception:
                    logger.warning("Audit storage buffer flush incomplete.")
                    break

    def summary(self, limit=50, offset=0):
        try:
            result = self.repository.summary(limit=limit, offset=offset)
        except Exception:
            raise AuditStorageUnavailable() from None
        with self.lock:
            result["pending_count"] = len(self.pending)
            result["dropped_count"] = self.dropped
            result["memory_total_requests"] = len(self.tracker.history)
            result["memory_status_frequency"] = self.tracker.get_frequency_by_status()
        return result

    def report_entries(self):
        try:
            return self.repository.report_entries()
        except Exception:
            raise AuditStorageUnavailable() from None