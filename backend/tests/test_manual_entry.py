"""Manual entries ("PLN 120 via 1234 at Chai Point") — the format, then end to end via /ingest."""

from datetime import date
from decimal import Decimal as D
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.services.manual_entry import ManualEntryError, SplitWith, is_manual, parse_manual, resolve_date, share_amounts
from tests.test_inbox_api import api, balance, ok, world  # noqa: F401  (fixtures)


class TestFormat:
    def test_full_line(self) -> None:
        e = parse_manual("PLN 120 via 4356 at Chai Point cat Food")
        assert (e.amount, e.is_debit, e.via, e.merchant, e.category) == (D("120.00"), True, "4356", "Chai Point", "Food")

    def test_money_in_rupee_sign_commas_and_names(self) -> None:
        e = parse_manual("#pln ₹1,250.50 got via HDFC Salary from Dad")
        assert (e.amount, e.is_debit, e.via, e.merchant) == (D("1250.50"), False, "HDFC Salary", "Dad")

    def test_keyword_words_inside_a_name_stay_in_the_name(self) -> None:
        e = parse_manual("PLN 90 via 2039 at Food on Wheels on 21-12")
        assert e.merchant == "Food on Wheels" and e.on == (21, 12, None)

    def test_split_items(self) -> None:
        e = parse_manual("PLN 300 via 4356 split Kums 200, Arjun")
        assert e.split == (SplitWith("Kums", D("200.00")), SplitWith("Arjun", None))

    @pytest.mark.parametrize(
        ("text", "message"),
        [
            ("PLN via 4356", "Start with the amount"),
            ("PLN 100", "'via'"),
            ("PLN 0 via 4356", "more than 0"),
            ("PLN 100 got via 4356 split Kums", "Only money you spent"),
            ("PLN 100 via 4356 split Kums, kums", "only once"),
        ],
    )
    def test_errors_say_what_to_fix(self, text: str, message: str) -> None:
        with pytest.raises(ManualEntryError, match=message):
            parse_manual(text)

    def test_only_pln_at_the_start_is_manual(self) -> None:
        assert is_manual("PLN 1 via 1234") and is_manual("  #PLN 1 via 1234")
        assert not is_manual("Rs 500 debited from A/c XX1234 (PLN ref)")

    def test_equal_split_you_keep_the_odd_paisa(self) -> None:
        assert share_amounts(D("100.00"), (SplitWith("A", None), SplitWith("B", None))) == [D("33.33"), D("33.33")]
        assert share_amounts(D("300.00"), (SplitWith("A", D("200.00")), SplitWith("B", None))) == [D("200.00"), D("50.00")]
        with pytest.raises(ManualEntryError, match="more than"):
            share_amounts(D("100.00"), (SplitWith("A", D("150.00")),))

    def test_date_without_year_is_the_most_recent_one(self) -> None:
        today = date(2026, 12, 24)
        assert resolve_date((21, 12, None), today) == date(2026, 12, 21)
        assert resolve_date((28, 12, None), today) == date(2025, 12, 28)
        with pytest.raises(ManualEntryError, match="future"):
            resolve_date((28, 12, 2026), today)
        with pytest.raises(ManualEntryError, match="real date"):
            resolve_date((31, 2, None), today)


def send(api: TestClient, text: str, at: str = "2026-11-20T21:00:00+05:30") -> None:
    ok(api.post("/ingest", json={"text": text, "sender": "Shortcut", "received_at": at}))


def find(api: TestClient, status: str, text: str) -> dict[str, Any] | None:
    return next((i for i in ok(api.get(f"/inbox?status={status}"))["items"] if i["text"] == text), None)


class TestBookedStraightAway:
    def test_spend_on_account_is_booked_without_approval(self, api: TestClient, world: dict[str, Any]) -> None:
        text = "PLN 120 via 1234 at Chai Point cat Food"
        send(api, text)

        assert find(api, "pending", text) is None
        assert find(api, "approved", text) is not None
        assert balance(api, world["account"]["id"]) == "9880.00"
        [txn] = ok(api.get("/transactions?q=Chai"))["items"]
        assert txn["category"]["name"] == "Food" and txn["tags"] == ["manual"]

    def test_card_by_name_with_equal_split(self, api: TestClient, world: dict[str, Any]) -> None:
        send(api, "PLN 300 via Axis Ace at Dominos split Ravi, Asha")

        assert ok(api.get(f"/cards/{world['card']['id']}"))["outstanding"] == "300.00"
        assert ok(api.get(f"/people/{world['ravi']['id']}"))["totals"]["outstanding"] == "100.00"
        assert ok(api.get(f"/people/{world['asha']['id']}"))["totals"]["outstanding"] == "100.00"

    def test_money_in_to_account_is_income(self, api: TestClient, world: dict[str, Any]) -> None:
        send(api, "PLN 250 got via Main from Dad")
        assert balance(api, world["account"]["id"]) == "10250.00"


class TestUnclearGoesToTheInbox:
    @pytest.mark.parametrize(
        ("text", "note"),
        [
            ("PLN 50 via 5555 at Tea", "No account or card matches '5555'"),
            ("PLN 50 via 1234 at Tea cat Nope", "No category called 'Nope'"),
            ("PLN 50 via 1234 split Zed", "No person called 'Zed'"),
            ("PLN 50 via 1234 split Ravi 80", "adds up to more than"),
            ("PLN fifty via 1234", "Start with the amount"),
        ],
    )
    def test_waits_for_review_with_the_reason(self, api: TestClient, world: dict[str, Any], text: str, note: str) -> None:
        send(api, text)
        item = find(api, "pending", text)
        assert item is not None and item["needs_review"] is True
        assert note in item["note"] and item["note"].startswith("Manual entry:")
        assert balance(api, world["account"]["id"]) == "10000.00"

    def test_a_likely_duplicate_is_held_back(self, api: TestClient, world: dict[str, Any]) -> None:
        send(api, "PLN 75 via 1234 at Tea", "2026-11-20T21:00:00+05:30")
        send(api, "PLN 75 via 1234 at Tea stall", "2026-11-20T21:03:00+05:30")
        assert balance(api, world["account"]["id"]) == "9925.00"
        assert find(api, "pending", "PLN 75 via 1234 at Tea stall") is not None
