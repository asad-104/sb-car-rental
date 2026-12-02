import { formatMYT, fromMYTParts } from "@sb/core";

/** Today in Malaysia time: its label and the [start, end) instants, for the Today screen's queries. */
export function todayMYT(now = Date.now()) {
  const [y, m, d] = formatMYT(now, "yyyy-MM-dd").split("-").map(Number) as [number, number, number];
  return {
    label: formatMYT(now, "EEE d MMM"),
    start: fromMYTParts(y, m, d, 0, 0).toISOString(),
    end: fromMYTParts(y, m, d + 1, 0, 0).toISOString(),
  };
}

/** The current instant, for server components (kept out of render code so the purity lint stays meaningful). */
export function nowISO() {
  return new Date().toISOString();
}

/** Today's date in Malaysia as yyyy-MM-dd (the Cash tab's day). */
export function todayDateMYT(now = Date.now()) {
  return formatMYT(now, "yyyy-MM-dd");
}

/** A yyyy-MM-dd day moved by n days (calendar arithmetic, no time zone involved). */
export function shiftDay(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Midday of a yyyy-MM-dd day in Malaysia, for formatting the day's label. */
export function middayMYT(day: string) {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return fromMYTParts(y, m, d, 12, 0);
}
