/**
 * Loads data/seed/*.json into the database.
 *
 *   npm run seed:import                (DATABASE_URL from .env, else the local Supabase DB)
 *
 * Upsert by slug: running it again updates records instead of duplicating them.
 * Fields owned by the server (link health, timestamps) are never overwritten.
 * Records are validated first; nothing is written if any file is invalid.
 */
import pg from "pg";
import type { OpportunityInput } from "../src/lib/schemas";
import { loadSeedFiles } from "./lib/seed-files";

try {
  process.loadEnvFile?.();
} catch {
  /* no .env: fine for the local database */
}
const url = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

const files = loadSeedFiles();
const errors = files.flatMap((f) => f.errors);
if (errors.length) {
  console.error("Seed data is invalid, nothing imported. Run `npm run seed:validate` for details.\n  " + errors.slice(0, 20).join("\n  "));
  process.exit(1);
}
const records = files.flatMap((f) => f.records);

// Column -> SQL cast. Order matters: it defines $1..$n.
const COLUMNS: [keyof OpportunityInput, string][] = [
  ["slug", "text"],
  ["type", "public.opportunity_type"],
  ["title", "jsonb"],
  ["short_description", "jsonb"],
  ["description", "jsonb"],
  ["organizer", "text"],
  ["country", "text"],
  ["city", "text"],
  ["format", "public.opportunity_format"],
  ["level", "public.opportunity_level"],
  ["subjects", "public.subject[]"],
  ["grade_min", "smallint"],
  ["grade_max", "smallint"],
  ["age_min", "smallint"],
  ["age_max", "smallint"],
  ["open_to_uzbekistan", "boolean"],
  ["cost_type", "public.cost_type"],
  ["fee_amount", "numeric"],
  ["fee_currency", "text"],
  ["funding", "public.funding_type"],
  ["language_requirements", "jsonb"],
  ["min_english_level", "public.english_level"],
  ["eligibility_notes", "jsonb"],
  ["application_deadline", "date"],
  ["deadline_note", "jsonb"],
  ["event_start", "date"],
  ["event_end", "date"],
  ["is_recurring", "boolean"],
  ["application_mode", "public.application_mode"],
  ["typical_deadline_month", "smallint"],
  ["official_url", "text"],
  ["application_url", "text"],
  ["sources", "text[]"],
  ["last_verified_at", "date"],
  ["verification_status", "public.verification_status"],
  ["requirements", "jsonb"],
  ["requirements_sources", "text[]"],
  ["requirements_verified_at", "date"],
  ["tags", "text[]"],
  ["status", "public.publication_status"],
];

const names = COLUMNS.map(([c]) => c).join(", ");
const values = COLUMNS.map(([, cast], i) => `$${i + 1}::${cast}`).join(", ");
const updates = COLUMNS.filter(([c]) => c !== "slug")
  .map(([c]) => `${c} = excluded.${c}`)
  .join(",\n    ");

// `xmax = 0` is true only for freshly inserted rows: tells insert from update.
const SQL = `
  insert into public.opportunities (${names})
  values (${values})
  on conflict (slug) do update set
    ${updates}
  returning (xmax = 0) as inserted`;

const toParam = (v: unknown) => (v !== null && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v);

const client = new pg.Client({ connectionString: url });
await client.connect();
let inserted = 0;
let updated = 0;
try {
  await client.query("begin");
  for (const r of records) {
    const params = COLUMNS.map(([c]) => toParam(r[c]));
    const res = await client.query<{ inserted: boolean }>(SQL, params);
    if (res.rows[0]?.inserted) inserted++;
    else updated++;
  }
  await client.query("commit");
} catch (e) {
  await client.query("rollback").catch(() => {});
  console.error("Import failed, transaction rolled back:", (e as Error).message);
  process.exitCode = 1;
} finally {
  await client.end();
}

if (!process.exitCode) {
  const target = new URL(url).host;
  console.log(`Imported ${records.length} records into ${target}: ${inserted} new, ${updated} updated.`);
}
