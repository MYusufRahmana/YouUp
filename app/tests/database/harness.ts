// Database uji terisolasi (PGlite in-memory). Tidak pernah terhubung ke Supabase.
import { PGlite } from "@electric-sql/pglite";
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const migrationsDir = fileURLToPath(new URL("../../supabase/migrations/", import.meta.url));

export async function migrationFiles(): Promise<string[]> {
  return (await readdir(migrationsDir)).filter(f => f.endsWith(".sql")).sort();
}

export async function createTestDatabase(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create schema auth;
    create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to authenticated;
  `);
  for (const file of await migrationFiles()) {
    await db.exec(await readFile(migrationsDir + file, "utf8"));
  }
  return db;
}

export async function asUser<T = Record<string, unknown>>(db: PGlite, id: string, query: string, params: unknown[] = []) {
  await db.exec("set role authenticated");
  try {
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
    return await db.query<T>(query, params);
  } finally {
    await db.exec("reset role");
  }
}
