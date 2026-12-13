import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { DB } from "@/lib/db";
import * as schema from "@/lib/db/schema";

export async function freshDb(): Promise<DB> {
  const d = drizzle(new PGlite(), { schema });
  await migrate(d, { migrationsFolder: "./drizzle" });
  return d as unknown as DB;
}

let n = 0;
export async function makeUser(db: DB, handle: string | null = `user${++n}`, email?: string) {
  const id = `u${++n}`;
  await db.insert(schema.user).values({ id, name: "Test User", email: email ?? `${id}@example.com`, handle });
  return { id, handle, email: email ?? `${id}@example.com` };
}
