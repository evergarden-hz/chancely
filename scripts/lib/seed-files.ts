import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { z } from "zod";
import type { OPPORTUNITY_TYPES } from "../../src/lib/constants";
import { SeedFileSchema, type OpportunityInput } from "../../src/lib/schemas";

export const ROOT = path.resolve(import.meta.dirname, "..", "..");
export const SEED_DIR = path.join(ROOT, "data", "seed");
export const URL_CHECK_FILE = path.join(ROOT, "data", "url-check.json");

type OppType = (typeof OPPORTUNITY_TYPES)[number];

/** Seed file -> the only opportunity type allowed inside it. */
export const SEED_FILES: Record<string, OppType> = {
  "olympiads.json": "olympiad",
  "contests_grants.json": "contest_grant",
  "summer_programs.json": "summer_program",
  "scholarships.json": "scholarship",
};

export interface LoadedFile {
  file: string;
  type: OppType;
  exists: boolean;
  records: OpportunityInput[];
  errors: string[];
}

function formatIssues(file: string, raw: unknown[], error: z.ZodError): string[] {
  return error.issues.map((i) => {
    const [idx, ...rest] = i.path;
    const rec = typeof idx === "number" ? (raw[idx] as { slug?: string } | undefined) : undefined;
    const where = rec?.slug ? `${rec.slug}` : `#${String(idx)}`;
    return `${file} › ${where} › ${rest.join(".") || "(record)"}: ${i.message}`;
  });
}

export function loadSeedFiles(): LoadedFile[] {
  return Object.entries(SEED_FILES).map(([file, type]) => {
    const full = path.join(SEED_DIR, file);
    if (!existsSync(full)) return { file, type, exists: false, records: [], errors: [] };

    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(full, "utf8"));
    } catch (e) {
      return { file, type, exists: true, records: [], errors: [`${file}: invalid JSON: ${(e as Error).message}`] };
    }
    if (!Array.isArray(raw)) return { file, type, exists: true, records: [], errors: [`${file}: must be a JSON array`] };

    const parsed = SeedFileSchema.safeParse(raw);
    if (!parsed.success) return { file, type, exists: true, records: [], errors: formatIssues(file, raw, parsed.error) };

    const errors = parsed.data
      .filter((r) => r.type !== type)
      .map((r) => `${file} › ${r.slug} › type: "${r.type}" does not belong in ${file} (expected "${type}")`);
    return { file, type, exists: true, records: parsed.data, errors };
  });
}

/** Normalised URL for duplicate detection: no protocol, www, trailing slash, query or hash. */
export function normalizeUrl(u: string): string {
  const url = new URL(u);
  return (url.hostname.replace(/^www\./, "") + url.pathname.replace(/\/+$/, "")).toLowerCase();
}
