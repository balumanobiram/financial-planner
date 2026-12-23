import { LoaderCircle } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "../../lib/cn";

type Variant = "primary" | "accent" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

// Clay buttons: ink outline + hard shadow, and they sink into the shadow on hover/press ("press").
const clay = "border-[2.5px] border-outline shadow-clay press";

const variants: Record<Variant, string> = {
  primary: cn(clay, "bg-primary text-primary-fg hover:bg-primary-hover"),
  accent: cn(clay, "bg-accent text-accent-fg hover:bg-accent-hover"),
  secondary: cn(clay, "bg-surface text-ink hover:bg-clay-ice"),
  ghost: "text-muted transition-colors hover:bg-clay-ice hover:text-ink",
  danger: cn(clay, "bg-clay-rose text-pill-overdue-fg"),
};

const sizes: Record<Size, string> = {
  sm: "h-9 gap-1.5 rounded-xl px-3 text-xs",
  md: "h-11 gap-2 rounded-control px-4 text-sm",
  lg: "h-12 gap-2 rounded-control px-5 text-[15px]",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  iconPosition?: "left" | "right";
  loading?: boolean;
};

export function Button({
  variant = "primary",
  size = "md",
  icon,
  iconPosition = "left",
  loading = false,
  disabled,
  type = "button",
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center justify-center font-bold whitespace-nowrap",
        "focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-primary",
        "disabled:cursor-not-allowed disabled:opacity-55 disabled:shadow-none",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : iconPosition === "left" && icon}
      {children}
      {!loading && iconPosition === "right" && icon}
    </button>
  );
}

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & {
  /** Required: icon-only buttons need a text label for screen readers. */
  label: string;
  icon: ReactNode;
};

export function IconButton({ label, icon, type = "button", className, ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-9 shrink-0 cursor-pointer place-items-center rounded-xl border-2 border-transparent text-muted transition-colors",
        "hover:border-outline hover:bg-clay-ice hover:text-ink",
        "focus-visible:outline-3 focus-visible:outline-primary disabled:opacity-50",
        className,
      )}
      {...rest}
    >
      {icon}
    </button>
  );
}
