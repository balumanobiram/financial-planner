import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import BaseEntity, Money


class PersonAdjustment(BaseEntity):
    """A "set what they owe to ₹X" correction from Catch up, when you've lost track of
    splits and paybacks. No money moves, so it isn't a transaction (those always belong to an
    account or a card).

    amount > 0 → they owe you more;  amount < 0 → they owe you less.
    outstanding = shares − settlements + SUM(adjustments).
    """

    __tablename__ = "person_adjustments"
    __table_args__ = (
        CheckConstraint("amount <> 0", name="amount_nonzero"),
        Index("ix_person_adjustments_person_id_occurred_at", "person_id", "occurred_at"),
    )

    person_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("people.id", ondelete="RESTRICT"))
    amount: Mapped[Money]
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    note: Mapped[str | None] = mapped_column(String(200))
