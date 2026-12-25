
from datetime import datetime

from sqlalchemy import (
    ForeignKey,
    DateTime,
    String,
    Text,
    func
)

from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.base import Base


class Registration(Base):
    __tablename__ = "registrations"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    patient_id: Mapped[int] = mapped_column(
        ForeignKey("patients.id"),
        nullable=False
    )

    schedule_id: Mapped[int] = mapped_column(
        ForeignKey("schedules.id"),
        nullable=False
    )

    registration_time: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    complaint: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    status: Mapped[str] = mapped_column(
        String(30),
        default="registered",
        nullable=False
    )

    patient = relationship("Patient")

    schedule = relationship(
        "Schedule",
        back_populates="registrations"
    )

    queue = relationship(
        "Queue",
        back_populates="registration",
        uselist=False
    )

    visit = relationship(
        "Visit",
        back_populates="registration",
        uselist=False
    )