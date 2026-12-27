"""Read-only patient detail and history response contracts."""

from datetime import date, datetime, time

from pydantic import BaseModel

from backend.schemas.patient import PatientResponse


class PatientHistoryEntry(BaseModel):
    registration_id: int
    registration_time: datetime
    registration_status: str
    schedule_id: int
    practice_date: date
    start_time: time
    end_time: time
    doctor_name: str
    specialization: str
    queue_number: int | None
    queue_status: str | None
    called_at: datetime | None
    visit_id: int | None
    visit_time: datetime | None
    clinical_access: bool
    complaint: str | None
    diagnosis: str | None
    treatment: str | None
    notes: str | None


class PatientDetailResponse(BaseModel):
    patient: PatientResponse
    age_years: int | None
    history: list[PatientHistoryEntry]
