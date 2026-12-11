/**
 * Validates data/seed/*.json.
 *
 *   npm run seed:validate                 schema, dates, duplicates
 *   npm run seed:validate -- --check-urls also opens every URL and writes data/url-check.json
 *
 * Exit code 1 if there are errors. Warnings do not fail the run.
 */
import { writeFileSync } from "node:fs";
import { VERIFICATION_TTL_DAYS } from "../src/lib/constants";
import { daysBetween, todayInTashkent, type OpportunityInput } from "../src/lib/schemas";
import { URL_CHECK_FILE, loadSeedFiles, normalizeUrl } from "./lib/seed-files";
import { checkUrls, type UrlCheck } from "./lib/url-check";

const checkUrlsFlag = process.argv.includes("--check-urls");
const today = todayInTashkent();

const errors: string[] = [];
const warnings: string[] = [];

const files = loadSeedFiles();
const all: OpportunityInput[] = [];

for (const f of files) {
  if (!f.exists) {
    warnings.push(`${f.file}: file not found (skipped)`);
    continue;
  }
  errors.push(...f.errors);
  all.push(...f.records);
}

// --- Cross-file checks -------------------------------------------------------
const bySlug = new Map<string, number>();
const byUrl = new Map<string, string>();
for (const o of all) {
  bySlug.set(o.slug, (bySlug.get(o.slug) ?? 0) + 1);

  const key = normalizeUrl(o.official_url);
  const other = byUrl.get(key);
  if (other) warnings.push(`${o.slug}: same official_url as ${other} — make sure it is not a duplicate`);
  else byUrl.set(key, o.slug);
}
for (const [slug, n] of bySlug) if (n > 1) errors.push(`${slug}: slug used ${n} times across files`);

// --- Per-record content checks ------------------------------------------------
const sentenceCount = (s: string) => s.split(/[.!?…]+(?:\s|$)/).filter((x) => x.trim().length > 0).length;

for (const o of all) {
  const p = o.slug;

  if (o.status === "published" && o.application_deadline && o.application_deadline < today && !o.is_recurring)
    errors.push(`${p}: one-off programme with a past deadline must not be published`);

  if (o.application_deadline && o.application_deadline < today && o.is_recurring && o.verification_status === "verified")
    warnings.push(`${p}: deadline passed — dates of the next cycle should be checked (needs_check)`);

  if (o.last_verified_at && daysBetween(o.last_verified_at, today) > VERIFICATION_TTL_DAYS)
    warnings.push(`${p}: last verified more than ${VERIFICATION_TTL_DAYS} days ago`);

  for (const lang of ["uz", "ru", "en"] as const) {
    const n = sentenceCount(o.description[lang]);
    if (n > 5) warnings.push(`${p}: description.${lang} has ${n} sentences (spec: 2–4)`);
    if (o.short_description[lang].length > 200) warnings.push(`${p}: short_description.${lang} is longer than 200 chars`);
  }

  // Latin Uzbek: Cyrillic in the uz text is a sign of a wrong language / script.
  for (const field of ["title", "short_description", "description"] as const) {
    if (/[Ѐ-ӿ]/.test(o[field].uz)) errors.push(`${p}: ${field}.uz contains Cyrillic (Uzbek must be Latin)`);
  }

  if (o.application_mode === "direct" && o.is_recurring && !o.application_deadline && !o.typical_deadline_month && !o.tags.includes("rolling"))
    errors.push(`${p}: recurring direct application without a deadline needs typical_deadline_month`);
}

// --- Optional URL checks -------------------------------------------------------
let urlResults: UrlCheck[] = [];
if (checkUrlsFlag) {
  const urls = new Map<string, Set<string>>();
  for (const o of all) {
    for (const u of [o.official_url, o.application_url, ...o.sources]) {
      if (!u) continue;
      if (!urls.has(u)) urls.set(u, new Set());
      urls.get(u)!.add(o.slug);
    }
  }
  console.log(`Checking ${urls.size} URLs…`);
  urlResults = await checkUrls([...urls.keys()]);
  for (const r of urlResults) {
    if (!r.ok) {
      const who = [...(urls.get(r.url) ?? [])].join(", ");
      warnings.push(`URL ${r.status ?? r.error} ${r.url} (${who})`);
    }
  }
  writeFileSync(
    URL_CHECK_FILE,
    JSON.stringify(
      {
        checked_at: new Date().toISOString(),
        results: urlResults.map((r) => ({ ...r, slugs: [...(urls.get(r.url) ?? [])] })),
      },
      null,
      2,
    ) + "\n",
  );
}

// --- Output ------------------------------------------------------------------
const counts = files
  .filter((f) => f.exists)
  .map((f) => `${f.file}: ${f.records.length}`)
  .join(", ");

if (warnings.length) console.warn(`\nWarnings (${warnings.length}):\n  ` + warnings.join("\n  "));
if (errors.length) console.error(`\nErrors (${errors.length}):\n  ` + errors.join("\n  "));
console.log(`\nRecords: ${all.length} (${counts || "no files"})`);
if (checkUrlsFlag) {
  const bad = urlResults.filter((r) => !r.ok).length;
  console.log(`URLs: ${urlResults.length - bad} ok, ${bad} failed → ${URL_CHECK_FILE}`);
}
console.log(errors.length ? "\nFAILED" : "\nOK");
process.exitCode = errors.length ? 1 : 0;
