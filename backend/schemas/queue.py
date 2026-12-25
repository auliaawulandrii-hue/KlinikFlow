
from datetime import datetime

from typing import Literal

from pydantic import BaseModel, Field, ConfigDict


class QueueCreate(BaseModel):
    registration_id: int = Field(gt=0)


class QueueStatusUpdate(BaseModel):
    status: Literal[
        "waiting",
        "called",
        "completed"
    ]


class QueueResponse(BaseModel):
    id: int
    registration_id: int
    queue_number: int
    status: str
    called_at: datetime | None

    model_config = ConfigDict(
        from_attributes=True
    )
