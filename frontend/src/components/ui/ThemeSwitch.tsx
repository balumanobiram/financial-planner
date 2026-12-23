import { Monitor, Moon, Sun } from "lucide-react";

import { cn } from "../../lib/cn";
import { setTheme, useTheme, type ThemeChoice } from "../../lib/theme";

const OPTIONS: ReadonlyArray<{ value: ThemeChoice; label: string; icon: typeof Sun }> = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Auto", icon: Monitor },
];

/** Light / Dark / Auto (follow the device) — a clay segmented control. */
export function ThemeSwitch({ className }: { className?: string }) {
  const { choice } = useTheme();
  return (
    <div role="radiogroup" aria-label="Colour theme" className={cn("clay-track grid grid-cols-3 gap-1", className)}>
      {OPTIONS.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={choice === value}
          onClick={() => setTheme(value)}
          className={cn(
            "flex h-10 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-bold transition-colors",
            "focus-visible:outline-3 focus-visible:outline-primary",
            choice === value ? "clay-seg-on" : "border-2 border-transparent text-muted hover:text-ink",
          )}
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </button>
      ))}
    </div>
  );
}

/**
 * One-tap clay button that flips light ⇄ dark (an explicit choice, so it overrides "Auto").
 * Shows the mode you'll switch TO: a moon in light mode, a sun in dark mode.
 */
export function ThemeToggleButton({ className }: { className?: string }) {
  const { mode } = useTheme();
  const next = mode === "dark" ? "light" : "dark";
  const Icon = next === "dark" ? Moon : Sun;
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
      className={cn(
        "press grid size-11 shrink-0 cursor-pointer place-items-center rounded-control border-[2.5px] border-outline shadow-clay",
        "bg-surface text-ink hover:bg-clay-ice focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-primary",
        className,
      )}
    >
      {/* key: remount so the icon spins in on every switch */}
      <Icon key={next} className="size-5 motion-safe:animate-spin-in" strokeWidth={2.5} aria-hidden />
    </button>
  );
}
