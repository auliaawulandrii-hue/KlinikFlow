
from datetime import date, time

from pydantic import BaseModel, Field, ConfigDict, model_validator


class ScheduleCreate(BaseModel):
    doctor_id: int = Field(gt=0)
    practice_date: date
    start_time: time
    end_time: time
    quota: int = Field(default=20, gt=0)

    @model_validator(mode="after")
    def validate_schedule(self):
        if self.end_time <= self.start_time:
            raise ValueError(
                "Jam selesai harus lebih besar dari jam mulai"
            )

        return self


class ScheduleResponse(BaseModel):
    id: int
    doctor_id: int
    practice_date: date
    start_time: time
    end_time: time
    quota: int

    model_config = ConfigDict(
        from_attributes=True
    )
