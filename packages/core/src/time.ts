import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";

/** The business runs on Malaysia time. Malaysia has no daylight saving. */
export const BUSINESS_TZ = "Asia/Kuala_Lumpur";

/** Returns the given instant as a date in Malaysia time. */
export function toMYT(instant: Date | string | number): TZDate {
  return new TZDate(new Date(instant).getTime(), BUSINESS_TZ);
}

/** Formats an instant in Malaysia time, e.g. "Tue 1 Dec 2026, 14:30". */
export function formatMYT(instant: Date | string | number, pattern = "EEE d MMM yyyy, HH:mm"): string {
  return format(toMYT(instant), pattern);
}

/**
 * Builds an instant from a wall-clock date and time typed in Malaysia time
 * (e.g. from a date picker), regardless of the device's own timezone.
 */
export function fromMYTParts(year: number, month1to12: number, day: number, hour = 0, minute = 0): Date {
  return new Date(new TZDate(year, month1to12 - 1, day, hour, minute, BUSINESS_TZ).getTime());
}
