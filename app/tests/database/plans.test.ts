import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createTestDatabase } from "./harness";

// Fixture terisolasi di PGlite; tidak pernah dikirim ke Supabase.
const owner = "00000000-0000-4000-8000-0000000000b1", stranger = "00000000-0000-4000-8000-0000000000b2";
const uuid = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`;
let db: PGlite;
type J = Record<string, unknown>;
const rpc = async <T = J>(user: string, sql: string, params: unknown[]) => (await asUser<{ r: T }>(db, user, sql, params)).rows[0].r;
const saveEvent = (user: string, req: number, ev: J, ver: number | null = null) => rpc(user, "select public.save_event($1, $2::jsonb, $3) as r", [uuid(req), JSON.stringify(ev), ver]);
const saveProgram = (user: string, req: number, p: J, ver: number | null = null) => rpc(user, "select public.save_program($1, $2::jsonb, $3) as r", [uuid(req), JSON.stringify(p), ver]);
const schedule = (req: number, id: string, ver: number, start: string | null) => rpc(owner, "select public.set_program_schedule($1, $2, $3, $4::date) as r", [uuid(req), id, ver, start]);
const plans = () => rpc<{ events: J[]; programs: (J & { sessions: J[] })[]; today: string }>(owner, "select public.list_plans() as r", []);
const today = async () => (await db.query<{ d: string }>("select private.today()::text d")).rows[0].d;
const add = async (days: number) => (await db.query<{ d: string }>("select (private.today() + $1::int)::text d", [days])).rows[0].d;
const run = (id: number, wd = 2) => ({ id: uuid(id), weekday: wd, sport_id: "run", name: "Lari santai", distance_m: 5000 });

beforeAll(async () => {
  db = await createTestDatabase();
  await db.query("insert into auth.users values ($1,'owner@example.com',now()),($2,'other@example.com',now())", [owner, stranger]);
  await db.exec("insert into private.owner_allowlist values ('owner@example.com')");
});
afterAll(async () => { await db?.close(); });

describe("events", () => {
  it("starts empty (no demo events)", async () => {
    expect((await plans()).events).toEqual([]);
    expect((await db.query<{ n: number }>("select count(*)::int n from public.events")).rows[0].n).toBe(0);
  });
  it("creates once even when the same request is retried", async () => {
    const ev = { id: uuid(1), sport_id: "run", name: " Fun run 10K ", event_date: await add(20), distance_m: 10000, status: "registered", target_s: 3600 };
    const a = await saveEvent(owner, 100, ev);
    const b = await saveEvent(owner, 100, ev);
    expect(a).toMatchObject({ status: "created", version: 1, replayed: false });
    expect(b).toMatchObject({ status: "created", version: 1, replayed: true });
    const list = (await plans()).events;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: "Fun run 10K", distance_m: 10000, status: "registered", target_s: 3600 });
  });
  it("validates fields on the server", async () => {
    const base = { id: uuid(2), sport_id: "run", name: "X", event_date: await add(3) };
    await expect(saveEvent(owner, 101, { ...base, name: "" })).rejects.toThrow(/name/);
    await expect(saveEvent(owner, 102, { ...base, name: "x".repeat(61) })).rejects.toThrow(/name/);
    await expect(saveEvent(owner, 103, { ...base, event_date: null })).rejects.toThrow(/event_date/);
    await expect(saveEvent(owner, 104, { ...base, sport_id: "padel", distance_m: 5000 })).rejects.toThrow(/distance_m/);
    await expect(saveEvent(owner, 105, { ...base, target_s: 1800 })).rejects.toThrow(/target_s/);
    await expect(saveEvent(owner, 106, { ...base, distance_m: 5000, result_s: 1500 })).rejects.toThrow(/result/);
    await expect(saveEvent(owner, 107, { ...base, location: "y".repeat(41) })).rejects.toThrow(/location/);
  });
  it("accepts a result only once the date has arrived, and checks versions on edit", async () => {
    const ev = { id: uuid(3), sport_id: "padel", name: "Turnamen padel", event_date: await add(-2), result_text: "Semifinal" };
    expect(await saveEvent(owner, 108, ev)).toMatchObject({ status: "created" });
    await expect(saveEvent(owner, 109, { ...ev, name: "Lain" }, null)).rejects.toThrow(/version_conflict/);
    expect(await saveEvent(owner, 110, { ...ev, name: "Turnamen padel kantor" }, 1)).toMatchObject({ status: "updated", version: 2 });
  });
  it("denies another user and anon", async () => {
    await expect(saveEvent(stranger, 111, { id: uuid(4), sport_id: "run", name: "X", event_date: await add(1) })).rejects.toThrow(/Owner access/);
    await expect(asUser(db, stranger, "select public.list_plans()")).rejects.toThrow(/Owner access/);
    expect((await asUser(db, stranger, "select * from public.events")).rows).toEqual([]);
    await expect(asUser(db, stranger, "delete from public.events")).rejects.toThrow();
    await db.exec("set role anon");
    try { await expect(db.query("select public.list_plans()")).rejects.toThrow(); } finally { await db.exec("reset role"); }
  });
});

describe("programs", () => {
  it("rejects a program without training sessions and does not create it", async () => {
    await expect(saveProgram(owner, 200, { id: uuid(20), name: "Kosong", weeks: 8, start_date: null, sessions: [] })).rejects.toThrow(/sessions/);
    await expect(saveProgram(owner, 201, { id: uuid(20), name: "Istirahat saja", weeks: 8, start_date: null, sessions: [{ id: uuid(21), weekday: 0, sport_id: "rest", name: "Istirahat" }] })).rejects.toThrow(/sessions/);
    expect((await plans()).programs).toEqual([]);
  });
  it("saves a program with sessions once even when the save is repeated", async () => {
    const p = { id: uuid(30), name: "Persiapan 10K", template: "10k", weeks: 8, start_date: null, sessions: [run(31), { id: uuid(32), weekday: 1, sport_id: "gym", name: "Gym", duration_min: 45, exercises: [{ name: "Squat", sets: 3, reps: 8 }] }] };
    const a = await saveProgram(owner, 300, p);
    const b = await saveProgram(owner, 300, p);
    expect(a).toMatchObject({ status: "created", replayed: false });
    expect(b).toMatchObject({ status: "created", replayed: true });
    const list = (await plans()).programs;
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: "Persiapan 10K", start_date: null, weeks: 8 });
    expect(list[0].sessions).toHaveLength(2);
  });
  it("keeps only one program per date when activating", async () => {
    const t = await today();
    const a = { id: uuid(40), name: "A", weeks: 8, start_date: await add(-14), sessions: [run(41)] };
    expect(await saveProgram(owner, 400, a)).toMatchObject({ changes: [] });
    const later = { id: uuid(50), name: "B", weeks: 4, start_date: await add(30), sessions: [run(51)] };
    await saveProgram(owner, 401, later);
    // Aktifkan program 10K mulai hari ini: A berakhir kemarin, B (terjadwal setelahnya) kembali tersimpan.
    const r = await schedule(402, uuid(30), 1, t);
    expect((r as { changes: J[] }).changes).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "A", change: "ended" }), expect.objectContaining({ name: "B", change: "unscheduled" })]));
    const list = (await plans()).programs;
    const byName = Object.fromEntries(list.map(p => [p.name, p]));
    expect(byName["Persiapan 10K"]).toMatchObject({ start_date: t, end_on: null });
    expect(byName["A"]).toMatchObject({ end_on: await add(-1) });
    expect(byName["B"]).toMatchObject({ start_date: null });
  });
  it("stops as a desired state (not a toggle) and deletes with versions", async () => {
    const r = await schedule(403, uuid(30), 2, null) as { version: number };
    const again = await schedule(403, uuid(30), 2, null) as { replayed: boolean };
    expect(again.replayed).toBe(true);
    expect((await plans()).programs.find(p => p.id === uuid(30))).toMatchObject({ start_date: null });
    await expect(rpc(owner, "select public.delete_program($1, $2, $3) as r", [uuid(404), uuid(30), 1])).rejects.toThrow(/version_conflict/);
    expect(await rpc(owner, "select public.delete_program($1, $2, $3) as r", [uuid(405), uuid(30), r.version])).toMatchObject({ deleted: true });
    expect((await db.query<{ n: number }>("select count(*)::int n from public.program_sessions where program_id = $1", [uuid(30)])).rows[0].n).toBe(0);
  });
  it("detaches a linked program and ends it on the event date when the event is deleted", async () => {
    const evDate = await add(40);
    await saveEvent(owner, 500, { id: uuid(60), sport_id: "run", name: "Half", event_date: evDate, distance_m: 21100 });
    await saveProgram(owner, 501, { id: uuid(61), name: "Menuju Half", event_id: uuid(60), weeks: 8, start_date: await add(1), sessions: [run(62)] });
    await expect(saveProgram(owner, 502, { id: uuid(63), name: "Telat", event_id: uuid(60), start_date: await add(41), sessions: [run(64)] })).rejects.toThrow(/start_date/);
    await rpc(owner, "select public.delete_event($1, $2, $3) as r", [uuid(503), uuid(60), 1]);
    expect((await plans()).programs.find(p => p.id === uuid(61))).toMatchObject({ event_id: null, end_on: evDate });
  });
  it("denies another user", async () => {
    await expect(saveProgram(stranger, 600, { id: uuid(70), name: "X", weeks: 4, start_date: null, sessions: [run(71)] })).rejects.toThrow(/Owner access/);
    expect((await asUser(db, stranger, "select * from public.programs")).rows).toEqual([]);
    await expect(asUser(db, stranger, "update public.programs set name = 'x'")).rejects.toThrow();
  });
});
