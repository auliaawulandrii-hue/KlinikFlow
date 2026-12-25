
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from backend.models.queue import Queue
from backend.models.registration import Registration


class QueueRepository:

    def __init__(self, db: Session):
        self.db = db

    def create(self, data):
        queue = Queue(**data)

        try:
            self.db.add(queue)
            self.db.commit()
            self.db.refresh(queue)

            return queue

        except Exception:
            self.db.rollback()
            raise

    def get_all(self):
        statement = select(Queue).order_by(
            Queue.id.desc()
        )

        return list(
            self.db.scalars(statement).all()
        )

    def get_by_id(self, queue_id, *, for_update=False):
        if for_update:
            statement = select(Queue).where(Queue.id == queue_id).with_for_update()
            return self.db.scalar(statement)
        return self.db.get(Queue, queue_id)

    def get_by_registration(self, registration_id, *, for_update=False):
        statement = select(Queue).where(
            Queue.registration_id == registration_id
        )
        if for_update:
            statement = statement.with_for_update()

        return self.db.scalar(statement)

    def get_by_schedule(self, schedule_id):
        statement = (
            select(Queue)
            .join(
                Registration,
                Queue.registration_id == Registration.id
            )
            .where(
                Registration.schedule_id == schedule_id
            )
            .order_by(Queue.queue_number)
        )

        return list(
            self.db.scalars(statement).all()
        )

    def get_last_queue_number(self, schedule_id):
        statement = (
            select(func.max(Queue.queue_number))
            .join(
                Registration,
                Queue.registration_id == Registration.id
            )
            .where(
                Registration.schedule_id == schedule_id
            )
        )

        return self.db.scalar(statement) or 0

    def update_status(self, queue_id, status, called_at):
        queue = self.get_by_id(queue_id)

        if queue is None:
            return None

        try:
            queue.status = status
            queue.called_at = called_at

            self.db.commit()
            self.db.refresh(queue)

            return queue

        except Exception:
            self.db.rollback()
            raise
