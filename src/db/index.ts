import path from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

const g = globalThis as unknown as { __db?: Promise<Db> };

async function connect(): Promise<Db> {
  if (process.env.DATABASE_URL) {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const postgres = (await import("postgres")).default;
    // prepare:false: pooled (transaction-mode) Postgres URLs such as Neon's reject prepared statements
    return drizzle(postgres(process.env.DATABASE_URL, { prepare: false }), { schema }) as unknown as Db;
  }
  if (process.env.VERCEL) throw new Error("DATABASE_URL is not set. Connect a Neon database in the Vercel project (Storage).");
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const db = drizzle(new PGlite(process.env.PGLITE_DIR ?? "./.pglite"), { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  return db as unknown as Db;
}

export function getDb(): Promise<Db> {
  return (g.__db ??= connect());
}
