from datetime import date

from pydantic import BaseModel, ConfigDict, Field, field_validator

from backend.core.patient_phone import (
    PATIENT_PHONE_ERROR,
    PATIENT_PHONE_PATTERN,
    is_valid_patient_phone,
)


class PatientBase(BaseModel):
    name: str = Field(min_length=3, max_length=100)
    birth_date: date
    phone: str
    address: str = Field(min_length=3, max_length=250)


class PatientCreate(PatientBase):
    phone: str = Field(
        min_length=12,
        max_length=13,
        pattern=PATIENT_PHONE_PATTERN,
        description="12 atau 13 digit angka, diawali 08.",
        examples=["081234567890", "0812345678901"],
    )

    @field_validator("phone", mode="before")
    @classmethod
    def validate_phone(cls, value):
        if not is_valid_patient_phone(value):
            raise ValueError(PATIENT_PHONE_ERROR)
        return value


class PatientResponse(PatientBase):
    # Old stored numbers remain readable; the stricter format applies to writes.
    id: int
    model_config = ConfigDict(from_attributes=True)
