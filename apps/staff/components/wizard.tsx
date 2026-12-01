"use client";

import type { ReactNode } from "react";
import { Check, Circle } from "lucide-react";

/**
 * The frame every staff wizard shares: Back/Cancel, "Step n of m", a segmented progress bar that fills in reading
 * order (mirrored in Arabic), one question as a large title, the content, and the one main action pinned above the
 * tab bar within thumb reach.
 */
export function WizardFrame(props: {
  backLabel: string;
  onBack: () => void;
  stepLabel: string;
  index: number;
  total: number;
  title: string;
  busy?: boolean;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-5 px-(--margin) pt-[calc(env(safe-area-inset-top)+1rem)]">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={props.onBack}
            disabled={props.busy}
            className="ui-focus -ms-2 min-h-11 rounded-(--r-control) px-2 text-(length:--t-body) text-accent disabled:opacity-40"
          >
            {props.backLabel}
          </button>
          <p className="ui-num text-(length:--t-footnote) text-ink-2">{props.stepLabel}</p>
        </div>
        <ol className="flex gap-1" aria-hidden>
          {Array.from({ length: props.total }, (_, n) => (
            <li key={n} className={`h-1 flex-1 rounded-full transition-colors duration-(--dur-base) ${n <= props.index ? "bg-accent" : "bg-ink-10"}`} />
          ))}
        </ol>
        <h1 className="pt-2 text-(length:--t-title1) leading-tight font-bold tracking-(--tracking-title)">{props.title}</h1>
      </div>

      <div className="flex flex-1 flex-col gap-4">{props.children}</div>

      <div className="sticky bottom-[calc(3.25rem+env(safe-area-inset-bottom)+0.75rem)] bg-bg pt-2 pb-1">{props.action}</div>
    </main>
  );
}

/** Big single-choice buttons: one tap answers the question; the chosen one carries a tick. `onSheet` darkens the
 * resting fill so the buttons still show on a sheet's own surface. */
export function Choices({ options, label, selected, onChoose, cols = 2, onSheet = false }: {
  options: string[];
  label: (o: string) => ReactNode;
  selected: string | null;
  onChoose: (o: string) => void;
  cols?: 1 | 2 | 3;
  onSheet?: boolean;
}) {
  const grid = cols === 1 ? "grid-cols-1" : cols === 3 ? "grid-cols-3" : "grid-cols-2";
  return (
    <div className={`grid gap-2 ${grid}`} role="radiogroup">
      {options.map((o) => {
        const on = o === selected;
        return (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChoose(o)}
            className={`ui-press ui-focus relative flex min-h-14 items-center justify-center gap-2 rounded-(--r-cell) px-3 text-(length:--t-body) font-semibold ${
              on ? "bg-accent-soft text-accent-ink shadow-[inset_0_0_0_2px_var(--c-accent)]" : onSheet ? "bg-surface-3 text-ink" : "bg-surface-1 text-ink"
            }`}
          >
            {on && <Check aria-hidden className="size-4 shrink-0" strokeWidth={2.5} />}
            {label(o)}
          </button>
        );
      })}
    </div>
  );
}

/** A large number field with a fixed unit (RM before, km after), always left-to-right. */
export function NumberField({ label, value, onChange, unit, unitAfter = false, decimals = true }: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  unit: string;
  unitAfter?: boolean;
  decimals?: boolean;
}) {
  const u = <span className="text-(length:--t-title2) font-semibold text-ink-3">{unit}</span>;
  return (
    <label dir="ltr" className="ui-hairline flex items-center gap-3 rounded-(--r-cell) bg-surface-1 px-4 focus-within:shadow-[inset_0_0_0_2px_var(--c-accent)]">
      {!unitAfter && u}
      <input
        value={value}
        onChange={(e) => onChange(e.target.value.replace(decimals ? /[^0-9.]/g : /[^0-9]/g, ""))}
        inputMode={decimals ? "decimal" : "numeric"}
        autoFocus
        aria-label={label}
        className="ui-num min-h-20 w-full min-w-0 bg-transparent text-(length:--t-large-title) font-bold outline-none"
      />
      {unitAfter && u}
    </label>
  );
}

/** A statement the staff member confirms with a tap ("They match the person"): an empty circle that fills with a tick. */
export function ConfirmRow({ label, checked, onChange }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`ui-press ui-focus flex min-h-14 items-center gap-3 rounded-(--r-cell) px-4 text-start text-(length:--t-body) font-semibold ${
        checked ? "bg-accent-soft text-accent-ink shadow-[inset_0_0_0_2px_var(--c-accent)]" : "bg-surface-1 text-ink"
      }`}
    >
      {checked ? (
        <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-on-accent">
          <Check className="size-4" strokeWidth={3} />
        </span>
      ) : (
        <Circle aria-hidden className="size-6 shrink-0 text-ink-3" strokeWidth={1.75} />
      )}
      {label}
    </button>
  );
}
