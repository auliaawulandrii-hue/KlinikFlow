from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from backend.models import Doctor, Patient, Queue, Visit


class DashboardRepository:
    def __init__(self, db: Session):
        self.db = db

    def counts(self, day_start: datetime, day_end: datetime) -> dict[str, int]:
        # One read-only statement produces a consistent snapshot of all four counts.
        statement = select(
            select(func.count(Patient.id)).scalar_subquery().label("total_patients"),
            select(func.count(Doctor.id)).scalar_subquery().label("total_doctors"),
            select(func.count(Visit.id))
            .where(Visit.visit_time >= day_start, Visit.visit_time < day_end)
            .scalar_subquery().label("visits_today"),
            select(func.count(Queue.id))
            .where(Queue.status.in_(("waiting", "called")))
            .scalar_subquery().label("active_queues"),
        )
        return dict(self.db.execute(statement).mappings().one())
