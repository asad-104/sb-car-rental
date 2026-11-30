// Fails if a secret-looking value or service-role reference appears in the Next.js apps or shared packages.
// Secrets belong only in Supabase Edge Function secrets.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["apps", "packages"];
const SKIP = new Set(["node_modules", ".next", ".turbo", "dist", "coverage"]);
const PATTERNS = [
  /SERVICE_ROLE/i,
  /SUPABASE_SECRET/i,
  /\bsb_secret_[A-Za-z0-9_-]+/,
  /BILLPLZ_(API|X_SIGNATURE)_KEY/i,
  /TWILIO_AUTH_TOKEN/i,
  /RESEND_API_KEY/i,
];

const hits = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(m?[jt]sx?|json|env.*|example)$/.test(name) || name.startsWith(".env")) {
      const text = readFileSync(path, "utf8");
      for (const re of PATTERNS) if (re.test(text)) hits.push(`${path}: matches ${re}`);
    }
  }
}
for (const root of ROOTS) walk(root);

if (hits.length) {
  console.error("Secret references found outside supabase/functions:\n" + hits.join("\n"));
  process.exit(1);
}
console.log("No secret references in apps/ or packages/.");
