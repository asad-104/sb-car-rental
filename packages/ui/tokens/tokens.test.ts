import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "../src/contrast.ts";
import { overshoot, springToCss } from "../src/spring.ts";
import { buildCss, buildTs, CSS_OUT, loadTokens, TS_OUT } from "./build.ts";

const t = loadTokens();

describe("generated token files", () => {
  it("tokens.css matches tokens.json (run `pnpm tokens`)", () => {
    expect(readFileSync(CSS_OUT, "utf8")).toBe(buildCss(t));
  });
  it("tokens.ts matches tokens.json (run `pnpm tokens`)", () => {
    expect(readFileSync(TS_OUT, "utf8")).toBe(buildTs(t));
  });
});

describe("contrast, measured from the token file", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const [fg, bg, min] of t.contrastPairs.pairs) {
      it(`${theme}: ${fg} on ${bg} is at least ${min}:1`, () => {
        const ratio = contrastRatio(t.color[theme][fg], t.color[theme][bg]);
        expect(ratio, `${fg} ${t.color[theme][fg]} on ${bg} ${t.color[theme][bg]}`).toBeGreaterThanOrEqual(min);
      });
    }
  }
});

describe("springs", () => {
  it("data spring (damping 1.00) never overshoots", () => {
    expect(overshoot({ damping: 1, response: 0.5 })).toBeLessThan(0.0005);
  });
  it("soft spring (damping 0.82) overshoots about 1%", () => {
    expect(overshoot({ damping: 0.82, response: 0.45 })).toBeCloseTo(0.011, 2);
  });
  it("bounce spring (damping 0.70) overshoots about 4.6%", () => {
    expect(overshoot({ damping: 0.7, response: 0.5 })).toBeCloseTo(0.046, 2);
  });
  it("produces a CSS linear() curve that starts at 0 and ends at 1", () => {
    const { easing, durationMs } = springToCss({ damping: 0.82, response: 0.45 });
    expect(easing.startsWith("linear(0, ")).toBe(true);
    expect(easing.endsWith(", 1)")).toBe(true);
    expect(durationMs).toBeGreaterThan(200);
  });
});
