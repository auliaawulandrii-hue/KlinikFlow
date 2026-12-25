
from datetime import datetime

from pydantic import BaseModel, Field, ConfigDict


class VisitCreate(BaseModel):
    registration_id: int = Field(gt=0)

    diagnosis: str = Field(
        min_length=3,
        max_length=5000
    )

    treatment: str = Field(
        min_length=3,
        max_length=5000
    )

    notes: str | None = Field(
        default=None,
        max_length=5000
    )


class VisitResponse(BaseModel):
    id: int
    registration_id: int
    diagnosis: str
    treatment: str
    notes: str | None
    visit_time: datetime

    model_config = ConfigDict(
        from_attributes=True
    )


class VisitUpdate(BaseModel):
    diagnosis: str | None = Field(
        default=None,
        min_length=3,
        max_length=5000
    )

    treatment: str | None = Field(
        default=None,
        min_length=3,
        max_length=5000
    )

    notes: str | None = Field(
        default=None,
        max_length=5000
    )
