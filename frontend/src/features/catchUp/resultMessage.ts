import type { CatchUpResult } from "../../api/catchUp";
import { formatINR, formatINRSigned } from "../../lib/money";

const RECORDED = {
  expense: "untracked spending added",
  income: "untracked income added",
  adjustment: "balance fixed",
} as const;

/** "HDFC Bank · Salary: untracked spending added (−₹1,250.00)." */
export function resultMessage(r: CatchUpResult): string {
  if (r.recorded_as === "none") return `${r.name} was already in sync (${formatINR(r.after)}).`;
  return `${r.name}: ${RECORDED[r.recorded_as]} (${formatINRSigned(r.difference)}).`;
}

/** Summary for a whole catch-up. */
export function summaryMessage(results: CatchUpResult[]): string {
  const changed = results.filter((r) => r.recorded_as !== "none");
  if (changed.length === 0) return "Everything was already in sync — nothing added.";
  const spent = changed.filter((r) => r.recorded_as === "expense").length;
  const parts = [`${changed.length} ${changed.length === 1 ? "balance" : "balances"} caught up`];
  if (spent) parts.push(`${spent} as untracked spending you can categorise in Transactions`);
  return `${parts.join(" — ")}.`;
}
