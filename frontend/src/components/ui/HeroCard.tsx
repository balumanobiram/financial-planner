import type { SVGProps } from "react";

import { cn } from "../../lib/cn";
import { Button } from "./Button";

type HeroCardProps = {
  /** Small label above the title, e.g. "Next card bill". */
  eyebrow?: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  onCta?: () => void;
  className?: string;
};

/**
 * The headline call-to-action: a royal-blue clay slab with floating pastel tiles in the top corner
 * (decoration only), white text, and a sky clay button.
 */
export function HeroCard({ eyebrow, title, subtitle, ctaLabel, onCta, className }: HeroCardProps) {
  return (
    <div className={cn("clay relative isolate flex min-h-60 flex-col justify-end gap-5 overflow-hidden bg-primary p-6 text-white", className)}>
      <FloatingTiles className="pointer-events-none absolute -top-3 -right-3 -z-10 w-40" />
      <div>
        {eyebrow && (
          <p className="mb-2 inline-flex items-center gap-1.5 rounded-full border-2 border-outline bg-clay-sky px-2.5 py-0.5 text-xs font-extrabold text-ink">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden />
            {eyebrow}
          </p>
        )}
        <h3 className="text-[22px] leading-snug font-semibold text-balance">{title}</h3>
        {subtitle && <p className="mt-2 text-sm font-medium text-white/85">{subtitle}</p>}
      </div>
      {ctaLabel && (
        <Button variant="accent" size="lg" className="w-full" onClick={onCta}>
          {ctaLabel}
        </Button>
      )}
    </div>
  );
}

/** Two chunky outlined shapes, like the reference's floating badges. */
function FloatingTiles(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 160 130" fill="none" aria-hidden {...props}>
      <g transform="rotate(12 104 52)">
        <rect x="76" y="24" width="64" height="64" rx="18" fill="var(--shadow)" transform="translate(5 5)" />
        <rect x="76" y="24" width="64" height="64" rx="18" fill="var(--clay-sky)" stroke="var(--outline)" strokeWidth="3" />
        <circle cx="108" cy="56" r="15" fill="var(--surface)" stroke="var(--outline)" strokeWidth="3" />
        <text x="108" y="63" textAnchor="middle" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="20" fill="var(--ink)">
          ₹
        </text>
      </g>
      <circle cx="54" cy="30" r="15" fill="var(--shadow)" transform="translate(4 4)" />
      <circle cx="54" cy="30" r="15" fill="var(--clay-periwinkle)" stroke="var(--outline)" strokeWidth="3" />
      <rect x="40" y="96" width="22" height="22" rx="7" fill="var(--clay-aqua)" stroke="var(--outline)" strokeWidth="3" transform="rotate(-14 51 107)" />
    </svg>
  );
}
