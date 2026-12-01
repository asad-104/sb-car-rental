#!/usr/bin/env node
// Fails when UI code uses a raw colour, font size or duration instead of a design token
// (apple-grade-ui section 2). Tokens live in packages/ui/tokens/tokens.json.
// A line may opt out with the comment `tokens-ok: <reason>` (e.g. a <meta> tag that needs a literal value).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const SCAN = ["apps/staff/app", "apps/staff/lib", "apps/web/app", "apps/web/lib", "packages/ui/src"];
const SKIP_FILES = new Set(["packages/ui/src/tokens.css", "packages/ui/src/tokens.ts"]);

// Staff screens written before the design system. Part 2 rebuilds them on tokens and removes them from this list.
const LEGACY = new Set([
  "apps/staff/app/(app)/cars/page.tsx",
  "apps/staff/app/(app)/cars/[id]/page.tsx",
  "apps/staff/app/(app)/cars/new/wizard.tsx",
  "apps/staff/app/(app)/me/page.tsx",
  "apps/staff/app/login/page.tsx",
  "apps/staff/app/login/login-form.tsx",
  "apps/staff/app/set-password/page.tsx",
  "apps/web/app/login/page.tsx",
  "apps/web/app/login/login-form.tsx",
  "apps/web/app/account/page.tsx",
]);

const PALETTE = "red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|white|black";
const RULES = [
  { name: "hex colour", re: /#[0-9a-fA-F]{3,8}\b(?![-\w])/ },
  { name: "rgb()/hsl() colour", re: /\b(?:rgba?|hsla?|oklch)\(\s*\d/ },
  { name: "Tailwind palette colour", re: new RegExp(`\\b(?:bg|text|ring|border|outline|fill|stroke|from|to|via|divide|decoration|accent|caret|shadow)-(?:${PALETTE})(?:-\\d{2,3})?\\b`) },
  { name: "raw font size", re: /\btext-\[\d/ },
  { name: "raw duration", re: /\bduration-\d+\b|\b\d+ms\b/ },
];

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(tsx?|css)$/.test(name) && !/\.test\.ts$/.test(name)) yield p;
  }
}

const problems = [];
for (const dir of SCAN) {
  for (const file of files(join(ROOT, dir))) {
    const rel = relative(ROOT, file);
    if (SKIP_FILES.has(rel) || LEGACY.has(rel)) continue;
    readFileSync(file, "utf8").split("\n").forEach((line, i) => {
      if (line.includes("tokens-ok:")) return;
      const code = line.replace(/\/\/.*$|\/\*.*?\*\//g, "");
      for (const r of RULES) if (r.re.test(code)) problems.push(`${rel}:${i + 1}  ${r.name}: ${line.trim().slice(0, 120)}`);
    });
  }
}

if (problems.length) {
  console.error(`Raw values outside the design tokens (${problems.length}):\n` + problems.join("\n"));
  process.exit(1);
}
console.log(`tokens OK: no raw colours, font sizes or durations in ${SCAN.join(", ")} (legacy screens skipped: ${LEGACY.size}).`);
