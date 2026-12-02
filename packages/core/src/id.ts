/**
 * A random UUID (v4) for ids made in the browser: photo file names, a new car's id.
 *
 * `crypto.randomUUID` only exists on https and localhost. On a phone opening the dev server over Wi-Fi
 * (http://192.168.x.x) it is undefined, so this falls back to `crypto.getRandomValues`, which works everywhere.
 */
export function newId(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === "function") return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40; // version 4
  b[8] = (b[8]! & 0x3f) | 0x80; // RFC 4122 variant
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
