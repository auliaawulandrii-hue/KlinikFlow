from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.patient import Patient


class PatientRepository:

    def __init__(self, db: Session):
        self.db = db

    def create(self, data):

        patient = Patient(**data)

        try:
            self.db.add(patient)
            self.db.commit()
            self.db.refresh(patient)

            return patient

        except Exception:
            self.db.rollback()
            raise

    def get_all(self):

        statement = select(Patient).order_by(
            Patient.id
        )

        return list(
            self.db.scalars(statement).all()
        )

    def get_by_id(self, patient_id):

        return self.db.get(
            Patient,
            patient_id
        )

    def update(self, patient_id, data):

        patient = self.get_by_id(patient_id)

        if patient is None:
            return None

        try:
            for key, value in data.items():
                setattr(patient, key, value)

            self.db.commit()
            self.db.refresh(patient)

            return patient

        except Exception:
            self.db.rollback()
            raise

    def delete(self, patient_id):

        patient = self.get_by_id(patient_id)

        if patient is None:
            return False

        try:
            self.db.delete(patient)
            self.db.commit()

            return True

        except Exception:
            self.db.rollback()
            raise