import { cn } from "../../lib/cn";

export type Status = "overdue" | "paid" | "partpaid" | "duesoon" | "open";

const styles: Record<Status, { className: string; label: string }> = {
  overdue: { className: "bg-pill-overdue text-pill-overdue-fg", label: "Overdue" },
  paid: { className: "bg-pill-paid text-pill-paid-fg", label: "Paid" },
  partpaid: { className: "bg-pill-partpaid text-pill-partpaid-fg", label: "Part paid" },
  duesoon: { className: "bg-pill-duesoon text-pill-duesoon-fg", label: "Due soon" },
  open: { className: "bg-surface text-muted", label: "Open" },
};

/** `label` overrides the default text while keeping the status colours (e.g. "Paid late" in amber). */
export function StatusPill({ status, label: text, className }: { status: Status; label?: string; className?: string }) {
  const { className: colors, label: defaultLabel } = styles[status];
  const label = text ?? defaultLabel;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border-2 border-outline px-2 py-px text-[11px] leading-4 font-extrabold whitespace-nowrap",
        colors,
        className,
      )}
    >
      {label}
    </span>
  );
}
