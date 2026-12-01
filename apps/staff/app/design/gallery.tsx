"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { CalendarDays, Car, CircleUser, Inbox, Plus, Trash2, Wrench } from "lucide-react";
import { BOOKING_STATUSES, BOOKING_STATUS_TONE, CAR_STATUSES, CAR_STATUS_TONE } from "@sb/core";
import {
  Button, EmptyState, ListGroup, ListRow, NavBar, SegmentedControl, Sheet, Skeleton, StatusBadge, TabBar,
  TextField, Toggle, ToastProvider, useToast,
} from "@sb/ui";
import { contrastRatio } from "@sb/ui/contrast";
import { springToCss } from "@sb/ui/spring";
import { tokens } from "@sb/ui/tokens";

type Theme = "system" | "light" | "dark";
type SpringName = keyof typeof tokens.springs;

export function Gallery() {
  return (
    <ToastProvider closeLabel="Close">
      <GalleryBody />
    </ToastProvider>
  );
}

function GalleryBody() {
  const [theme, setTheme] = useState<Theme>("system");
  const [tuned, setTuned] = useState<Record<string, string>>({});

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "system") delete root.dataset.theme;
    else root.dataset.theme = theme;
    return () => {
      delete root.dataset.theme;
    };
  }, [theme]);

  return (
    // Tuned springs from the motion tuner apply to every component on the page, sheets and toasts included.
    <div style={tuned as CSSProperties} className="min-h-dvh bg-bg pb-28">
      <NavBar title="Design system" trailing={<span className="px-2 text-(length:--t-footnote) text-ink-3">Sample data</span>} />
      <main className="mx-auto flex max-w-2xl flex-col gap-10 px-(--margin)">
        <Section title="Theme">
          <SegmentedControl
            label="Theme"
            value={theme}
            onChange={setTheme}
            options={[
              { value: "system", label: "System" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
          />
        </Section>

        <Colours />
        <TypeScale />
        <Buttons />
        <Statuses />
        <Lists />
        <Controls />
        <Overlays />
        <EmptyAndLoading />
        <MotionTuner onChange={setTuned} />
      </main>

      <TabBar
        label="Sample tab bar"
        items={[
          { href: "#today", label: "Today", icon: <CalendarDays />, active: false },
          { href: "#cars", label: "Cars", icon: <Car />, active: true },
          { href: "#me", label: "Me", icon: <CircleUser />, active: false },
        ]}
      />
    </div>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-(length:--t-title2) font-bold tracking-(--tracking-title)">{title}</h2>
        {note && <p className="text-(length:--t-subhead) text-ink-2">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function Colours() {
  const names = Object.keys(tokens.color.light) as (keyof typeof tokens.color.light)[];
  return (
    <Section title="Colours" note="Swatches follow the theme. Each pair below is measured from tokens.json in both themes.">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {names.map((n) => (
          <li key={n} className="flex items-center gap-3 rounded-(--r-cell) bg-surface-1 p-2 ui-hairline">
            <span className="size-9 shrink-0 rounded-(--r-control) ui-hairline" style={{ background: `var(--c-${n})` }} />
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-(length:--t-footnote) font-medium">{n}</span>
              <span className="ui-num text-(length:--t-caption) text-ink-2">
                {tokens.color.light[n]} · {tokens.color.dark[n]}
              </span>
            </span>
          </li>
        ))}
      </ul>
      <ListGroup header="Contrast, measured">
        {tokens.contrastPairs.map(([fg, bg, min]) => {
          const l = contrastRatio(tokens.color.light[fg as keyof typeof tokens.color.light], tokens.color.light[bg as keyof typeof tokens.color.light]);
          const d = contrastRatio(tokens.color.dark[fg as keyof typeof tokens.color.dark], tokens.color.dark[bg as keyof typeof tokens.color.dark]);
          const ok = l >= min && d >= min;
          return (
            <ListRow
              key={`${fg}-${bg}`}
              title={`${fg} on ${bg}`}
              subtitle={`Light ${l.toFixed(1)} · dark ${d.toFixed(1)} · needs ${min}`}
              value={<StatusBadge tone={ok ? "green" : "red"} label={ok ? "Pass" : "Fail"} />}
            />
          );
        })}
      </ListGroup>
    </Section>
  );
}

function TypeScale() {
  return (
    <Section title="Type" note="Mobile scale in points (1pt = 1/16rem, so it follows the phone's text size).">
      <ul className="flex flex-col gap-2 rounded-(--r-group) bg-surface-1 p-4">
        {Object.entries(tokens.type.mobile)
          .reverse()
          .map(([name, pt]) => (
            <li key={name} className="flex items-baseline justify-between gap-4">
              <span style={{ fontSize: `var(--t-${name})` }} className={pt >= 20 ? "font-semibold tracking-(--tracking-title)" : ""}>
                Toyota Veloz
              </span>
              <span className="ui-num shrink-0 text-(length:--t-caption) text-ink-3">
                {name} {pt}
              </span>
            </li>
          ))}
      </ul>
    </Section>
  );
}

function Buttons() {
  const variants = ["primary", "contrast", "secondary", "destructive", "plain"] as const;
  return (
    <Section title="Buttons" note="Press any button to feel the press scale. Each row: normal, disabled, loading.">
      <div className="flex flex-col gap-3">
        {variants.map((v) => (
          <div key={v} className="grid grid-cols-3 gap-2">
            <Button variant={v}>{v}</Button>
            <Button variant={v} disabled>
              {v}
            </Button>
            <Button variant={v} loading>
              {v}
            </Button>
          </div>
        ))}
        <Button size="lg" icon={<Plus className="size-5" />}>
          Add car
        </Button>
      </div>
    </Section>
  );
}

function Statuses() {
  return (
    <Section title="Status" note="Always a dot and a word. Labels shown in English.">
      <div className="flex flex-wrap gap-2">
        {CAR_STATUSES.map((s) => (
          <StatusBadge key={`car-${s}`} tone={CAR_STATUS_TONE[s]} label={`Car: ${s.replace("_", " ")}`} />
        ))}
        {BOOKING_STATUSES.map((s) => (
          <StatusBadge key={`booking-${s}`} tone={BOOKING_STATUS_TONE[s]} label={s.replace("_", " ")} />
        ))}
      </div>
    </Section>
  );
}

function Lists() {
  return (
    <Section title="Lists" note="Inset grouped. Rows are at least 44pt; hairlines are inset to the text.">
      <ListGroup header="Sample car" footer="Prices can be changed by an admin with two-step sign-in.">
        <ListRow title="Daily rate" value="RM 120.00" />
        <ListRow title="Deposit" value="RM 200.00" />
        <ListRow title="Odometer" subtitle="Updated at the last return" value="18,200 km" />
        <ListRow title="Service history" href="#" leading={<Wrench />} />
        <ListRow title="Retire this car" destructive onClick={() => {}} leading={<Trash2 className="text-st-red" />} />
      </ListGroup>
    </Section>
  );
}

function Controls() {
  const [seg, setSeg] = useState<"all" | "available" | "rent">("all");
  const [on, setOn] = useState(true);
  const [off, setOff] = useState(false);
  return (
    <Section title="Controls">
      <SegmentedControl
        label="Filter"
        value={seg}
        onChange={setSeg}
        options={[
          { value: "all", label: "All" },
          { value: "available", label: "Available" },
          { value: "rent", label: "On rent" },
        ]}
      />
      <ListGroup>
        <ListRow title="Manual approval" value={<Toggle label="Manual approval" checked={on} onChange={setOn} />} />
        <ListRow title="Sound for new bookings" value={<Toggle label="Sound for new bookings" checked={off} onChange={setOff} />} />
        <ListRow title="Disabled" value={<Toggle label="Disabled" checked disabled onChange={() => {}} />} />
      </ListGroup>
      <div className="flex flex-col gap-4">
        <TextField label="Number plate" placeholder="WXY 1234" autoCapitalize="characters" />
        <TextField label="Daily rate (RM)" defaultValue="120" inputMode="decimal" hint="For 24 hours." />
        <TextField label="Email" defaultValue="staff@" type="email" error="Write an email address with an @ and a domain." />
        <TextField label="Branch" defaultValue="SB Car Rental" disabled />
      </div>
    </Section>
  );
}

function Overlays() {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  return (
    <Section title="Sheets and toasts" note="Drag the sheet's grabber: up for large, down to close. Errors stay until closed.">
      <div className="grid grid-cols-3 gap-2">
        <Button variant="secondary" onClick={() => setOpen(true)}>
          Sheet
        </Button>
        <Button variant="secondary" onClick={() => toast("success", "Car added: WXY 1234")}>
          Success
        </Button>
        <Button variant="secondary" onClick={() => toast("error", "Not saved. Check the connection and try again.")}>
          Error
        </Button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Filter cars">
        <ListGroup>
          {["Available", "On rent", "Service"].map((s) => (
            <ListRow key={s} title={s} onClick={() => setOpen(false)} />
          ))}
        </ListGroup>
      </Sheet>
    </Section>
  );
}

function EmptyAndLoading() {
  return (
    <Section title="Empty and loading">
      <div className="rounded-(--r-group) bg-surface-1">
        <EmptyState icon={<Inbox />} title="No bookings today" message="New bookings show up here as soon as a customer books." action={<Button variant="secondary">Find a car</Button>} />
      </div>
      <ul className="flex flex-col gap-3 rounded-(--r-group) bg-surface-1 p-4" aria-label="Loading">
        {[0, 1, 2].map((i) => (
          <li key={i} className="flex items-center gap-3">
            <Skeleton className="size-11" />
            <span className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-2/5" />
              <Skeleton className="h-3 w-3/5" />
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function MotionTuner({ onChange }: { onChange: (vars: Record<string, string>) => void }) {
  const [name, setName] = useState<SpringName>("spring-soft");
  const base = tokens.springs[name];
  const [damping, setDamping] = useState<number>(base.damping);
  const [response, setResponse] = useState<number>(base.response);
  const [moved, setMoved] = useState(false);
  const [knob, setKnob] = useState(false);
  const [copied, setCopied] = useState(false);


  const css = useMemo(() => springToCss({ damping, response }), [damping, response]);
  useEffect(() => {
    onChange({ [`--ease-${name}`]: css.easing, [`--dur-${name}`]: `${css.durationMs}ms` });
  }, [css, name, onChange]);

  const snippet = JSON.stringify({ [name]: { damping, response } });
  return (
    <Section title="Motion tuner" note="Changes apply live to every component on this page. Copy the result into tokens.json.">
      <SegmentedControl
        label="Spring"
        value={name}
        onChange={(n) => {
          setName(n);
          setDamping(tokens.springs[n].damping);
          setResponse(tokens.springs[n].response);
        }}
        options={[
          { value: "spring", label: "Data" },
          { value: "spring-soft", label: "Soft" },
          { value: "spring-bounce", label: "Bounce" },
        ]}
      />
      <div className="flex flex-col gap-4 rounded-(--r-group) bg-surface-1 p-4">
        <Slider label="Damping" min={0.5} max={1.2} step={0.01} value={damping} onChange={setDamping} />
        <Slider label="Response (s)" min={0.2} max={1.2} step={0.01} value={response} onChange={setResponse} />
        <p className="ui-num text-(length:--t-subhead) text-ink-2">
          Overshoot {(css.overshoot * 100).toFixed(1)}% · settles in {css.durationMs} ms
        </p>
        <button
          type="button"
          onClick={() => setMoved((m) => !m)}
          className="ui-focus relative h-14 rounded-(--r-cell) bg-surface-3 [container-type:inline-size]"
          aria-label="Play the spring"
        >
          <span
            className="absolute top-2 start-2 size-10 rounded-(--r-control) bg-accent"
            style={{
              transform: `translateX(${moved ? "calc(100cqw - 3.5rem)" : "0"})`,
              transition: `transform ${css.durationMs}ms ${css.easing}`,
            }}
          />
        </button>
        <div className="flex items-center justify-between">
          <span className="text-(length:--t-body)">Switch on the bounce spring</span>
          <Toggle label="Sample switch" checked={knob} onChange={setKnob} />
        </div>
        <Button
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard?.writeText(snippet);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? "Copied" : "Copy as tokens"}
        </Button>
        <code className="ui-num rounded-(--r-control) bg-surface-3 p-2 text-(length:--t-caption) break-all">{snippet}</code>
      </div>
    </Section>
  );
}

function Slider({ label, min, max, step, value, onChange }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="flex justify-between text-(length:--t-subhead)">
        {label}
        <span className="ui-num text-ink-2">{value.toFixed(2)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="min-h-(--touch-min) accent-(--c-accent)" />
    </label>
  );
}
