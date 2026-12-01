import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Spinner } from "./feedback";

export type ButtonVariant = "primary" | "contrast" | "secondary" | "destructive" | "plain";
export type ButtonSize = "lg" | "md";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-accent text-on-accent hover:brightness-110",
  contrast: "bg-contrast text-on-contrast hover:opacity-90",
  secondary: "bg-ink-10 text-accent-ink hover:bg-ink-20",
  destructive: "bg-st-red-soft text-st-red hover:brightness-95",
  plain: "bg-transparent text-accent-ink hover:bg-ink-4",
};

const SIZE: Record<ButtonSize, string> = {
  // lg: the one main action of a screen, full width, thumb height. md: still a full 44pt target.
  lg: "min-h-[3.25rem] w-full px-6 text-(length:--t-body) rounded-(--r-cell)",
  md: "min-h-(--touch-min) px-4 text-(length:--t-subhead) rounded-(--r-control)",
};

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  loading?: boolean;
};

/** One button for every action. `loading` keeps the size and shows a spinner; the button stays labelled. */
export function Button({ variant = "primary", size = "md", icon, loading, disabled, className = "", children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`ui-press ui-focus inline-flex items-center justify-center gap-2 font-semibold select-none ${loading ? "cursor-progress" : "disabled:opacity-40"} ${VARIANT[variant]} ${SIZE[size]} ${className}`}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}

/** Kept for screens written before the design system: the main action, full width. */
export function BigButton({ variant = "primary", ...rest }: Omit<ButtonProps, "variant" | "size"> & { variant?: "primary" | "secondary" | "danger" }) {
  return <Button {...rest} size="lg" variant={variant === "danger" ? "destructive" : variant === "secondary" ? "secondary" : "primary"} />;
}
