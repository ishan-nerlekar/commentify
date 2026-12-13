import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;

async function connect(): Promise<DB> {
  if (process.env.DATABASE_URL) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const postgres = (await import("postgres")).default;
    // prepare: false keeps it working behind Neon's pooled (pgbouncer) URL.
    return drizzle(postgres(process.env.DATABASE_URL, { prepare: false }), { schema }) as unknown as DB;
  }
  // No DATABASE_URL: a local embedded Postgres file, so `npm run dev` needs no setup.
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const d = drizzle(new PGlite("./.pglite"), { schema });
  await migrate(d, { migrationsFolder: "./drizzle" });
  return d as unknown as DB;
}

export const db: DB = await connect();

/** postgres.js returns rows as an array, PGlite as `{ rows }`. */
export function rowsOf<T>(result: unknown): T[] {
  return (Array.isArray(result) ? result : (result as { rows: T[] }).rows) as T[];
}
