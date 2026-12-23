"""SMS inbox: store what the iPhone sends (fast), then parse, match and flag it (in the background).

/ingest must answer quickly (Render free tier, a phone waiting), so the request only does the
cheap things: drop OTPs, mask card numbers, skip exact repeats, insert. Everything else runs
after the response. Nothing here writes transactions — approving does (see the inbox service) — except a valid
manual entry ("PLN 120 via 4356 …", see manual_entry.py), which is booked straight away.
SMS text is never logged.
"""

import hashlib
import logging
import uuid
from collections.abc import Callable
from contextlib import AbstractContextManager
from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.core.time import IST, start_of_day_ist, today_ist
from app.models import BankAccount, Category, CreditCard, MerchantRule, Person, SmsMessage, SmsStatus, Transaction, TransactionKind
from app.services import sms_parser
from app.services.errors import DomainError
from app.services.manual_entry import ManualEntry, ManualEntryError, is_manual, parse_manual, resolve_date, share_amounts
from app.services.sms_parser import Direction, ParsedSms

log = logging.getLogger(__name__)

DUPLICATE_WINDOW = timedelta(minutes=10)
SessionFactory = Callable[[], AbstractContextManager[Session]]


def text_hash(text: str, received_at: datetime) -> str:
    """Same text in the same minute = the same SMS (the Shortcut fired twice)."""
    minute = received_at.astimezone(IST).strftime("%Y-%m-%dT%H:%M")
    return hashlib.sha256(f"{minute}|{text}".encode()).hexdigest()


def store(session: Session, *, text: str, sender: str, received_at: datetime) -> uuid.UUID | None:
    """Save a raw SMS. None when nothing was stored (an OTP, or an exact repeat)."""
    if sms_parser.is_otp(text):
        return None
    masked = sms_parser.mask_card_numbers(text)
    return session.scalar(
        insert(SmsMessage)
        .values(id=uuid.uuid4(), sender=sender, text=masked, received_at=received_at, text_hash=text_hash(masked, received_at))
        .on_conflict_do_nothing(index_elements=[SmsMessage.text_hash])
        .returning(SmsMessage.id)
    )


def merchant_key(merchant: str | None) -> str | None:
    return " ".join(merchant.lower().split())[:100] if merchant else None


# ---- Background processing ---------------------------------------------------------------


def process_safely(session_factory: SessionFactory, sms_id: uuid.UUID) -> None:
    """Background-task entry point: one failure must not crash the worker or log SMS text."""
    try:
        with session_factory() as session:
            process(session, sms_id)
            session.commit()
    except Exception as exc:  # noqa: BLE001 — anything; the SMS stays unparsed and is retried later
        log.warning("Parsing SMS %s failed: %s", sms_id, type(exc).__name__)


def process_unparsed(session: Session, limit: int = 50) -> int:
    """Parse anything the background task never got to (e.g. Render restarted mid-way)."""
    ids = list(
        session.scalars(
            select(SmsMessage.id)
            .where(SmsMessage.parsed_at.is_(None))
            .order_by(SmsMessage.received_at)
            .limit(limit)
            .with_for_update(skip_locked=True)
        )
    )
    for sms_id in ids:
        process(session, sms_id)
    return len(ids)


def process(session: Session, sms_id: uuid.UUID) -> None:
    # Lock the row; if the background task and an inbox refresh reach the same SMS at once, the
    # second one skips it instead of waiting and parsing it twice (≈ a job queue's SKIP LOCKED).
    sms = session.scalar(
        select(SmsMessage).where(SmsMessage.id == sms_id, SmsMessage.parsed_at.is_(None)).with_for_update(skip_locked=True)
    )
    if sms is None:
        return
    if is_manual(sms.text):
        process_manual(session, sms)
        return
    parsed = sms_parser.parse(sms.text, sms.sender)
    sms.parsed_at = datetime.now(UTC)

    if parsed.rejected_reason:
        sms.status, sms.note = SmsStatus.REJECTED, parsed.rejected_reason
        session.flush()
        return

    on_date = sms_parser.plausible_date(parsed.on_date, today_ist(sms.received_at))
    parsed = _match_source(session, sms, parsed)
    sms.amount = parsed.amount
    sms.is_debit = None if parsed.direction is None else parsed.direction is Direction.DEBIT
    sms.merchant = parsed.merchant
    sms.upi_ref = parsed.upi_ref
    sms.last4 = parsed.last4
    # Same day as received → keep the exact time; another day → noon IST that day.
    received_day = sms.received_at.astimezone(IST).date()
    sms.occurred_at = sms.received_at if on_date in (None, received_day) else start_of_day_ist(on_date) + timedelta(hours=12)
    sms.suggested_kind = _kind(parsed, card=sms.card_id is not None)
    sms.category_id = _suggest_category(session, parsed.merchant)

    if _is_upi_repeat(session, sms):
        sms.status, sms.note = SmsStatus.IGNORED, "Repeat of an earlier SMS (same UPI reference)"
    else:
        reasons = list(parsed.unsure or [])
        reasons += _flag_possible_duplicate(session, sms)
        sms.needs_review = bool(reasons)
        sms.note = "; ".join(reasons) or None
    session.flush()


