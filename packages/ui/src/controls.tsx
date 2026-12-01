"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type InputHTMLAttributes } from "react";

/** A light tap on supporting phones for selection changes; silent elsewhere. Never on scroll. */
export function tick() {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(8);
}

/** Segmented control: the selected pill glides to the new segment on the soft spring (works in RTL too). */
export function SegmentedControl<T extends string>({ options, value, onChange, label }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const box = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Turn motion on one frame after the first placement, so the pill never slides in on load.
    const r = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(r);
  }, []);
  useLayoutEffect(() => {
    // Measure the selected segment now and again whenever the control resizes (fonts, rotation, RTL).
    const measure = () => {
      const el = refs.current[value];
      if (el) setPill({ x: el.offsetLeft, w: el.offsetWidth });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [value, options]);

  return (
    <div ref={box} role="radiogroup" aria-label={label} className="relative flex rounded-(--r-control) bg-ink-10 p-0.5">
      <span
        aria-hidden
        // Placed without motion on first paint; afterwards only its position animates (transform only).
        className={`absolute top-0.5 bottom-0.5 left-0 rounded-[calc(var(--r-control)-2px)] bg-control-thumb shadow-(--shadow-1) ${
          !pill ? "opacity-0" : ready ? "transition-transform duration-(--dur-spring-soft) ease-(--ease-spring-soft)" : ""
        }`}
        style={{ width: pill?.w ?? 0, transform: `translateX(${pill?.x ?? 0}px)` }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[o.value] = el;
          }}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => {
            if (o.value !== value) tick();
            onChange(o.value);
          }}
          className="ui-focus relative z-10 min-h-9 flex-1 rounded-[calc(var(--r-control)-2px)] px-3 text-(length:--t-subhead) font-medium"
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Switch: the knob moves on the bounce spring; the state is also announced (role="switch"). */
export function Toggle({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => {
        tick();
        onChange(!checked);
      }}
      className={`ui-focus relative inline-flex h-[1.9375rem] w-[3.1875rem] shrink-0 items-center rounded-full p-0.5 transition-colors duration-(--dur-base) disabled:opacity-40 ${
        checked ? "bg-st-green" : "bg-ink-20"
      }`}
    >
      <span
        aria-hidden
        className={`size-[1.6875rem] rounded-full bg-on-accent shadow-(--shadow-1) transition-transform duration-(--dur-spring-bounce) ease-(--ease-spring-bounce) ${
          checked ? "translate-x-5 rtl:-translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & { label: string; hint?: string; error?: string };

/** Text field: label above, 17pt text, the hint or the error in plain words under it. */
export function TextField({ label, hint, error, id, className = "", ...rest }: FieldProps) {
  const auto = useId();
  const fid = id ?? auto;
  const note = error ?? hint;
  return (
    <label htmlFor={fid} className="flex flex-col gap-1.5">
      <span className="px-1 text-(length:--t-footnote) font-medium text-ink-2">{label}</span>
      <input
        id={fid}
        aria-invalid={error ? true : undefined}
        aria-describedby={note ? `${fid}-note` : undefined}
        {...rest}
        className={`ui-focus min-h-(--touch-min) rounded-(--r-cell) bg-surface-1 px-4 text-(length:--t-body) text-ink placeholder:text-ink-3 disabled:opacity-40 ${error ? "shadow-[inset_0_0_0_1.5px_var(--c-status-red)]" : "ui-hairline"} ${className}`}
      />
      {note && (
        <span id={`${fid}-note`} className={`px-1 text-(length:--t-footnote) ${error ? "text-st-red" : "text-ink-2"}`}>
          {note}
        </span>
      )}
    </label>
  );
}
