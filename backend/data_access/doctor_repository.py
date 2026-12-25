
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.models.doctor import Doctor


class DoctorRepository:

    def __init__(self, db: Session):
        self.db = db

    def create(self, data):
        doctor = Doctor(**data)

        try:
            self.db.add(doctor)
            self.db.commit()
            self.db.refresh(doctor)

            return doctor

        except Exception:
            self.db.rollback()
            raise

    def get_all(self):
        statement = select(Doctor).order_by(Doctor.id)

        return list(
            self.db.scalars(statement).all()
        )

    def get_by_id(self, doctor_id):
        return self.db.get(Doctor, doctor_id)

    def update(self, doctor_id, data):
        doctor = self.get_by_id(doctor_id)

        if doctor is None:
            return None

        try:
            for key, value in data.items():
                setattr(doctor, key, value)

            self.db.commit()
            self.db.refresh(doctor)

            return doctor

        except Exception:
            self.db.rollback()
            raise

    def delete(self, doctor_id):
        doctor = self.get_by_id(doctor_id)

        if doctor is None:
            return False

        try:
            self.db.delete(doctor)
            self.db.commit()

            return True

        except Exception:
            self.db.rollback()
            raise