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
