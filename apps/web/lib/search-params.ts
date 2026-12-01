import { fromMYTParts } from "@sb/core";

export type Trip = { pickup: Date; return: Date; query: string };
export type TripError = { error: string };

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^(\d{2}):(\d{2})$/;

function one(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v;
}

/** Reads ?pickup_date=2026-12-02&pickup_time=10:00&return_date=...&return_time=... as Malaysia time. */
export function readTrip(sp: Record<string, string | string[] | undefined>): Trip | TripError | null {
  const pd = one(sp.pickup_date), pt = one(sp.pickup_time), rd = one(sp.return_date), rt = one(sp.return_time);
  if (!pd && !rd) return null;
  const d1 = pd?.match(DATE), t1 = (pt ?? "10:00").match(TIME), d2 = rd?.match(DATE), t2 = (rt ?? "10:00").match(TIME);
  if (!d1 || !t1) return { error: "Choose a pick-up date and time." };
  if (!d2 || !t2) return { error: "Choose a return date and time." };
  const pickup = fromMYTParts(+d1[1], +d1[2], +d1[3], +t1[1], +t1[2]);
  const ret = fromMYTParts(+d2[1], +d2[2], +d2[3], +t2[1], +t2[2]);
  if (Number.isNaN(pickup.getTime()) || Number.isNaN(ret.getTime())) return { error: "Those dates do not exist." };
  if (ret <= pickup) return { error: "The return must be after the pick-up." };
  const query = new URLSearchParams({ pickup_date: pd!, pickup_time: pt ?? "10:00", return_date: rd!, return_time: rt ?? "10:00" }).toString();
  return { pickup, return: ret, query };
}
