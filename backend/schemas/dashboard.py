from datetime import date

from pydantic import BaseModel, Field


class DashboardSummary(BaseModel):
    total_patients: int = Field(ge=0)
    total_doctors: int = Field(ge=0)
    visits_today: int = Field(ge=0)
    active_queues: int = Field(ge=0)
    clinic_date: date
