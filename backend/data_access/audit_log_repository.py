from collections import Counter, defaultdict
from datetime import timezone

from sqlalchemy import distinct, func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from backend.audit_log.tracker import LogEntry
from backend.models.audit_log import AuditLog


def _iso(value):
    if value is None:
        return None
    # SQLite test dialect may return naive UTC timestamps.
    return (value if value.tzinfo else value.replace(tzinfo=timezone.utc)).isoformat()


class AuditLogRepository:
    """Independent transaction for audit data; no clinical session is committed here."""

    def __init__(self, session_factory):
        self.session_factory = session_factory

    @staticmethod
    def _insert(db):
        dialect = db.get_bind().dialect.name
        if dialect == "postgresql":
            return pg_insert(AuditLog).on_conflict_do_nothing(index_elements=["event_key"])
        if dialect == "sqlite":
            return sqlite_insert(AuditLog).on_conflict_do_nothing(index_elements=["event_key"])
        raise RuntimeError("Unsupported audit storage dialect")

    def save(self, row):
        # Idempotent event_key also protects against duplicate retry after uncertain commit.
        with self.session_factory() as db:
            db.execute(self._insert(db).values(**row))
            db.commit()

    def import_legacy(self, rows):
        if not rows:
            return 0
        inserted = 0
        with self.session_factory() as db:
            for start in range(0, len(rows), 250):
                result = db.execute(self._insert(db).values(rows[start:start + 250]).returning(AuditLog.id))
                inserted += len(result.scalars().all())
            db.commit()
        return inserted

    def summary(self, *, limit=50, offset=0):
        with self.session_factory() as db:
            if db.get_bind().dialect.name == "postgresql":
                db.connection(execution_options={"isolation_level": "REPEATABLE READ"})
            counts = Counter({200: 0, 404: 0, 500: 0})
            endpoints = defaultdict(list)
            groups = db.execute(
                select(AuditLog.status_code, AuditLog.endpoint, func.count())
                .group_by(AuditLog.status_code, AuditLog.endpoint)
                .order_by(AuditLog.status_code, AuditLog.endpoint)
            ).all()
            for code, endpoint, count in groups:
                counts[code] += count
                endpoints[code].append(endpoint)
            unique_ips = db.scalar(
                select(func.count(distinct(AuditLog.ip_address)))
                .where(AuditLog.ip_address != "unknown")
            )
            rows = db.scalars(
                select(AuditLog).order_by(AuditLog.id.desc()).offset(offset).limit(limit)
            ).all()
            return {
                "storage": "postgresql" if db.get_bind().dialect.name == "postgresql" else "database",
                "total_requests": sum(counts.values()),
                "status_frequency": dict(sorted(counts.items())),
                "endpoints_by_status": {k: endpoints[k] for k in sorted(counts)},
                "unique_ip_count": unique_ips,
                "history": [{
                    "id": row.id, "ip_address": row.ip_address, "endpoint": row.endpoint,
                    "status_code": row.status_code, "method": row.method,
                    "recorded_at": _iso(row.recorded_at), "ingested_at": _iso(row.ingested_at),
                    "source": row.source,
                } for row in rows],
                "limit": limit, "offset": offset,
            }

    def report_entries(self):
        # Keep existing report-generator interface and calculate from persistent logs.
        with self.session_factory() as db:
            return [
                LogEntry(ip, endpoint, code)
                for ip, endpoint, code in db.execute(
                    select(AuditLog.ip_address, AuditLog.endpoint, AuditLog.status_code)
                )
            ]