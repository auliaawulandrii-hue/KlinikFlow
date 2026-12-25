
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.visit import Visit


class VisitRepository:

    def __init__(self, db: Session):
        self.db = db

    def create(self, data):
        visit = Visit(**data)

        try:
            self.db.add(visit)
            self.db.commit()
            self.db.refresh(visit)

            return visit

        except Exception:
            self.db.rollback()
            raise

    def get_all(self):
        statement = select(Visit).order_by(
            Visit.visit_time.desc()
        )

        return list(
            self.db.scalars(statement).all()
        )

    def get_by_id(self, visit_id):
        return self.db.get(Visit, visit_id)

    def get_by_registration(self, registration_id):
        statement = select(Visit).where(
            Visit.registration_id == registration_id
        )

        return self.db.scalar(statement)

    def update(self, visit_id, data):
        visit = self.get_by_id(visit_id)

        if visit is None:
            return None

        try:
            for key, value in data.items():
                setattr(visit, key, value)

            self.db.commit()
            self.db.refresh(visit)

            return visit

        except Exception:
            self.db.rollback()
            raise
