/**
 * Compares Postgres enums with src/lib/constants.ts.
 * Usage: npm run db:check-enums   (needs DATABASE_URL, defaults to the local Supabase DB)
 */
import pg from "pg";
import { DB_ENUMS } from "../src/lib/constants";

const url = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

async function main() {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const { rows } = await client.query<{ name: string; values: string[] }>(`
      select t.typname as name, array_agg(e.enumlabel order by e.enumsortorder)::text[] as values
        from pg_type t
        join pg_enum e on e.enumtypid = t.oid
        join pg_namespace n on n.oid = t.typnamespace
       where n.nspname = 'public'
       group by t.typname`);

    const db = new Map(rows.map((r) => [r.name, r.values]));
    const problems: string[] = [];

    for (const [name, values] of Object.entries(DB_ENUMS)) {
      const dbValues = db.get(name);
      if (!dbValues) {
        problems.push(`enum ${name}: missing in database`);
        continue;
      }
      if (dbValues.join(",") !== values.join(",")) {
        problems.push(`enum ${name}:\n  db: ${dbValues.join(", ")}\n  ts: ${values.join(", ")}`);
      }
      db.delete(name);
    }
    for (const name of db.keys()) problems.push(`enum ${name}: exists in database but not in constants.ts`);

    if (problems.length) {
      console.error(problems.join("\n"));
      process.exitCode = 1;
    } else {
      console.log(`OK: ${Object.keys(DB_ENUMS).length} enums match.`);
    }
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
