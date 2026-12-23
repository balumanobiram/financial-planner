"""Manual entries: a fixed one-line format you send to /ingest yourself, for spends your bank
doesn't text about (e.g. under ₹500). A valid one is booked straight away — no inbox approval.

    PLN <amount> [spent|got] via <account or card> [at <merchant>] [cat <category>]
        [split <person> [amount], <person> [amount] …] [on <DD-MM | DD-MM-YYYY>]

    PLN 120 via 4356 at Chai Point cat Food
    PLN 480 via 2039 at Dominos split Kums, Arjun          ← equal three ways (you + 2)
    PLN 300 via Salary at Swiggy split Kums 200             ← Kums owes 200, you 100
    PLN 250 got via 4356 from Dad                           ← money in
    PLN 90 via 2039 at Metro on 21-12

Rules: keywords are whole words, any order after the amount; `via` is required (last 4 digits,
or the account nickname / card name). People and categories must already exist (names, any
case). Split names without an amount share what's left equally with you; you keep any odd paisa.

This module only reads the text (pure functions, no database). Matching names to rows and
booking happen in sms_inbox.process_manual.
"""

import re
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal, InvalidOperation

MARKER = re.compile(r"^\s*#?PLN\b", re.IGNORECASE)
KEYWORDS = ("via", "at", "from", "cat", "split", "on")
_KEYWORD = re.compile(rf"\b({'|'.join(KEYWORDS)})\b", re.IGNORECASE)
_AMOUNT = re.compile(r"^(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d{1,2})?)$", re.IGNORECASE)
_SPLIT_ITEM = re.compile(r"^(.*?)(?:\s+(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d{1,2})?))?$", re.IGNORECASE)
_DATE = re.compile(r"^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{2}|\d{4}))?$")
MAX_AMOUNT = Decimal("9999999999.99")
CENT = Decimal("0.01")


class ManualEntryError(ValueError):
    """The text starts with PLN but doesn't follow the format; the message says what to fix."""


@dataclass(frozen=True)
class SplitWith:
    name: str
    amount: Decimal | None  # None → equal share of what's left


@dataclass(frozen=True)
class ManualEntry:
    amount: Decimal
    is_debit: bool
    via: str
    merchant: str | None = None
    category: str | None = None
    split: tuple[SplitWith, ...] = field(default_factory=tuple)
    on: tuple[int, int, int | None] | None = None  # (day, month, year or None)


def is_manual(text: str) -> bool:
    return bool(MARKER.match(text))


def _money(raw: str, what: str) -> Decimal:
    try:
        value = Decimal(raw.replace(",", "")).quantize(CENT)
    except InvalidOperation:
        raise ManualEntryError(f"{what} '{raw}' isn't a number") from None
    if value <= 0 or value > MAX_AMOUNT:
        raise ManualEntryError(f"{what} must be more than 0")
    return value


def _segments(body: str) -> tuple[str, dict[str, str]]:
    """'120 via 4356 at Cafe on the Mall' → ('120', {'via': '4356', 'at': 'Cafe on the Mall'}).
    A keyword that repeats, or an 'on' that isn't followed by a date, is part of the text before it."""
    head_end = None
    parts: list[tuple[str, int, int]] = []  # (keyword, keyword start, value start)
    for match in _KEYWORD.finditer(body):
        parts.append((match.group(1).lower(), match.start(), match.end()))
    if parts:
        head_end = parts[0][1]
    head = body[:head_end].strip() if head_end is not None else body.strip()

    found: dict[str, str] = {}
    order: list[str] = []
    for i, (word, _start, value_start) in enumerate(parts):
        value_end = parts[i + 1][1] if i + 1 < len(parts) else len(body)
        value = body[value_start:value_end].strip()
        is_date = word == "on" and bool(_DATE.match(value))
        if word in found or (word == "on" and not is_date):
            if not order:
                raise ManualEntryError(f"'{word}' is in the wrong place")
            prev = order[-1]
            found[prev] = f"{found[prev]} {body[_start:value_end].strip()}".strip()
            continue
        found[word] = value
        order.append(word)
    return head, found


def parse_manual(text: str) -> ManualEntry:
    """Read one manual entry, or raise ManualEntryError saying exactly what's wrong."""
    first_line = text.strip().splitlines()[0] if text.strip() else ""
    body = MARKER.sub("", first_line, count=1).strip()
    head, seg = _segments(body)

    words = head.split()
    direction = [w for w in words if w.lower() in ("spent", "paid", "got", "received")]
    amounts = [w for w in words if w.lower() not in ("spent", "paid", "got", "received")]
    if len(amounts) != 1 or not _AMOUNT.match(amounts[0]):
        raise ManualEntryError("Start with the amount, e.g. 'PLN 120 via 4356'")
    amount = _money(_AMOUNT.match(amounts[0]).group(1), "Amount")  # type: ignore[union-attr]
    is_debit = not (direction and direction[0].lower() in ("got", "received"))

    via = seg.get("via", "").strip()
    if not via:
        raise ManualEntryError("Say which account or card with 'via', e.g. 'via 4356' or 'via Salary'")

    merchant = (seg.get("at") or seg.get("from") or "").strip() or None
    category = (seg.get("cat") or "").strip() or None

    split: list[SplitWith] = []
    if "split" in seg:
        if not is_debit:
            raise ManualEntryError("Only money you spent can be split")
        for item in [p.strip() for p in seg["split"].split(",") if p.strip()]:
            m = _SPLIT_ITEM.match(item)
            name = (m.group(1) if m else item).strip()
            if not name:
                raise ManualEntryError(f"Split item '{item}' needs a person's name")
            split.append(SplitWith(name=name, amount=_money(m.group(2), f"{name}'s share") if m and m.group(2) else None))
        if not split:
            raise ManualEntryError("After 'split', list people, e.g. 'split Kums, Arjun 50'")
        names = [s.name.lower() for s in split]
        if len(names) != len(set(names)):
            raise ManualEntryError("Each person can appear in a split only once")

    on = None
    if "on" in seg:
        m = _DATE.match(seg["on"])
        assert m  # _segments only keeps 'on' when it's a date
        year = int(m.group(3)) if m.group(3) else None
        on = (int(m.group(1)), int(m.group(2)), (year + 2000 if year is not None and year < 100 else year))

    return ManualEntry(amount=amount, is_debit=is_debit, via=via, merchant=merchant, category=category, split=tuple(split), on=on)


def resolve_date(on: tuple[int, int, int | None] | None, today: date) -> date | None:
    """DD-MM without a year = the most recent such day (never in the future)."""
    if on is None:
        return None
    day, month, year = on
    try:
        if year is not None:
            result = date(year, month, day)
        else:
            result = date(today.year, month, day)
            if result > today:
                result = date(today.year - 1, month, day)
    except ValueError:
        raise ManualEntryError(f"'{day:02d}-{month:02d}' isn't a real date") from None
    if result > today:
        raise ManualEntryError("The date can't be in the future")
    return result


def share_amounts(total: Decimal, split: tuple[SplitWith, ...]) -> list[Decimal]:
    """Fixed amounts as given; the rest is shared equally between you and the people without one."""
    fixed = sum((s.amount for s in split if s.amount is not None), Decimal(0))
    if fixed > total:
        raise ManualEntryError(f"The split adds up to more than {total}")
    equal = [s for s in split if s.amount is None]
    each = ((total - fixed) / (len(equal) + 1)).quantize(CENT, rounding="ROUND_DOWN") if equal else Decimal(0)
    return [s.amount if s.amount is not None else each for s in split]
