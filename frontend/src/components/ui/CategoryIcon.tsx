import { Tag } from "lucide-react";

import { cn } from "../../lib/cn";
import { CATEGORY_ICONS } from "../../lib/categoryIcons";

type Props = { icon: string; color: string; className?: string; size?: "sm" | "md" };

/** Outlined clay tile with the category's icon; the colour is a soft tint behind a full-strength glyph. */
export function CategoryIcon({ icon, color, className, size = "md" }: Props) {
  const Icon = CATEGORY_ICONS[icon] ?? Tag;
  return (
    <span
      aria-hidden
      className={cn("grid shrink-0 place-items-center border-2 border-outline", size === "md" ? "size-10 rounded-[13px]" : "size-8 rounded-[10px]", className)}
      // 8-digit hex: the same colour at ~20% opacity for the background.
      style={{ backgroundColor: `${color}33`, color }}
    >
      <Icon className={size === "md" ? "size-4.5" : "size-4"} />
    </span>
  );
}
