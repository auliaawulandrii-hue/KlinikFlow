from datetime import date
from pydantic import BaseModel, Field


class PatientCreate(BaseModel):
    name: str
    birth_date: date

    phone: str = Field(
        pattern=r"^\+?[0-9]{8,15}$"
    )

    address: str = Field(
        min_length=3,
        max_length=250
    )


class PatientResponse(PatientCreate):
    id: int