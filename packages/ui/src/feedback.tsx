import type { ReactNode } from "react";
import type { StatusTone } from "@sb/core";

const TONE: Record<StatusTone, string> = {
  green: "bg-st-green-soft text-st-green",
  blue: "bg-st-blue-soft text-st-blue",
  orange: "bg-st-orange-soft text-st-orange",
  red: "bg-st-red-soft text-st-red",
  amber: "bg-st-amber-soft text-st-amber",
  grey: "bg-st-grey-soft text-st-grey",
};

/** Status: a dot and a word, never colour alone. */
export function StatusBadge({ tone, label }: { tone: StatusTone; label: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-(length:--t-footnote) font-semibold whitespace-nowrap ${TONE[tone]}`}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}


export function Spinner({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`ui-spin ${className}`} fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

/** A placeholder shaped like the content it stands in for, so nothing shifts when it arrives. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`ui-skeleton block rounded-(--r-control) ${className}`} />;
}

/** An honest empty state: what this place is for, and the one thing to do next. */
export function EmptyState({ icon, title, message, action }: { icon?: ReactNode; title: string; message?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      {icon && <span className="text-ink-3 [&>svg]:size-10 [&>svg]:stroke-[1.5]">{icon}</span>}
      <p className="text-(length:--t-title3) font-semibold">{title}</p>
      {message && <p className="max-w-xs text-(length:--t-subhead) text-ink-2">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

const NOTICE: Record<"error" | "warning" | "info", string> = {
  error: "bg-st-red-soft text-st-red",
  warning: "bg-st-amber-soft text-st-amber",
  info: "bg-accent-soft text-accent-ink",
};

/** An inline message in plain words: an error that stays until fixed, a warning, or a note. */
export function Notice({ tone = "error", children }: { tone?: "error" | "warning" | "info"; children: ReactNode }) {
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-(--r-cell) px-4 py-3 text-(length:--t-subhead) ${NOTICE[tone]}`}>
      {children}
    </p>
  );
}
