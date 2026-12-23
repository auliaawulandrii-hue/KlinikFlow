from datetime import date, datetime

from sqlalchemy import (
    String,
    Date,
    DateTime,
    func
)

from sqlalchemy.orm import Mapped, mapped_column

from backend.database.base import Base


class Patient(Base):

    __tablename__ = "patients"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    name: Mapped[str] = mapped_column(
        String(100),
        nullable=False
    )

    birth_date: Mapped[date] = mapped_column(
        Date,
        nullable=False
    )

    phone: Mapped[str] = mapped_column(
        String(16),
        nullable=False
    )

    address: Mapped[str] = mapped_column(
        String(250),
        nullable=False
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False
    )