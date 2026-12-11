import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createTestDatabase } from "./harness";

// Fixture terisolasi di PGlite; tidak pernah dikirim ke Supabase.
const owner = "00000000-0000-4000-8000-0000000000c1", stranger = "00000000-0000-4000-8000-0000000000c2";
const uuid = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`;
let db: PGlite;
const rpc = async <T = Record<string, unknown>>(user: string, sql: string, params: unknown[]) => (await asUser<{ r: T }>(db, user, sql, params)).rows[0].r;
const save = (req: number, d: Record<string, unknown>, ver: number | null = null, user = owner) => rpc(user, "select public.save_daily($1, $2::jsonb, $3) as r", [uuid(req), JSON.stringify(d), ver]);
const done = (op: number, id: string, date: string, v: boolean, user = owner) => rpc(user, "select public.set_daily_completion($1, $2, $3::date, $4) as r", [uuid(op), id, date, v]);
const list = () => rpc<{ dailies: Record<string, unknown>[]; completions: { daily_id: string; date: string }[] }>(owner, "select public.list_dailies() as r", []);
const day = async (n: number) => (await db.query<{ d: string }>("select (private.today() + $1::int)::text d", [n])).rows[0].d;
const dow = async (n: number) => (await db.query<{ w: number }>("select extract(dow from private.today() + $1::int)::int w", [n])).rows[0].w;

beforeAll(async () => {
  db = await createTestDatabase();
  await db.query("insert into auth.users values ($1,'owner@example.com',now()),($2,'other@example.com',now())", [owner, stranger]);
  await db.exec("insert into private.owner_allowlist values ('owner@example.com')");
});
afterAll(async () => { await db?.close(); });

describe("daily", () => {
  it("starts empty (no demo dailies)", async () => {
    expect(await list()).toEqual({ dailies: [], completions: [] });
  });
  it("creates once when retried and validates", async () => {
    const d = { id: uuid(1), name: " Push up 30× ", schedule: "daily", days: [], start_date: await day(-7) };
    expect(await save(10, d)).toMatchObject({ status: "created", replayed: false });
    expect(await save(10, d)).toMatchObject({ status: "created", replayed: true });
    expect((await list()).dailies).toEqual([expect.objectContaining({ name: "Push up 30×", schedule: "daily", days: [] })]);
    await expect(save(11, { ...d, id: uuid(2), name: "" })).rejects.toThrow(/name/);
    await expect(save(12, { ...d, id: uuid(2), schedule: "days", days: [] })).rejects.toThrow(/days/);
    await expect(save(13, { ...d, id: uuid(2), schedule: "days", days: [7] })).rejects.toThrow(/days/);
    await expect(save(14, { ...d, id: uuid(2), start_date: null })).rejects.toThrow(/start_date/);
  });
  it("completion is a desired state: repeating it is safe, one per date", async () => {
    const t = await day(0);
    await done(20, uuid(1), t, true);
    await done(21, uuid(1), t, true);
    expect((await list()).completions).toEqual([{ daily_id: uuid(1), date: t }]);
    await done(22, uuid(1), t, false);
    await done(23, uuid(1), t, false);
    expect((await list()).completions).toEqual([]);
    await expect(done(24, uuid(1), await day(1), true)).rejects.toThrow(/date_future/);
    await expect(done(25, uuid(1), await day(-30), true)).rejects.toThrow(/date_not_scheduled/);
  });
  it("respects specific weekdays and archiving keeps history", async () => {
    const w = await dow(0), other = (w + 1) % 7;
    await save(30, { id: uuid(3), name: "Baca buku", schedule: "days", days: [w], start_date: await day(-14) });
    await done(31, uuid(3), await day(0), true);
    await expect(done(32, uuid(3), await day(-6), true)).rejects.toThrow(/date_not_scheduled/); // hari lain
    expect(other).not.toBe(w);
    await rpc(owner, "select public.set_daily_archived($1, $2, $3, $4) as r", [uuid(33), uuid(3), 1, true]);
    const l = await list();
    expect(l.dailies.find(d => d.id === uuid(3))).toMatchObject({ archived_on: await day(0) });
    expect(l.completions).toContainEqual({ daily_id: uuid(3), date: await day(0) });
    await expect(save(34, { id: uuid(3), name: "Baca", schedule: "daily", days: [], start_date: await day(0) }, 1)).rejects.toThrow(/version_conflict/);
  });
  it("denies another user and anon", async () => {
    await expect(save(40, { id: uuid(9), name: "x", schedule: "daily", days: [], start_date: await day(0) }, null, stranger)).rejects.toThrow(/Owner access/);
    await expect(done(41, uuid(1), await day(0), true, stranger)).rejects.toThrow(/Owner access/);
    expect((await asUser(db, stranger, "select * from public.dailies")).rows).toEqual([]);
    await expect(asUser(db, stranger, "insert into public.daily_completions values ($1, $2, current_date, $1)", [uuid(1), stranger])).rejects.toThrow();
    await db.exec("set role anon");
    try { await expect(db.query("select public.list_dailies()")).rejects.toThrow(); } finally { await db.exec("reset role"); }
  });
});
