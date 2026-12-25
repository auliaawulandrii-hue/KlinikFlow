
from datetime import datetime

from pydantic import BaseModel, Field, ConfigDict


class RegistrationCreate(BaseModel):
    patient_id: int = Field(gt=0)
    schedule_id: int = Field(gt=0)

    complaint: str = Field(
        min_length=3,
        max_length=2000
    )


class RegistrationUpdate(BaseModel):
    complaint: str | None = Field(
        default=None,
        min_length=3,
        max_length=2000
    )

    status: str | None = Field(
        default=None,
        max_length=30
    )

class RegistrationResponse(BaseModel):
    id: int
    patient_id: int
    schedule_id: int
    registration_time: datetime
    complaint: str
    status: str

    model_config = ConfigDict(
        from_attributes=True
    )

