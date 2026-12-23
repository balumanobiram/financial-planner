# Manual entries

Banks don't send SMS for small amounts (under ₹500). For those, send a short message yourself to
the same `/ingest` endpoint the SMS Shortcut uses. If it's valid, it's **booked straight away**;
no Inbox approval needed. It still appears under Inbox → Approved, and the transaction gets the
tag `manual`.

## The format

```
PLN <amount> [spent|got] via <account or card> [at <merchant>] [cat <category>] [split <people>] [on <date>]
```

| Part | Required | What to write |
|---|---|---|
| `PLN` | yes | Must be the first word (`#PLN` also works). This is what marks a manual entry. |
| amount | yes | `120`, `120.50`, `₹1,250`. Comes right after `PLN`. |
| `spent` / `got` | no | Money out (the default) or money in. `got` on a card is a refund. |
| `via` | yes | Last 4 digits (`via 4356`), or the account nickname / card name (`via Salary`, `via Ace`, `via Axis Ace`). |
| `at` / `from` | no | Merchant or who it's from. Becomes the description, and its learned category is used if you don't give one. |
| `cat` | no | A category name exactly as in Settings → Categories (any capitalisation). |
| `split` | no | People who owe you part of it, separated by commas. `split Kums` shares it equally between you and Kums. `split Kums 200` means Kums owes ₹200. `split Kums 200, Arjun` means Kums owes ₹200 and you and Arjun share the rest equally. Spends only. |
| `on` | no | `21-12` or `21-12-2026`. Leave it out to use the time you sent it. Without a year, it's the most recent 21 December. |

The keywords (`via at from cat split on`) can come in any order after the amount.

## Examples

```
PLN 120 via 4356 at Chai Point cat Food
PLN 480 via Ace at Dominos split Kums, Arjun
PLN 300 via Salary at Swiggy split Kums 200
PLN 90 via 2039 at Metro on 21-12
PLN 250 got via 4356 from Dad
```

## When it isn't booked

If anything is unclear, the message waits in the Inbox (flagged "Check this") with a note starting
`Manual entry:` that says what to fix. You can then approve it there by hand, as with any SMS.
That happens when:

- no account or card matches the `via` value, or more than one does;
- the category or a person doesn't exist yet (add them first; people are never created automatically);
- the split adds up to more than the amount;
- the same amount went through the same account or card within ±10 minutes (a possible duplicate).

Sending the exact same text twice within the same minute is ignored as a repeat. To log two
identical teas, add something different (e.g. `at Tea 2`) or wait a minute.

## Sending it

`/ingest` takes JSON: `{"text": "...", "sender": "Manual"}`. `received_at` is optional.

**iPhone Shortcut (recommended):** make a new Shortcut called "Log spend":

1. **Ask for Input** (Text), prompt: `PLN …`, default answer: `PLN `.
2. **Get Contents of URL**: URL `https://<your-render-app>.onrender.com/ingest`, Method `POST`,
   Request Body `JSON`, add `text` = the *Provided Input*, and `sender` = `Manual`.

Add it to the Home Screen or Back Tap. It replies `{"ok": true}` within a second, and booking
happens a moment later.

**From a terminal:**

```sh
curl -X POST https://<your-render-app>.onrender.com/ingest \
  -H 'Content-Type: application/json' \
  -d '{"text": "PLN 120 via 4356 at Chai Point cat Food", "sender": "Manual"}'
```

## Security note

`/ingest` has no password, by choice. A well-formed `PLN` message from anyone who knows the URL is
booked without review. If you ever spot an entry you didn't send, delete it in Transactions
(filter by the `manual` tag). Adding a PIN to the format later is a small change.
