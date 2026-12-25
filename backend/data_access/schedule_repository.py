
from sqlalchemy import select, and_
from sqlalchemy.orm import Session

from backend.models.schedule import Schedule


class ScheduleRepository:

    def __init__(self, db: Session):
        self.db = db

    def create(self, data):
        schedule = Schedule(**data)

        try:
            self.db.add(schedule)
            self.db.commit()
            self.db.refresh(schedule)

            return schedule

        except Exception:
            self.db.rollback()
            raise

    def get_all(self):
        statement = select(Schedule).order_by(
            Schedule.practice_date,
            Schedule.start_time
        )

        return list(
            self.db.scalars(statement).all()
        )

    def get_by_id(self, schedule_id):
        return self.db.get(Schedule, schedule_id)

    def get_by_doctor(self, doctor_id):
        statement = select(Schedule).where(
            Schedule.doctor_id == doctor_id
        ).order_by(
            Schedule.practice_date,
            Schedule.start_time
        )

        return list(
            self.db.scalars(statement).all()
        )

    def has_overlap(
        self,
        doctor_id,
        practice_date,
        start_time,
        end_time,
        exclude_id=None
    ):
        conditions = [
            Schedule.doctor_id == doctor_id,
            Schedule.practice_date == practice_date,
            Schedule.start_time < end_time,
            Schedule.end_time > start_time
        ]

        if exclude_id is not None:
            conditions.append(
                Schedule.id != exclude_id
            )

        statement = select(Schedule).where(
            and_(*conditions)
        )

        return self.db.scalar(statement) is not None

    def update(self, schedule_id, data):
        schedule = self.get_by_id(schedule_id)

        if schedule is None:
            return None

        try:
            for key, value in data.items():
                setattr(schedule, key, value)

            self.db.commit()
            self.db.refresh(schedule)

            return schedule

        except Exception:
            self.db.rollback()
            raise

    def delete(self, schedule_id):
        schedule = self.get_by_id(schedule_id)

        if schedule is None:
            return False

        try:
            self.db.delete(schedule)
            self.db.commit()

            return True

        except Exception:
            self.db.rollback()
            raise
