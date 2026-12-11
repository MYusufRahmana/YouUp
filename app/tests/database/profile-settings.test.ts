import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createTestDatabase } from "./harness";

// Fixture terisolasi di PGlite; tidak pernah dikirim ke Supabase.
const owner = "00000000-0000-4000-8000-0000000000a1", stranger = "00000000-0000-4000-8000-0000000000a2";
let db: PGlite;
const call = (id: string, name: string | null, scale: number | null, anim: boolean | null) =>
  asUser<{ r: { display_name: string; flame_scale: number; animations: boolean } }>(db, id, "select public.update_profile_settings($1, $2, $3) as r", [name, scale, anim]);

beforeAll(async () => {
  db = await createTestDatabase();
  await db.query("insert into auth.users values ($1,'owner@example.com',now()),($2,'other@example.com',now())", [owner, stranger]);
  await db.exec("insert into private.owner_allowlist values ('owner@example.com')");
});
afterAll(async () => { await db?.close(); });

describe("update_profile_settings", () => {
  it("starts without any profile row", async () => {
    expect((await db.query<{ n: number }>("select count(*)::int n from public.profiles")).rows[0].n).toBe(0);
  });
  it("saves the owner's desired settings and is safe to repeat", async () => {
    const a = await call(owner, "  Yusuf ", 1.15, false);
    expect(a.rows[0].r).toEqual({ display_name: "Yusuf", flame_scale: 1.15, animations: false });
    await call(owner, "Yusuf", 1.15, false);
    const rows = await asUser<{ display_name: string; flame_scale: string; animations: boolean }>(db, owner, "select display_name, flame_scale, animations from public.profiles");
    expect(rows.rows).toEqual([{ display_name: "Yusuf", flame_scale: "1.15", animations: false }]);
  });
  it("rejects out-of-range values", async () => {
    await expect(call(owner, "", 1, true)).rejects.toThrow(/display_name/);
    await expect(call(owner, "x".repeat(25), 1, true)).rejects.toThrow(/display_name/);
    await expect(call(owner, "Ok", 1.4, true)).rejects.toThrow(/flame_scale/);
    await expect(call(owner, "Ok", 0.6, true)).rejects.toThrow(/flame_scale/);
    await expect(call(owner, "Ok", 1, null)).rejects.toThrow(/animations/);
  });
  it("denies other users and anon", async () => {
    await expect(call(stranger, "Hacker", 1, true)).rejects.toThrow();
    await db.exec("set role anon");
    try { await expect(db.query("select public.update_profile_settings('x', 1, true)")).rejects.toThrow(); }
    finally { await db.exec("reset role"); }
    const rows = await db.query<{ display_name: string }>("select display_name from public.profiles");
    expect(rows.rows).toEqual([{ display_name: "Yusuf" }]);
  });
});
