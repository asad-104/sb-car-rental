import type { ButtonHTMLAttributes, ReactNode } from "react";
import type { StatusTone } from "@sb/core";

/*
 * Shared UI kit. Apps must add this folder to Tailwind's sources:
 *   @source "../../../packages/ui/src";
 * Use logical properties (ps/pe, ms/me, start/end) only, so Arabic RTL works.
 * Colour tokens (bg, surface, card, ink, muted, line, action, action-ink, action-press) come from the app's @theme.
 */

const TONE_CLASSES: Record<StatusTone, string> = {
  green: "bg-green-100 text-green-900 ring-green-600",
  blue: "bg-blue-100 text-blue-900 ring-blue-600",
  orange: "bg-orange-100 text-orange-900 ring-orange-600",
  red: "bg-red-100 text-red-900 ring-red-600",
  amber: "bg-amber-100 text-amber-900 ring-amber-600",
  grey: "bg-gray-100 text-gray-800 ring-gray-500",
};

/** Coloured status chip. Always carries a text label — never colour alone. */
export function StatusChip({ tone, label }: { tone: StatusTone; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset ${TONE_CLASSES[tone]}`}
    >
      <span aria-hidden className="size-2 rounded-full bg-current" />
      {label}
    </span>
  );
}

type BigButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: ReactNode;
  variant?: "primary" | "secondary" | "danger";
};

const VARIANT_CLASSES = {
  primary: "bg-action text-action-ink active:bg-action-press disabled:opacity-50",
  secondary: "bg-card text-ink ring-2 ring-line active:bg-surface disabled:opacity-50",
  danger: "bg-red-700 text-white active:bg-red-800 disabled:opacity-50",
} as const;

/** Staff-app primary action: full width, at least 64px tall, one job per button. */
export function BigButton({ icon, variant = "primary", className = "", children, ...rest }: BigButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      className={`flex min-h-16 w-full items-center justify-center gap-3 rounded-xl px-6 text-lg font-semibold ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {icon}
      {children}
    </button>
  );
}
