"""Catch up end to end (Neon dev, rolled back): set balances to the real figures in one go."""

from typing import Any

from fastapi.testclient import TestClient

from tests.test_people_api import account, api, balance, card, person, post, totals  # noqa: F401  (fixtures)


def catch_up(api: TestClient, *items: dict[str, Any], expected: int = 200) -> dict[str, Any]:
    response = api.post("/catch-up", json={"items": list(items)})
    assert response.status_code == expected, response.text
    return response.json()


def outstanding(api: TestClient, card_id: str) -> str:
    return api.get(f"/cards/{card_id}").json()["outstanding"]


def txn(api: TestClient, txn_id: str) -> dict[str, Any]:
    return api.get(f"/transactions/{txn_id}").json()


class TestAccounts:
    def test_spending_mode_records_money_out_as_untracked_expense(self, api: TestClient, account: dict[str, Any]) -> None:
        body = catch_up(api, {"target": "account", "id": account["id"], "actual": "8750.00", "mode": "spending"})

        [r] = body["results"]
        assert (r["before"], r["after"], r["difference"], r["recorded_as"]) == ("10000.00", "8750.00", "-1250.00", "expense")
        assert body["changed"] == 1
        assert balance(api, account["id"]) == "8750.00"
        t = txn(api, r["transaction_id"])
        assert t["type"] == "expense" and t["amount"] == "-1250.00" and "Untracked spending" in t["description"]

    def test_spending_mode_records_money_in_as_untracked_income(self, api: TestClient, account: dict[str, Any]) -> None:
        [r] = catch_up(api, {"target": "account", "id": account["id"], "actual": "10500.00", "mode": "spending"})["results"]
        assert r["recorded_as"] == "income"
        assert txn(api, r["transaction_id"])["amount"] == "500.00"

    def test_balance_mode_is_a_plain_adjustment(self, api: TestClient, account: dict[str, Any]) -> None:
        [r] = catch_up(api, {"target": "account", "id": account["id"], "actual": "9000.00", "mode": "balance"})["results"]
        assert r["recorded_as"] == "adjustment"
        assert txn(api, r["transaction_id"])["type"] == "adjustment"
        assert balance(api, account["id"]) == "9000.00"

    def test_already_in_sync_records_nothing(self, api: TestClient, account: dict[str, Any]) -> None:
        body = catch_up(api, {"target": "account", "id": account["id"], "actual": "10000.00", "mode": "spending"})
        assert body["changed"] == 0 and body["results"][0]["recorded_as"] == "none"
        assert body["results"][0]["transaction_id"] is None


class TestCards:
    def test_owing_more_in_spending_mode_is_untracked_spend_on_the_card(self, api: TestClient, card: dict[str, Any]) -> None:
        [r] = catch_up(api, {"target": "card", "id": card["id"], "actual": "3200.00", "mode": "spending"})["results"]
        assert (r["before"], r["difference"], r["recorded_as"]) == ("0.00", "3200.00", "expense")
        assert outstanding(api, card["id"]) == "3200.00"
        assert txn(api, r["transaction_id"])["amount"] == "-3200.00"

    def test_owing_less_is_never_income(self, api: TestClient, card: dict[str, Any]) -> None:
        catch_up(api, {"target": "card", "id": card["id"], "actual": "3200.00", "mode": "spending"})
        [r] = catch_up(api, {"target": "card", "id": card["id"], "actual": "1000.00", "mode": "spending"})["results"]
        assert (r["difference"], r["recorded_as"]) == ("-2200.00", "adjustment")
        assert outstanding(api, card["id"]) == "1000.00"


class TestPeople:
    def test_sets_what_they_owe_and_shows_in_history(self, api: TestClient, card: dict[str, Any]) -> None:
        arjun = person(api, "Arjun")
        post(api, "/shared-expenses", {"card_id": card["id"], "amount": "1800.00",
                                       "shares": [{"person_id": arjun["id"], "amount": "600.00"}]})

        [r] = catch_up(api, {"target": "person", "id": arjun["id"], "actual": "250.00"})["results"]

        assert (r["before"], r["difference"], r["recorded_as"]) == ("600.00", "-350.00", "adjustment")
        t = totals(api, arjun["id"])
        assert t["outstanding"] == "250.00" and t["adjusted_total"] == "-350.00"
        history = api.get(f"/people/{arjun['id']}").json()["history"]
        adj = next(h for h in history if h["type"] == "adjustment")
        assert adj["amount"] == "-350.00" and adj["source"] is None and adj["adjustment_id"] == r["adjustment_id"]
        # "owes less" pays the oldest share off like a settlement would
        share = next(h for h in history if h["type"] == "shared_expense")
        assert share["status"] == "partpaid" and share["remaining"] == "250.00"

    def test_counts_in_dashboard_owed_to_me(self, api: TestClient) -> None:
        kums = person(api, "Kums")
        catch_up(api, {"target": "person", "id": kums["id"], "actual": "1500.00"})
        assert api.get("/dashboard/summary").json()["stats"]["owed_to_me"]["value"] == "1500.00"

    def test_undo_removes_the_correction(self, api: TestClient) -> None:
        kums = person(api, "Kums")
        [r] = catch_up(api, {"target": "person", "id": kums["id"], "actual": "900.00"})["results"]
        assert api.delete(f"/people/adjustments/{r['adjustment_id']}").status_code == 204
        assert totals(api, kums["id"])["outstanding"] == "0.00"
        assert api.delete(f"/people/adjustments/{r['adjustment_id']}").status_code == 404


class TestManyAtOnce:
    def test_all_lines_saved_together(self, api: TestClient, account: dict[str, Any], card: dict[str, Any]) -> None:
        kums = person(api, "Kums")
        body = catch_up(
            api,
            {"target": "account", "id": account["id"], "actual": "9500.00", "mode": "spending"},
            {"target": "card", "id": card["id"], "actual": "700.00", "mode": "spending"},
            {"target": "person", "id": kums["id"], "actual": "0.00"},
        )
        assert [r["recorded_as"] for r in body["results"]] == ["expense", "expense", "none"]
        assert body["changed"] == 2

    def test_one_bad_line_saves_nothing(self, api: TestClient, account: dict[str, Any], card: dict[str, Any]) -> None:
        post(api, f"/cards/{card['id']}/archive", {}, expected=200)
        catch_up(
            api,
            {"target": "account", "id": account["id"], "actual": "1.00", "mode": "spending"},
            {"target": "card", "id": card["id"], "actual": "5.00", "mode": "spending"},
            expected=409,
        )
        assert balance(api, account["id"]) == "10000.00"

    def test_rejects_duplicates_and_bad_amounts(self, api: TestClient, account: dict[str, Any]) -> None:
        line = {"target": "account", "id": account["id"], "actual": "1.00"}
        catch_up(api, line, line, expected=422)
        catch_up(api, {**line, "actual": "1.234"}, expected=422)
        assert api.post("/catch-up", json={"items": []}).status_code == 422
