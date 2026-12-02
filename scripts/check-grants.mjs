// Every table created in supabase/migrations must grant SELECT to `authenticated` explicitly.
//
// The local Supabase stack gives new public tables default privileges, so a missing GRANT goes unnoticed locally
// (and in pgTAP), but hosted projects do not: the table then fails online with "permission denied". This shipped
// once for public.profiles. RLS still decides which rows each person sees; this only checks the table-level grant.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = "supabase/migrations";
const sql = readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort()
  .map((f) => readFileSync(join(dir, f), "utf8"))
  .join("\n")
  .replace(/--[^\n]*/g, ""); // drop comments

const tables = [...sql.matchAll(/create table (?:if not exists )?public\.(\w+)/gi)].map((m) => m[1]);
const granted = new Set();
for (const m of sql.matchAll(/grant\s+([^;]*?)\s+on\s+(?:table\s+)?([^;]*?)\s+to\s+([^;]*?);/gis)) {
  const [, privileges, objects, roles] = m;
  if (!/\bselect\b|\ball\b/i.test(privileges) || !/\bauthenticated\b/i.test(roles)) continue;
  for (const o of objects.matchAll(/public\.(\w+)/gi)) granted.add(o[1]);
}

const missing = tables.filter((t) => !granted.has(t));
if (missing.length) {
  console.error(`These tables never grant SELECT to authenticated (they fail on hosted Supabase): ${missing.join(", ")}`);
  console.error("Add e.g. `grant select on public.<table> to authenticated;` in a migration; RLS still limits the rows.");
  process.exit(1);
}
console.log(`grants OK: all ${tables.length} tables grant SELECT to authenticated explicitly.`);