def _match_source(session: Session, sms: SmsMessage, parsed: ParsedSms) -> ParsedSms:
    """Last 4 digits → one of your (active) accounts or cards. Ambiguous or unknown → review."""
    if parsed.last4 is None:
        return sms_parser.with_unsure(parsed, "No account or card number in the SMS")
    accounts = list(session.scalars(select(BankAccount.id).where(BankAccount.last4 == parsed.last4, BankAccount.is_archived.is_(False))))
    cards = list(session.scalars(select(CreditCard.id).where(CreditCard.last4 == parsed.last4, CreditCard.is_archived.is_(False))))
    if len(accounts) + len(cards) == 1:
        sms.account_id = accounts[0] if accounts else None
        sms.card_id = cards[0] if cards else None
        return parsed
    if not accounts and not cards:
        return sms_parser.with_unsure(parsed, f"No account or card ending {parsed.last4}")
    return sms_parser.with_unsure(parsed, f"More than one account/card ends {parsed.last4}")


def _kind(parsed: ParsedSms, *, card: bool) -> TransactionKind | None:
    if parsed.is_card_payment:
        return TransactionKind.CARD_PAYMENT
    if parsed.direction is Direction.DEBIT:
        return TransactionKind.EXPENSE
    if parsed.direction is Direction.CREDIT:
        # Money onto a credit card that isn't a bill payment is a refund: still an "expense" row (+).
        return TransactionKind.EXPENSE if card else TransactionKind.INCOME
    return None


def _suggest_category(session: Session, merchant: str | None) -> uuid.UUID | None:
    key = merchant_key(merchant)
    if key is None:
        return None
    return session.scalar(select(MerchantRule.category_id).where(MerchantRule.merchant_key == key))


def _is_upi_repeat(session: Session, sms: SmsMessage) -> bool:
    if sms.upi_ref is None:
        return False
    return (
        session.scalar(
            select(func.count())
            .select_from(SmsMessage)
            .where(SmsMessage.upi_ref == sms.upi_ref, SmsMessage.id != sms.id, SmsMessage.status != SmsStatus.REJECTED)
        )
        > 0
    )


def _flag_possible_duplicate(session: Session, sms: SmsMessage) -> list[str]:
    """Same amount, within ±10 minutes, same last 4 (or same account/card). Only ever a flag."""
    if sms.amount is None or sms.occurred_at is None:
        return []
    low, high = sms.occurred_at - DUPLICATE_WINDOW, sms.occurred_at + DUPLICATE_WINDOW
    reasons: list[str] = []
    if sms.last4:
        other = session.scalar(
            select(SmsMessage.id)
            .where(
                SmsMessage.id != sms.id,
                SmsMessage.amount == sms.amount,
                SmsMessage.last4 == sms.last4,
                SmsMessage.occurred_at.between(low, high),
                SmsMessage.status.in_([SmsStatus.PENDING, SmsStatus.APPROVED]),
            )
            .limit(1)
        )
        if other:
            sms.duplicate_of_sms_id = other
            reasons.append("Possible duplicate of another SMS")
    if sms.account_id or sms.card_id:
        source = Transaction.account_id == sms.account_id if sms.account_id else Transaction.card_id == sms.card_id
        txn = session.scalar(
            select(Transaction.id)
            .where(source, func.abs(Transaction.amount) == sms.amount, Transaction.occurred_at.between(low, high))
            .limit(1)
        )
        if txn:
            sms.duplicate_of_transaction_id = txn
            reasons.append("Possible duplicate of a transaction you already have")
    return reasons


# ---- Manual entries ("PLN 120 via 4356 at Chai Point") ------------------------------------


