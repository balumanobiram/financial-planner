import type { CatchUpMode } from "../../api/catchUp";
import { cn } from "../../lib/cn";

/** "Count as spending / income" vs "Just fix the balance" — asked for every gap that could be either. */
export function CountSwitch({
  countLabel,
  value,
  onChange,
  className,
}: {
  countLabel: string;
  value: CatchUpMode;
  onChange: (mode: CatchUpMode) => void;
  className?: string;
}) {
  const options: ReadonlyArray<[CatchUpMode, string]> = [
    ["spending", countLabel],
    ["balance", "Just fix balance"],
  ];
  return (
    <div role="radiogroup" aria-label="How to record the difference" className={cn("clay-track inline-grid grid-cols-2 gap-1", className)}>
      {options.map(([mode, label]) => (
        <button
          key={mode}
          type="button"
          role="radio"
          aria-checked={value === mode}
          onClick={() => onChange(mode)}
          className={cn(
            "h-9 cursor-pointer rounded-xl px-3 text-xs font-bold whitespace-nowrap transition-colors sm:text-sm",
            "focus-visible:outline-3 focus-visible:outline-primary",
            value === mode ? "clay-seg-on" : "border-2 border-transparent text-muted hover:text-ink",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
