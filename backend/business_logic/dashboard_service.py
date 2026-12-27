from datetime import datetime, time, timedelta, timezone

from backend.data_access.dashboard_repository import DashboardRepository
from backend.schemas.dashboard import DashboardSummary


# Makassar uses WITA (UTC+8) year-round.
CLINIC_TZ = timezone(timedelta(hours=8), name="WITA")


class DashboardService:
    def __init__(self, repository: DashboardRepository):
        self.repository = repository

    def get_summary(self, now: datetime | None = None) -> DashboardSummary:
        instant = now if now is not None else datetime.now(timezone.utc)
        clinic_date = instant.astimezone(CLINIC_TZ).date()
        start_local = datetime.combine(clinic_date, time.min, tzinfo=CLINIC_TZ)
        start_utc = start_local.astimezone(timezone.utc)
        end_utc = start_utc + timedelta(days=1)
        counts = self.repository.counts(start_utc, end_utc)
        return DashboardSummary(clinic_date=clinic_date, **counts)