def process_manual(session: Session, sms: SmsMessage) -> None:
    """Book a manual entry straight away. Anything unclear (unknown card, person, category, a split
    that doesn't add up, a possible duplicate) leaves it in the inbox with a note saying why."""
    from app.schemas.inbox import ApproveSimple  # here, not at the top: sms_review imports this module
    from app.services import sms_review

    now = datetime.now(UTC)
    sms.parsed_at = now
    sms.suggested_kind = None
    try:
        entry = parse_manual(sms.text)
        sms.amount, sms.is_debit, sms.merchant = entry.amount, entry.is_debit, entry.merchant
        on = resolve_date(entry.on, today_ist(now))
        sms.account_id, sms.card_id = _manual_source(session, entry.via)
        sms.occurred_at = sms.received_at if on is None else start_of_day_ist(on) + timedelta(hours=12)
        card = sms.card_id is not None
        sms.suggested_kind = TransactionKind.EXPENSE if (entry.is_debit or card) else TransactionKind.INCOME
        sms.category_id = _manual_category(session, entry.category) if entry.category else _suggest_category(session, entry.merchant)
        shares = _manual_shares(session, entry)
    except ManualEntryError as exc:
        _needs_review(sms, str(exc))
        session.flush()
        return

    if reasons := _flag_possible_duplicate(session, sms):
        _needs_review(sms, "; ".join(reasons))
        session.flush()
        return

    body = ApproveSimple.model_validate(
        {
            "as": sms.suggested_kind.value,
            "source": {"account_id": sms.account_id} if sms.account_id else {"card_id": sms.card_id},
            "direction": "debit" if entry.is_debit else "credit",
            "amount": entry.amount,
            "occurred_on": on,
            "description": entry.merchant,
            "category_id": sms.category_id,
            "shares": shares,
            "tags": ["manual"],
        }
    )
    try:
        with session.begin_nested():  # a SAVEPOINT: if booking fails, the SMS still saves as "needs review"
            sms_review.approve(session, sms, body, today_ist(now), now)
    except DomainError as exc:
        _needs_review(sms, str(exc))
    session.flush()


def _needs_review(sms: SmsMessage, reason: str) -> None:
    sms.status, sms.needs_review, sms.note = SmsStatus.PENDING, True, f"Manual entry: {reason}"


def _norm(value: str) -> str:
    return " ".join(value.lower().split())


def _manual_source(session: Session, via: str) -> tuple[uuid.UUID | None, uuid.UUID | None]:
    """'4356' → last 4 digits; otherwise the account nickname / card name, with or without the bank."""
    key = _norm(via)
    accounts = session.scalars(select(BankAccount).where(BankAccount.is_archived.is_(False))).all()
    cards = session.scalars(select(CreditCard).where(CreditCard.is_archived.is_(False))).all()
    if key.isdigit() and len(key) == 4:
        hits = [(a.id, None) for a in accounts if a.last4 == key] + [(None, c.id) for c in cards if c.last4 == key]
    else:
        hits = [(a.id, None) for a in accounts if _names_match(key, a.bank_name, a.nickname)]
        hits += [(None, c.id) for c in cards if _names_match(key, c.bank_name, c.card_name)]
    if not hits:
        raise ManualEntryError(f"No account or card matches '{via}'")
    if len(hits) > 1:
        raise ManualEntryError(f"More than one account/card matches '{via}' — use the other identifier")
    return hits[0]


def _names_match(key: str, bank: str, name: str) -> bool:
    """'Ace', 'Axis Bank Ace' and 'Axis Ace' all mean the Ace card from Axis Bank."""
    name_n, bank_n = _norm(name), _norm(bank)
    if key == name_n:
        return True
    if not key.endswith(f" {name_n}"):
        return False
    prefix = key[: -len(name_n) - 1]
    return bank_n == prefix or bank_n.startswith(f"{prefix} ")


def _manual_category(session: Session, name: str) -> uuid.UUID:
    category = session.scalar(select(Category).where(func.lower(Category.name) == _norm(name)))
    if category is None or category.is_archived:
        raise ManualEntryError(f"No category called '{name}'")
    return category.id


def _manual_shares(session: Session, entry: ManualEntry) -> list[dict[str, object]]:
    if not entry.split:
        return []
    people = {_norm(p.name): p for p in session.scalars(select(Person).where(Person.is_archived.is_(False)))}
    shares = []
    for item, amount in zip(entry.split, share_amounts(entry.amount, entry.split), strict=True):
        person = people.get(_norm(item.name))
        if person is None:
            raise ManualEntryError(f"No person called '{item.name}' — add them on the People page first")
        if amount <= 0:
            raise ManualEntryError(f"{item.name}'s share would be ₹0")
        shares.append({"person_id": person.id, "amount": amount})
    return shares
