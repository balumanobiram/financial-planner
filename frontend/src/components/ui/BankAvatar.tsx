import { cn } from "../../lib/cn";

const TINTS = ["bg-clay-periwinkle", "bg-clay-sky", "bg-tint-blue", "bg-clay-aqua"];

/** "HDFC Bank" → "HB", "Paytm" → "PA". */
function bankInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** Same bank name → same tint, every time. */
function tintFor(name: string): string {
  let hash = 0;
  for (const ch of name.trim().toLowerCase()) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return TINTS[hash % TINTS.length];
}

/** Monogram badge for a bank (no external logo requests). */
export function BankAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("grid size-11 shrink-0 place-items-center rounded-[14px] border-2 border-outline font-display text-sm font-semibold text-ink", tintFor(name), className)}
    >
      {bankInitials(name)}
    </span>
  );
}
