
from pydantic import BaseModel, Field, ConfigDict


class DoctorCreate(BaseModel):
    user_id: int

    specialization: str = Field(
        min_length=3,
        max_length=100
    )

    license_number: str = Field(
        min_length=3,
        max_length=50
    )


class DoctorResponse(BaseModel):
    id: int
    user_id: int
    specialization: str
    license_number: str

    model_config = ConfigDict(
        from_attributes=True
    )