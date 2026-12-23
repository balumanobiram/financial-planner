"""Catch up: "here's what my bank / card / friend really says" → one entry per gap.

For when you come back after a few days and can't remember every transaction. Each line
sets one balance to the real figure; the difference is recorded as:

  account, mode=spending:  money out → EXPENSE "Untracked spending", money in → INCOME "Untracked income"
  card,    mode=spending:  owe more  → EXPENSE "Untracked spending" on the card
                           owe less  → ADJUSTMENT (a forgotten payment/refund isn't income)
  account/card, mode=balance → ADJUSTMENT (only the balance moves; reports ignore it)
  person (always)          → PersonAdjustment (no money moved, so not a transaction)

Untracked expenses/income are ordinary transactions: you can later categorise, split or
delete them. Everything is dated now and applied in one DB transaction (all or nothing).
Flushes but never commits — the route owns the transaction.
"""

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy.orm import Session

from app.models import PersonAdjustment, Transaction, TransactionKind
from app.schemas.catch_up import CatchUpLine, CatchUpResult
from app.services.balances import account_balance
from app.services.errors import NotFoundError
from app.services.people import get_person, require_active, totals_for
from app.services.transactions import active_account, active_card, card_outstanding

ZERO = Decimal("0.00")

UNTRACKED_SPENDING = "Untracked spending (catch-up)"
UNTRACKED_INCOME = "Untracked income (catch-up)"


def apply_catch_up(session: Session, lines: list[CatchUpLine], now: datetime) -> list[CatchUpResult]:
    return [_apply(session, line, now) for line in lines]


def _apply(session: Session, line: CatchUpLine, now: datetime) -> CatchUpResult:
    if line.target == "account":
        return _account(session, line, now)
    if line.target == "card":
        return _card(session, line, now)
    return _person(session, line, now)


def _account(session: Session, line: CatchUpLine, now: datetime) -> CatchUpResult:
    account = active_account(session, line.id)
    before = account_balance(session, account, now)
    difference = line.actual - before
    result = CatchUpResult(
        target="account", id=account.id, name=f"{account.bank_name} · {account.nickname}",
        before=before, after=line.actual, difference=difference, recorded_as="none",
    )
    if difference == 0:
        return result
    if line.mode == "spending":
        kind = TransactionKind.EXPENSE if difference < 0 else TransactionKind.INCOME
        description = UNTRACKED_SPENDING if difference < 0 else UNTRACKED_INCOME
    else:
        kind, description = TransactionKind.ADJUSTMENT, f"Caught up to {line.actual}"
    txn = Transaction(account=account, kind=kind, amount=difference, occurred_at=now, description=description)
    session.add(txn)
    session.flush()
    return result.model_copy(update={"recorded_as": kind.value, "transaction_id": txn.id})


def _card(session: Session, line: CatchUpLine, now: datetime) -> CatchUpResult:
    card = active_card(session, line.id)
    before = card_outstanding(session, [card.id], now)[card.id]
    owe_more = line.actual - before  # > 0: you owe more than the app knows → unlogged spends
    result = CatchUpResult(
        target="card", id=card.id, name=f"{card.bank_name} · {card.card_name}",
        before=before, after=line.actual, difference=owe_more, recorded_as="none",
    )
    if owe_more == 0:
        return result
    if line.mode == "spending" and owe_more > 0:
        kind, description = TransactionKind.EXPENSE, UNTRACKED_SPENDING
    else:
        kind, description = TransactionKind.ADJUSTMENT, f"Caught up to {line.actual} owed"
    # Card rows: spending is negative, so owing more is a negative amount.
    txn = Transaction(card=card, kind=kind, amount=-owe_more, occurred_at=now, description=description)
    session.add(txn)
    session.flush()
    return result.model_copy(update={"recorded_as": kind.value, "transaction_id": txn.id})


def _person(session: Session, line: CatchUpLine, now: datetime) -> CatchUpResult:
    person = get_person(session, line.id)
    require_active(person)
    before = totals_for(session, [person.id])[person.id].outstanding
    difference = line.actual - before
    result = CatchUpResult(
        target="person", id=person.id, name=person.name,
        before=before, after=line.actual, difference=difference, recorded_as="none",
    )
    if difference == 0:
        return result
    adjustment = PersonAdjustment(person_id=person.id, amount=difference, occurred_at=now, note=f"Caught up to {line.actual}")
    session.add(adjustment)
    session.flush()
    return result.model_copy(update={"recorded_as": "adjustment", "adjustment_id": adjustment.id})


def delete_person_adjustment(session: Session, adjustment_id: uuid.UUID) -> None:
    """Undo a "set what they owe" correction."""
    adjustment = session.get(PersonAdjustment, adjustment_id)
    if adjustment is None:
        raise NotFoundError(f"Adjustment {adjustment_id} not found")
    session.delete(adjustment)
    session.flush()
