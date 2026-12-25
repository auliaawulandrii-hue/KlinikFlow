
from datetime import datetime

from sqlalchemy import (
    ForeignKey,
    Text,
    DateTime,
    func
)

from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.base import Base


class Visit(Base):
    __tablename__ = "visits"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    registration_id: Mapped[int] = mapped_column(
        ForeignKey("registrations.id"),
        unique=True,
        nullable=False
    )

    diagnosis: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    treatment: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    notes: Mapped[str | None] = mapped_column(
        Text,
        nullable=True
    )

    visit_time: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False
    )

    registration = relationship(
        "Registration",
        back_populates="visit"
    )
