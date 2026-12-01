/** Whole years between a date of birth and a day (both yyyy-mm-dd), as on a birthday calendar. */
export function ageOn(dateOfBirth: string, day: string): number {
  const [by, bm, bd] = dateOfBirth.split("-").map(Number) as [number, number, number];
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return y - by - (m < bm || (m === bm && d < bd) ? 1 : 0);
}

/** True once the given instant has passed. */
export function hasStarted(iso: string, now = Date.now()): boolean {
  return new Date(iso).getTime() <= now;
}
