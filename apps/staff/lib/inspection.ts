/** What the handover and the return both record about the car: photos from every side, and the fuel. */
export const SIDES = ["front", "back", "left", "right", "dashboard"] as const;
export type Side = (typeof SIDES)[number];
export const REQUIRED_SIDES: Side[] = ["front", "back", "left", "right"];

export const FUEL = ["empty", "quarter", "half", "three_quarters", "full"] as const;
export type Fuel = (typeof FUEL)[number];

/** The side a stored inspection photo shows, from its file name ({kind}-{side}-{id}.jpg). */
export function sideOf(path: string): Side | null {
  const m = /\/(?:handover|return)-([a-z]+)-/.exec(path);
  return m && (SIDES as readonly string[]).includes(m[1]) ? (m[1] as Side) : null;
}
