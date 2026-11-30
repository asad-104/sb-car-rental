// Fails if the staff app's English and Arabic message files don't have exactly the same keys.
import { readFileSync } from "node:fs";

const load = (l) => JSON.parse(readFileSync(`apps/staff/messages/${l}.json`, "utf8"));
const keys = (obj, prefix = "") =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );

const en = new Set(keys(load("en")));
const ar = new Set(keys(load("ar")));
const missingInAr = [...en].filter((k) => !ar.has(k));
const missingInEn = [...ar].filter((k) => !en.has(k));

if (missingInAr.length || missingInEn.length) {
  if (missingInAr.length) console.error("Missing in ar.json:\n  " + missingInAr.join("\n  "));
  if (missingInEn.length) console.error("Missing in en.json:\n  " + missingInEn.join("\n  "));
  process.exit(1);
}
console.log(`i18n OK: ${en.size} keys in both en and ar.`);
