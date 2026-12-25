"""Patient-scoped, read-only operational history with clinical field minimization."""

from sqlalchemy import case, false, select
from sqlalchemy.orm import Session

from backend.models import Doctor, Queue, Registration, Schedule, User, Visit


class PatientDetailRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_history(self, patient_id: int, doctor_user_id: int | None):
        # Only the doctor assigned to a registration's schedule sees clinical text.
        # Mask at query time; no unrelated patient or personnel data leaves the DB.
        clinical_access = (
            Doctor.user_id == doctor_user_id if doctor_user_id is not None else false()
        )
        statement = (
            select(
                Registration.id.label("registration_id"),
                Registration.registration_time,
                Registration.status.label("registration_status"),
                Schedule.id.label("schedule_id"),
                Schedule.practice_date,
                Schedule.start_time,
                Schedule.end_time,
                User.full_name.label("doctor_name"),
                Doctor.specialization,
                Queue.queue_number,
                Queue.status.label("queue_status"),
                Queue.called_at,
                Visit.id.label("visit_id"),
                Visit.visit_time,
                clinical_access.label("clinical_access"),
                case((clinical_access, Registration.complaint), else_=None).label("complaint"),
                case((clinical_access, Visit.diagnosis), else_=None).label("diagnosis"),
                case((clinical_access, Visit.treatment), else_=None).label("treatment"),
                case((clinical_access, Visit.notes), else_=None).label("notes"),
            )
            .select_from(Registration)
            .join(Schedule, Schedule.id == Registration.schedule_id)
            .join(Doctor, Doctor.id == Schedule.doctor_id)
            .join(User, User.id == Doctor.user_id)
            .outerjoin(Queue, Queue.registration_id == Registration.id)
            .outerjoin(Visit, Visit.registration_id == Registration.id)
            .where(Registration.patient_id == patient_id)
            .order_by(Registration.registration_time.desc(), Registration.id.desc())
        )
        return self.db.execute(statement).mappings().all()
