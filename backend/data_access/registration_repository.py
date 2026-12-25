
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from backend.models.registration import Registration


class RegistrationRepository:

    def __init__(self, db: Session):
        self.db = db

    def create(self, data):
        registration = Registration(**data)

        try:
            self.db.add(registration)
            self.db.commit()
            self.db.refresh(registration)

            return registration

        except Exception:
            self.db.rollback()
            raise

    def get_all(self):
        statement = select(Registration).order_by(
            Registration.id.desc()
        )

        return list(
            self.db.scalars(statement).all()
        )

    def get_by_id(self, registration_id):
        return self.db.get(
            Registration,
            registration_id
        )

    def get_by_patient(self, patient_id):
        statement = select(Registration).where(
            Registration.patient_id == patient_id
        ).order_by(Registration.id.desc())

        return list(
            self.db.scalars(statement).all()
        )

    def get_by_schedule(self, schedule_id):
        statement = select(Registration).where(
            Registration.schedule_id == schedule_id
        ).order_by(Registration.id)
        
        return list(
            self.db.scalars(statement).all()
        )

    def count_by_schedule(self, schedule_id):
        statement = select(
            func.count(Registration.id)
        ).where(
            Registration.schedule_id == schedule_id
        )

        return self.db.scalar(statement)

    def exists_patient_schedule(
        self,
        patient_id,
        schedule_id
    ):
        statement = select(Registration.id).where(
            Registration.patient_id == patient_id,
            Registration.schedule_id == schedule_id
        )

        return self.db.scalar(statement) is not None

    def update(self, registration_id, data):
        registration = self.get_by_id(registration_id)

        if registration is None:
            return None

        try:
            for key, value in data.items():
                setattr(registration, key, value)

            self.db.commit()
            self.db.refresh(registration)

            return registration

        except Exception:
            self.db.rollback()
            raise

    def delete(self, registration_id):
        registration = self.get_by_id(registration_id)

        if registration is None:
            return False

        try:
            self.db.delete(registration)
            self.db.commit()

            return True

        except Exception:
            self.db.rollback()
            raise
