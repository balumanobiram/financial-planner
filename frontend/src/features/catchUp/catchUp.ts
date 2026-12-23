import type { BankAccount } from "../../api/accounts";
import type { CreditCard } from "../../api/cards";
import type { CatchUpMode, CatchUpTarget } from "../../api/catchUp";
import type { Person } from "../../api/people";
import { formatINR, fromPaise, normalizeMoneyInput, toPaise } from "../../lib/money";

/** Something whose figure can be set to "what it really is": an account, a card or a person. */
export type Adjustable = {
  target: CatchUpTarget;
  id: string;
  name: string;
  /** Small line under the name, e.g. "HDFC Bank · •••• 4356". */
  detail?: string;
  /** Balance (account) / outstanding (card) / what they owe you (person), as the app has it now. */
  current: string;
  logo?: { bank: string; dataUrl: string | null };
};

const detail = (bank: string, last4: string | null) => [bank, last4 && `•••• ${last4}`].filter(Boolean).join(" · ");

export const accountAdjustable = (a: BankAccount): Adjustable => ({
  target: "account", id: a.id, name: a.nickname, current: a.current_balance,
  detail: detail(a.bank_name, a.last4), logo: { bank: a.bank_name, dataUrl: a.logo_data_url },
});

export const cardAdjustable = (c: CreditCard): Adjustable => ({
  target: "card", id: c.id, name: c.card_name, current: c.outstanding,
  detail: detail(c.bank_name, c.last4), logo: { bank: c.bank_name, dataUrl: c.logo_data_url },
});

export const personAdjustable = (p: Person): Adjustable => ({
  target: "person", id: p.id, name: p.name, current: p.totals.outstanding, detail: p.relation ?? undefined,
});

/** Field label and hint per kind — what number to go and look up. */
export const FIELD: Record<CatchUpTarget, { here: string; label: string; hint: string }> = {
  account: { here: "Balance here", label: "Balance in your bank app (₹)", hint: "Open your bank app and copy the available balance." },
  card: { here: "Owed here", label: "Outstanding in your card app (₹)", hint: "What you owe on the card right now, not just the last bill." },
  person: { here: "Owes you here", label: "What they owe you now (₹)", hint: "Use a minus sign if you owe them." },
};

/** "₹ −1,250" / "-1250" / "1,250.5" → "-1250.00" (or null). Accepts the typographic minus too. */
export function parseActual(raw: string): string | null {
  return normalizeMoneyInput(raw.replace(/[−–]/g, "-"));
}

export type Gap = {
  /** actual − current (for a card: owing more is positive). "0.00" when in sync. */
  difference: string;
  /** out = money left you (or more owed on a card / by a person goes up); in = the other way. */
  direction: "none" | "up" | "down";
  /** Whether "count it" is offered: bank in/out and card owe-more only. People never. */
  canCount: boolean;
  countLabel: string;
};

export function gapFor(item: Pick<Adjustable, "target" | "current">, actual: string): Gap {
  const diff = toPaise(actual) - toPaise(item.current);
  const direction = diff === 0n ? "none" : diff > 0n ? "up" : "down";
  const difference = fromPaise(diff);
  if (direction === "none") return { difference, direction, canCount: false, countLabel: "" };
  switch (item.target) {
    case "account":
      return { difference, direction, canCount: true, countLabel: direction === "down" ? "Count as spending" : "Count as income" };
    case "card":
      return { difference, direction, canCount: direction === "up", countLabel: "Count as spending" };
    case "person":
      return { difference, direction, canCount: false, countLabel: "" };
  }
}

const abs = (money: string) => formatINR(money.replace(/^-/, ""));

/** One plain sentence saying exactly what will be recorded. */
export function describeGap(item: Pick<Adjustable, "target" | "name">, gap: Gap, mode: CatchUpMode, actual: string): string {
  if (gap.direction === "none") return "Already in sync — nothing will be added.";
  const amount = abs(gap.difference);
  const counted = mode === "spending" && gap.canCount;
  switch (item.target) {
    case "account":
      if (counted) {
        return gap.direction === "down"
          ? `${amount} of untracked spending will be added. It counts in reports; you can categorise or split it later.`
          : `${amount} of untracked income will be added. It counts in reports.`;
      }
      return `A ${gap.direction === "down" ? "−" : "+"}${amount} balance fix will be recorded. Reports ignore it.`;
    case "card":
      if (counted) return `${amount} of untracked spending will be added to the card. It counts in reports.`;
      if (gap.direction === "up") return `${amount} more owed will be recorded as a balance fix. Reports ignore it.`;
      return `${amount} less owed will be recorded as a balance fix. If you paid the bill, log the payment instead so your bank balance drops too.`;
    case "person": {
      const now = toPaise(actual);
      const where = now === 0n ? "you'll be settled up" : now > 0n ? `they'll owe you ${formatINR(actual)}` : `you'll owe them ${abs(actual)}`;
      return `${item.name}: ${gap.direction === "up" ? "+" : "−"}${amount}, so ${where}. No money moves.`;
    }
  }
}
