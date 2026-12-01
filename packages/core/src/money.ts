/**
 * All money is stored and passed around as integer sen (1 RM = 100 sen).
 * Never use floating-point ringgit for arithmetic.
 */
export type Sen = number;

export function ringgitToSen(ringgit: number): Sen {
  if (!Number.isFinite(ringgit)) throw new RangeError("Amount must be a finite number");
  return Math.round(ringgit * 100);
}

/** Formats sen as "RM 1,234.50". Always Western digits, also in the Arabic UI. */
export function formatRM(sen: Sen): string {
  if (!Number.isInteger(sen)) throw new RangeError("Sen must be an integer");
  const sign = sen < 0 ? "-" : "";
  const abs = Math.abs(sen);
  const ringgit = Math.floor(abs / 100);
  const cents = String(abs % 100).padStart(2, "0");
  return `${sign}RM ${ringgit.toLocaleString("en-MY")}.${cents}`;
}

/** Like formatRM, but drops ".00" on whole ringgit: "RM 120", "RM 85.50". For prices shown to customers. */
export function formatRMShort(sen: Sen): string {
  const full = formatRM(sen);
  return full.endsWith(".00") ? full.slice(0, -3) : full;
}
