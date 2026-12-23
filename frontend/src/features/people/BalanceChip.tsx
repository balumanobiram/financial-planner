import { cn } from "../../lib/cn";
import { balanceChip } from "./peopleForms";

const tones = {
  owes: "bg-clay-sky text-ink",
  settled: "bg-surface text-muted",
  credit: "bg-pill-duesoon text-pill-duesoon-fg",
} as const;

/** "Owes you ₹1,500.00" / "Settled up" / "You owe ₹300.00" */
export function BalanceChip({ outstanding, className }: { outstanding: string; className?: string }) {
  const { label, tone } = balanceChip(outstanding);
  return (
    <span className={cn("inline-flex items-center rounded-full border-2 border-outline px-2.5 py-0.5 text-xs font-extrabold whitespace-nowrap tabular-nums", tones[tone], className)}>
      {label}
    </span>
  );
}
