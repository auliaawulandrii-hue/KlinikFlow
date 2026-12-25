
from datetime import date, time

from sqlalchemy import ForeignKey, Date, Time, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.base import Base


class Schedule(Base):
    __tablename__ = "schedules"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    doctor_id: Mapped[int] = mapped_column(
        ForeignKey("doctors.id"),
        nullable=False
    )

    practice_date: Mapped[date] = mapped_column(
        Date,
        nullable=False
    )

    start_time: Mapped[time] = mapped_column(
        Time,
        nullable=False
    )

    end_time: Mapped[time] = mapped_column(
        Time,
        nullable=False
    )

    quota: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=20
    )

    doctor = relationship(
        "Doctor",
        back_populates="schedules"
    )

    registrations = relationship(
        "Registration",
        back_populates="schedule"
    )