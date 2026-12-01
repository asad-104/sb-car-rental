/**
 * Damped spring step response (0 → 1), described like SwiftUI's spring: a damping ratio and a response
 * (the period of the undamped oscillation, in seconds). Used to generate CSS linear() easing curves
 * with a matching duration, and by the motion tuner in the gallery.
 */

export type Spring = { damping: number; response: number };

export function springPosition({ damping: z, response }: Spring, t: number): number {
  const w0 = (2 * Math.PI) / response;
  if (z < 1) {
    const wd = w0 * Math.sqrt(1 - z * z);
    return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z / Math.sqrt(1 - z * z)) * Math.sin(wd * t));
  }
  if (z === 1) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  const s = Math.sqrt(z * z - 1);
  const r1 = -w0 * (z - s);
  const r2 = -w0 * (z + s);
  return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
}

/** Time (s) after which the spring stays within `tolerance` of its target. */
export function settleTime(spring: Spring, tolerance = 0.001): number {
  const step = 0.001;
  const end = spring.response * 6;
  let last = 0;
  for (let t = 0; t <= end; t += step) {
    if (Math.abs(1 - springPosition(spring, t)) > tolerance) last = t;
  }
  return Math.min(end, last + step);
}

/** Largest overshoot past the target, as a fraction (0.011 = 1.1%). */
export function overshoot(spring: Spring): number {
  let max = 1;
  const end = settleTime(spring);
  for (let t = 0; t <= end; t += 0.001) max = Math.max(max, springPosition(spring, t));
  return max - 1;
}

const round = (n: number) => Number(n.toFixed(4));

/** A CSS `linear()` curve sampled from the spring, and the duration it needs. */
export function springToCss(spring: Spring, samples = 40): { easing: string; durationMs: number; overshoot: number } {
  const duration = settleTime(spring);
  const points: number[] = [];
  for (let i = 0; i <= samples; i++) points.push(i === samples ? 1 : round(springPosition(spring, (duration * i) / samples)));
  return { easing: `linear(${points.join(", ")})`, durationMs: Math.round(duration * 1000), overshoot: overshoot(spring) };
}
