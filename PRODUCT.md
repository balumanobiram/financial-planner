# Product

## Platform

web

## Users

Today the only user is the owner: one person in India managing their own money in rupees (INR) across several bank accounts and credit cards. They use the app mostly on a phone for quick checks and for approving transactions captured from SMS, and on a laptop for longer reviews, statement imports and monthly reports.

The app may later have other users or become a product. Design choices should not assume one user forever (for example, no hard-coded personal labels), but nothing multi-user is built or promised yet.

## Product Purpose

A personal finance planner that gives one complete, trustworthy picture of where the money went, what is due, who owes what, and where the next salary should go. Success means every transaction is captured with little effort, no credit card due date is missed, balances with friends stay clear, and each month's salary has a plan.

Four jobs, all core:
1. **Know where money went:** capture every transaction (SMS inbox, statement import, quick add) and see it by category, week, month and report.
2. **Never miss a card due:** credit card statements, due dates and amounts, plus balances across bank accounts.
3. **Settle up with people:** split any transaction with several people for any amounts, track who owes whom, and record payments.
4. **Plan the salary:** a monthly plan for where the salary should go. It is only a plan and never changes accounts, transactions or reports.

## Positioning

The app is built around Indian banking reality. Bank, UPI and card SMS flow into an inbox, are parsed by keyword rules (no AI), and become transactions only after the user approves them. Statements can be imported with saved column mappings. Splits can be added to any transaction, old or new. Amounts are stored in paise and shown in INR formatting.

## Operating Context

- **Phone, on the go:** check balances and dues, approve the SMS inbox, quick-add a transaction, split a bill. One-handed and short sessions; the bottom nav is the main navigation.
- **Laptop, sitting down:** reconcile accounts, import statements, review the dashboard, Reports and Plan. The sidebar is the main navigation.
- **Month end:** finished months get a report snapshot (with a PDF export). Approving a transaction into a finished month rebuilds that month's report automatically.
- SMS arrive through a public `/ingest` endpoint fed from the phone.

## Capabilities and Constraints

- Sections: Dashboard, Inbox (SMS), Accounts (with reconcile), Cards, People (with person detail and settle-up), Transactions (with splits and edit), Plan, Reports, Import, Settings. `/styleguide` holds the living component reference.
- Stack: React 19 + Vite + Tailwind 4 + React Router + TanStack Query + Recharts on the frontend (Vercel); FastAPI + SQLAlchemy/Alembic on Postgres (Neon) on the backend (Render).
- Single login today (username plus password hash in the environment).
- Terminology: "Inbox" (pending SMS), "approve", "split", "settle up", "reconcile", "Plan", "line" (a plan item), "archived".
- Pending SMS stay in a separate staging table and never sit in `transactions` until approved.
- Bank-specific SMS parsers will only be added from real, masked samples; formats are never guessed.
- **Open requirement: privacy on screen.** Balances and amounts may be seen by people nearby (phone in public, screen sharing). A way to hide amounts is wanted but does not exist yet.
- **Undecided: product name.** "Planner" (set in `frontend/src/config.ts`) is a working name and not a commitment.

## Brand Commitments

- **Blue palette is binding.** The UI is blue-based (navy sidebar, royal blue primary, sky accents), replacing the green in the original brief and `docs/design-reference.png`. Never bring back green brand colours. Red (overdue or negative) and amber (due soon) keep their meaning.
- **Visual style is "clay"** (adopted December 2026 from the uupm.cc educational-platform demo, in blue): thick navy outlines, hard offset shadows, rounded 24px panels, pastel blue colour blocks, Fredoka headings with Nunito body text. The tokens and utilities live in `frontend/src/index.css`. This replaces the older look based on `docs/design-reference.png`.
- Voice in the UI is plain, short and reassuring ("Just a plan — it doesn't change your accounts.").

## Evidence on Hand

- `docs/design-reference.png`: the original visual reference (green hues, now replaced by blue).
- Real financial data exists only on the production database and must never be used or copied for design work. There are no testimonials, metrics or marketing claims, so do not invent any.

## Product Principles

1. **Trust over cleverness.** Show exact amounts, sources and states. Nothing changes the user's money records without an explicit approval.
2. **Capture should take almost no effort.** Logging, approving and splitting should take a few taps on a phone.
3. **Dues come first.** Anything that costs money if missed (card dues, overdue items) is always easy to see.
4. **Planning is separate from records.** Plans and what-ifs never change the real ledger.
5. **Private by default in public.** Assume someone may be looking at the screen.

## Accessibility & Inclusion

No formal standard is set yet. Keep a logical keyboard and screen-reader order that matches the phone layout (as the dashboard already does), and make amounts readable on a small phone screen.
