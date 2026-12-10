import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
let db: PGlite;
const owner="00000000-0000-4000-8000-000000000001", stranger="00000000-0000-4000-8000-000000000002";
async function asUser(id:string,query:string) {
 await db.exec("set role authenticated");
 try {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)",[id]);
  return await db.query(query);
 } finally { await db.exec("reset role"); }
}
beforeAll(async () => {
 db=new PGlite();
 await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key,email text,email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as
   $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth,public to authenticated;
 `);
 await db.exec(await readFile(fileURLToPath(new URL("../../supabase/migrations/202612100001_foundation.sql",import.meta.url)),"utf8"));
});
afterAll(async () => { await db?.close(); });
describe("empty database and owner access", () => {
 it("creates no rows in a clean database",async () => {
  for(const table of ["public.profiles","public.sports","private.owner_allowlist"]) {
   expect((await db.query<{count:number}>(`select count(*)::int as count from ${table}`)).rows[0].count).toBe(0);
  }
 });
 it("denies access until owner setup",async () => {
  expect((await asUser(owner,"select public.owner_access() as allowed")).rows).toEqual([{allowed:false}]);
  await expect(asUser(owner,"select public.ensure_profile()")).rejects.toThrow();
 });
 it("creates the verified owner's profile once",async () => {
  // Isolated test fixtures; never sent to Supabase.
  await db.query("insert into auth.users values ($1,'owner@example.com',now()),($2,'other@example.com',now())",[owner,stranger]);
  await db.exec("insert into private.owner_allowlist values ('owner@example.com')");
  await asUser(owner,"select public.ensure_profile()");
  await asUser(owner,"select public.ensure_profile()");
  expect((await db.query<{count:number}>("select count(*)::int as count from public.profiles")).rows[0].count).toBe(1);
  expect((await asUser(owner,"select user_id from public.profiles")).rows).toEqual([{user_id:owner}]);
 });
 it("blocks another authenticated user",async () => {
  expect((await asUser(stranger,"select user_id from public.profiles")).rows).toEqual([]);
  await expect(asUser(stranger,"select public.ensure_profile()")).rejects.toThrow();
  await expect(asUser(stranger,"select * from private.owner_allowlist")).rejects.toThrow();
 });
 it("denies direct table writes even from the owner",async () => {
  await expect(asUser(owner,"update public.profiles set display_name='Bypass'")).rejects.toThrow();
  await expect(asUser(owner,"insert into public.sports values ('run','Lari','run','required',true,0,true)")).rejects.toThrow();
 });
 it("denies unverified owners",async () => {
  await db.exec("update auth.users set email_confirmed_at=null where email='owner@example.com'");
  expect((await asUser(owner,"select public.owner_access() as allowed")).rows).toEqual([{allowed:false}]);
  expect((await asUser(owner,"select * from public.profiles")).rows).toEqual([]);
  await expect(asUser(owner,"select public.ensure_profile()")).rejects.toThrow();
 });
 it("denies anonymous table and RPC access",async () => {
  await db.exec("set role anon");
  try {
   await expect(db.exec("select * from public.profiles")).rejects.toThrow();
   await expect(db.exec("select public.ensure_profile()")).rejects.toThrow();
  } finally { await db.exec("reset role"); }
 });
});
