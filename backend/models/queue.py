
from datetime import datetime

from sqlalchemy import (
    ForeignKey,
    String,
    DateTime,
    Integer
)

from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database.base import Base


class Queue(Base):
    __tablename__ = "queues"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    registration_id: Mapped[int] = mapped_column(
        ForeignKey("registrations.id"),
        unique=True,
        nullable=False
    )

    queue_number: Mapped[int] = mapped_column(
        Integer,
        nullable=False
    )

    status: Mapped[str] = mapped_column(
        String(30),
        default="waiting",
        nullable=False
    )

    called_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True
    )

    registration = relationship(
        "Registration",
        back_populates="queue"
    )
