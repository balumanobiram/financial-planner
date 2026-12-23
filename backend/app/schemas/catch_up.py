import uuid
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.schemas.common import MoneyAmount

Target = Literal["account", "card", "person"]
# spending: a gap where money went OUT is recorded as an "Untracked spending" expense (and money
#           IN to a bank account as "Untracked income"), so reports and the week chart include it.
# balance:  only the balance changes (an adjustment that reports ignore). People are always this.
Mode = Literal["spending", "balance"]


class CatchUpLine(BaseModel):
    target: Target
    id: uuid.UUID
    actual: MoneyAmount = Field(
        description="What it really is now: bank balance / card outstanding (what you owe) / what the person owes you"
    )
    mode: Mode = "balance"


class CatchUpRequest(BaseModel):
    items: list[CatchUpLine] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def _no_duplicates(self) -> "CatchUpRequest":
        keys = [(i.target, i.id) for i in self.items]
        if len(keys) != len(set(keys)):
            raise ValueError("Each account, card or person can appear only once")
        return self


class CatchUpResult(BaseModel):
    target: Target
    id: uuid.UUID
    name: str
    before: Decimal = Field(description="The figure in the app before catching up")
    after: Decimal
    difference: Decimal = Field(description="after − before (for a card: more owed is positive)")
    recorded_as: Literal["none", "expense", "income", "adjustment"]
    transaction_id: uuid.UUID | None = None
    adjustment_id: uuid.UUID | None = None


class CatchUpResponse(BaseModel):
    results: list[CatchUpResult]
    changed: int = Field(description="How many items needed an entry")
