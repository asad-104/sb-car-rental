/**
 * Generates packages/ui/src/tokens.css (CSS variables, light + dark) and packages/ui/src/tokens.ts
 * (typed constants for components and the gallery) from tokens.json.
 *
 *   pnpm tokens          regenerate both files
 * tokens.test.ts fails when either file is out of date.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { springToCss, type Spring } from "../src/spring.ts";

const here = dirname(fileURLToPath(import.meta.url));
export const TOKENS_JSON = join(here, "tokens.json");
export const CSS_OUT = join(here, "../src/tokens.css");
export const TS_OUT = join(here, "../src/tokens.ts");

type Tokens = {
  color: { light: Record<string, string>; dark: Record<string, string> };
  neutral: { light: { ink: string; steps: number[] }; dark: { ink: string; steps: number[] } };
  font: Record<string, string>;
  type: { mobile: Record<string, number>; desktop: Record<string, number>; tracking: Record<string, string> };
  space: Record<string, number>;
  radius: Record<string, number>;
  shadow: Record<string, string>;
  motion: {
    duration: Record<string, number>;
    ease: { standard: string } & Record<string, string | Spring>;
    "press-scale": number;
  };
  touch: { min: number };
  contrastPairs: { pairs: [string, string, number][] };
};

export function loadTokens(): Tokens {
  return JSON.parse(readFileSync(TOKENS_JSON, "utf8"));
}

const HEADER = "/* GENERATED from packages/ui/tokens/tokens.json by `pnpm tokens`. Do not edit by hand. */\n";

function themeVars(t: Tokens, theme: "light" | "dark"): string[] {
  const lines = Object.entries(t.color[theme]).map(([k, v]) => `  --c-${k}: ${v};`);
  const n = t.neutral[theme];
  for (const s of n.steps) lines.push(`  --c-ink-${s}: rgb(${n.ink} / ${s / 100});`);
  lines.push(`  --c-line: rgb(${n.ink} / ${theme === "light" ? 0.14 : 0.18});`);
  lines.push(`  --c-pressed: rgb(${n.ink} / ${theme === "light" ? 0.06 : 0.1});`);
  lines.push(`  --c-material: color-mix(in oklab, var(--c-bg-raised) ${theme === "light" ? 78 : 72}%, transparent);`);
  lines.push(`  color-scheme: ${theme};`);
  return lines;
}

export function buildCss(t: Tokens): string {
  const root: string[] = [];
  root.push(...themeVars(t, "light"));
  root.push(`  --font-sans: ${t.font.sans};`, `  --font-arabic-stack: ${t.font.arabic};`);
  for (const [k, v] of Object.entries(t.type.mobile)) root.push(`  --t-${k}: ${v / 16}rem;`);
  for (const [k, v] of Object.entries(t.type.desktop)) root.push(`  --td-${k}: ${v / 16}rem;`);
  for (const [k, v] of Object.entries(t.type.tracking)) root.push(`  --tracking-${k}: ${v};`);
  root.push(`  --space: ${t.space.unit}px;`, `  --margin: ${t.space["margin-phone"]}px;`);
  for (const [k, v] of Object.entries(t.radius)) root.push(`  --r-${k}: ${v}px;`);
  for (const [k, v] of Object.entries(t.shadow)) root.push(`  --shadow-${k}: ${v};`);
  for (const [k, v] of Object.entries(t.motion.duration)) root.push(`  --dur-${k}: ${v}ms;`);
  for (const [k, v] of Object.entries(t.motion.ease)) {
    if (typeof v === "string") root.push(`  --ease-${k}: ${v};`);
    else {
      const css = springToCss(v);
      root.push(`  --ease-${k}: ${css.easing};`, `  --dur-${k}: ${css.durationMs}ms;`);
    }
  }
  root.push(`  --press-scale: ${t.motion["press-scale"]};`, `  --touch-min: ${t.touch.min}px;`);

  const dark = themeVars(t, "dark");
  return (
    HEADER +
    `:root {\n${root.join("\n")}\n}\n\n` +
    `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n${dark.map((l) => "  " + l).join("\n")}\n  }\n}\n\n` +
    `:root[data-theme="dark"] {\n${dark.join("\n")}\n}\n\n` +
    `/* Reduced motion: movement becomes instant; opacity changes stay short. */\n` +
    `@media (prefers-reduced-motion: reduce) {\n  :root {\n    --dur-fast: 0ms; --dur-base: 0ms; --dur-panel: 0ms; --dur-route: 0ms; --dur-emphasized: 0ms;\n    --dur-spring: 0ms; --dur-spring-soft: 0ms; --dur-spring-bounce: 0ms; --press-scale: 1;\n  }\n}\n\n` +
    `/* Reduced transparency: materials become opaque. */\n` +
    `@media (prefers-reduced-transparency: reduce) {\n  :root { --c-material: var(--c-bg-raised); }\n}\n`
  );
}

export function buildTs(t: Tokens): string {
  const springs = Object.fromEntries(
    Object.entries(t.motion.ease)
      .filter((e): e is [string, Spring] => typeof e[1] !== "string")
      .map(([k, v]) => [k, { ...v, ...springToCss(v) }]),
  );
  const data = {
    color: t.color,
    type: t.type,
    radius: t.radius,
    duration: t.motion.duration,
    springs,
    contrastPairs: t.contrastPairs.pairs,
    touchMin: t.touch.min,
  };
  return HEADER.replace("/*", "//").replace(" */", "") + `export const tokens = ${JSON.stringify(data, null, 2)} as const;\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const t = loadTokens();
  writeFileSync(CSS_OUT, buildCss(t));
  writeFileSync(TS_OUT, buildTs(t));
  console.log("tokens: wrote src/tokens.css and src/tokens.ts");
}
