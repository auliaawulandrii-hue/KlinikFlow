"""Build a patient detail response without changing any clinical records."""

from datetime import date, datetime

from backend.business_logic.dashboard_service import CLINIC_TZ
from backend.business_logic.service import PatientService
from backend.data_access.patient_detail_repository import PatientDetailRepository
from backend.schemas.patient import PatientResponse
from backend.schemas.patient_detail import PatientDetailResponse, PatientHistoryEntry


def calculate_age(birth_date: date, today: date) -> int | None:
    if birth_date > today:
        return None
    return today.year - birth_date.year - (
        (today.month, today.day) < (birth_date.month, birth_date.day)
    )


class PatientDetailService:
    def __init__(self, patients: PatientService, history: PatientDetailRepository):
        self.patients = patients
        self.history = history

    def get_detail(self, patient_id: int, viewer, today: date | None = None):
        patient = self.patients.get_patient(patient_id)
        is_doctor = str(viewer.role).strip().lower() == "doctor"
        doctor_user_id = viewer.id if is_doctor else None
        rows = self.history.get_history(patient_id, doctor_user_id)
        clinic_date = today if today is not None else datetime.now(CLINIC_TZ).date()
        return PatientDetailResponse(
            patient=PatientResponse.model_validate(patient),
            age_years=calculate_age(patient.birth_date, clinic_date),
            history=[PatientHistoryEntry.model_validate(dict(row)) for row in rows],
        )
