import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { addDays, dateInZone } from "@/domain/dates";
import { asUser, createTestDatabase } from "./harness";

// Fixture uji hanya ada di database PGlite ini.
const owner = "00000000-0000-4000-8000-0000000000a1";
const second = "00000000-0000-4000-8000-0000000000a2"; // pemilik lain (di-allowlist) untuk uji isolasi per user_id
const stranger = "00000000-0000-4000-8000-0000000000a3"; // tidak di-allowlist
let db: PGlite;
const today = dateInZone();

type Json = Record<string, unknown>;
async function save(user: string, activity: Json, expected: number | null = null, requestId = randomUUID()) {
  const r = await asUser<{ r: Json }>(db, user, "select public.save_activity($1::uuid, $2::jsonb, $3::int) as r", [requestId, JSON.stringify(activity), expected]);
  return r.rows[0].r;
}
async function list(user: string, from: string | null = null, to: string | null = null, sport: string | null = null) {
  const r = await asUser<{ r: { items: Json[]; total: number } }>(db, user, "select public.list_activities($1::date, $2::date, $3) as r", [from, to, sport]);
  return r.rows[0].r;
}
async function count(table: string) {
  return (await db.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0].n;
}
async function errorCode(p: Promise<unknown>): Promise<string> {
  try { await p; } catch (e) { return `${(e as { code?: string }).code}:${(e as Error).message}`; }
  return "no-error";
}
const run = (over: Json = {}): Json => ({
  id: randomUUID(), sport_id: "run", activity_date: today, name: "", distance_m: 5200,
  run: { time_s: 2028, time_kind: "moving", continuity: "unknown", rpe: null }, ...over
});

beforeAll(async () => {
  db = await createTestDatabase();
  await db.query("insert into auth.users values ($1,'owner@example.com',now()),($2,'second@example.com',now()),($3,'stranger@example.com',now())", [owner, second, stranger]);
  await db.exec("insert into private.owner_allowlist values ('owner@example.com'),('second@example.com')");
});
afterAll(async () => { await db?.close(); });

describe("migrasi T2", () => {
  it("tidak memasukkan data contoh", async () => {
    const fresh = await createTestDatabase();
    try {
      for (const t of ["public.sports", "public.activities", "public.run_details", "public.exercise_catalog", "public.gym_exercises", "public.gym_sets", "public.change_log", "private.activity_requests"]) {
        expect((await fresh.query<{ n: number }>(`select count(*)::int as n from ${t}`)).rows[0].n, t).toBe(0);
      }
    } finally { await fresh.close(); }
    const seed = await readFile(fileURLToPath(new URL("../../supabase/seed.sql", import.meta.url)), "utf8");
    expect(seed).not.toMatch(/\binsert\b/i);
  });
});

describe("simpan aktivitas", () => {
  it("lari 5,2 km 33:48 tersimpan; nama kosong memakai nama olahraga; jenis olahraga diaktifkan eksplisit", async () => {
    expect(await count("public.sports")).toBe(0);
    const a = run();
    const r = await save(owner, a);
    expect(r).toMatchObject({ id: a.id, version: 1, status: "created", replayed: false });
    const item = (await list(owner)).items.find(x => x.id === a.id)!;
    expect(item).toMatchObject({ name: "Lari", distance_m: 5200, duration_s: 2028, sport_id: "run", run: { time_s: 2028, time_kind: "moving", continuity: "unknown", rpe: null } });
    expect((await db.query("select id from public.sports")).rows).toEqual([{ id: "run" }]);
  });

  it("tidak menganggap nonstop bila cara lari tidak diisi", async () => {
    const a = run({ run: { time_s: 1800 } });
    await save(owner, a);
    const item = (await list(owner)).items.find(x => x.id === a.id)!;
    expect(item.run).toMatchObject({ continuity: "unknown", time_kind: "unknown" });
  });

  it("menolak tanggal mendatang di RPC dan di tabel", async () => {
    expect(await errorCode(save(owner, run({ activity_date: addDays(today, 1) })))).toBe("YU422:activity_date_future");
    expect(await errorCode(save(owner, run({ activity_date: "2026-02-30" })))).toBe("YU422:activity_date");
    const a = run();
    await save(owner, a);
    await expect(db.query("update public.activities set activity_date = $1 where id = $2", [addDays(today, 3), a.id])).rejects.toThrow(/activity_date_future/);
  });

  it("memvalidasi isi per jenis", async () => {
    expect(await errorCode(save(owner, run({ distance_m: null })))).toBe("YU422:distance_m");
    expect(await errorCode(save(owner, run({ distance_m: 5.5 })))).toBe("YU422:distance_m");
    expect(await errorCode(save(owner, run({ run: { time_s: 100, continuity: "fast" } })))).toBe("YU422:continuity");
    expect(await errorCode(save(owner, run({ run: { time_s: 100, rpe: 11 } })))).toBe("YU422:rpe");
    expect(await errorCode(save(owner, { id: randomUUID(), sport_id: "chess", activity_date: today, duration_s: 600 }))).toBe("YU422:sport_id");
    expect(await errorCode(save(owner, { id: randomUUID(), sport_id: "gym", activity_date: today, duration_s: 600, distance_m: 1000 }))).toBe("YU422:distance_m");
    expect(await errorCode(save(owner, { id: randomUUID(), sport_id: "swim", activity_date: today }))).toBe("YU422:duration_s");
    expect(await errorCode(save(owner, { id: randomUUID(), sport_id: "padel", activity_date: today, duration_s: 3600, name: "x".repeat(61) }))).toBe("YU422:name");
  });

  it("renang/padel/lainnya: durasi wajib, jarak opsional, tidak menjadi detail lari", async () => {
    const swim = { id: randomUUID(), sport_id: "swim", activity_date: today, duration_s: 2700, distance_m: 1500, notes: "  kolam 25 m  " };
    const padel = { id: randomUUID(), sport_id: "padel", activity_date: today, duration_s: 5400 };
    await save(owner, swim); await save(owner, padel);
    const items = (await list(owner)).items;
    expect(items.find(x => x.id === swim.id)).toMatchObject({ name: "Renang", distance_m: 1500, notes: "kolam 25 m", run: null });
    expect(items.find(x => x.id === padel.id)).toMatchObject({ name: "Padel", distance_m: null, run: null });
  });
});

describe("gym", () => {
  const gymId = randomUUID();
  it("membedakan beban null, 0 kg, dan bodyweight; menyimpan beberapa gerakan/set berurutan", async () => {
    await save(owner, {
      id: gymId, sport_id: "gym", activity_date: today, duration_s: 3000, name: "Gym A",
      exercises: [
        { name: "  Bench   Press ", sets: [{ reps: 8, weight_kg: 40 }, { reps: 6, weight_kg: 42.5 }, { reps: 5, weight_kg: null }] },
        { name: "Pull-up", sets: [{ reps: 6, bodyweight: true }, { reps: 4, weight_kg: 0 }] },
        { name: "Plank", sets: [{ reps: 3 }] }
      ]
    });
    const item = (await list(owner)).items.find(x => x.id === gymId)!;
    expect(item.exercises).toEqual([
      { name: "Bench Press", sets: [{ reps: 8, weight_kg: 40, bodyweight: false }, { reps: 6, weight_kg: 42.5, bodyweight: false }, { reps: 5, weight_kg: null, bodyweight: false }] },
      { name: "Pull-up", sets: [{ reps: 6, weight_kg: null, bodyweight: true }, { reps: 4, weight_kg: 0, bodyweight: false }] },
      { name: "Plank", sets: [{ reps: 3, weight_kg: null, bodyweight: false }] }
    ]);
    expect(await errorCode(save(owner, { id: randomUUID(), sport_id: "gym", activity_date: today, duration_s: 600, exercises: [{ name: "Squat", sets: [{ reps: 5, weight_kg: 20, bodyweight: true }] }] }))).toBe("YU422:exercises.0.sets.0.weight_kg");
    expect(await errorCode(save(owner, { id: randomUUID(), sport_id: "gym", activity_date: today, duration_s: 600, exercises: [{ name: "Squat", sets: [] }] }))).toBe("YU422:exercises.0.sets");
    expect(await errorCode(save(owner, { id: randomUUID(), sport_id: "gym", activity_date: today, duration_s: 600, exercises: [{ name: "Squat", sets: [{ reps: 0 }] }] }))).toBe("YU422:exercises.0.sets.0.reps");
  });

  it("katalog dicocokkan dengan nama ternormalisasi dan hanya bertambah dari input nyata", async () => {
    await save(owner, { id: randomUUID(), sport_id: "gym", activity_date: today, duration_s: 1800, exercises: [{ name: "bench press", sets: [{ reps: 10 }] }] });
    const names = await asUser<{ r: string[] }>(db, owner, "select public.list_exercise_names() as r");
    expect(names.rows[0].r).toEqual(["Bench Press", "Plank", "Pull-up"]);
  });

  it("ubah gym mengganti detail secara konsisten tanpa sisa set lama", async () => {
    const before = await count("public.gym_sets");
    const r = await save(owner, { id: gymId, sport_id: "gym", activity_date: today, duration_s: 3000, exercises: [{ name: "Squat", sets: [{ reps: 5, weight_kg: 60 }] }] }, 1);
    expect(r).toMatchObject({ version: 2, status: "updated" });
    expect(await count("public.gym_sets")).toBe(before - 6 + 1);
    const log = await db.query<{ changed_fields: string[] }>("select changed_fields from public.change_log where entity_id = $1 and action = 'update'", [gymId]);
    expect(log.rows[0].changed_fields).toEqual(["exercises", "name"]);
  });
});

describe("idempotensi dan versi", () => {
  it("retry dengan request yang sama hanya menghasilkan satu aktivitas", async () => {
    const a = run(); const req = randomUUID();
    const before = await count("public.activities");
    const first = await save(owner, a, null, req);
    const again = await save(owner, a, null, req);
    expect(first.replayed).toBe(false);
    expect(again).toMatchObject({ id: a.id, version: 1, replayed: true });
    expect(await count("public.activities")).toBe(before + 1);
  });

  it("request yang sama dengan payload berbeda ditolak; permintaan baru untuk id yang sudah ada butuh versi", async () => {
    const a = run(); const req = randomUUID();
    await save(owner, a, null, req);
    expect(await errorCode(save(owner, { ...a, name: "Lain" }, null, req))).toBe("YU409:request_reused");
    expect(await errorCode(save(owner, { ...a, name: "Lain" }))).toBe("YU409:version_conflict");
  });

  it("simpan bersamaan (tekan ganda) tetap satu baris", async () => {
    const a = run(); const req = randomUUID();
    const before = await count("public.activities");
    await Promise.all([save(owner, a, null, req), save(owner, a, null, req)]);
    expect(await count("public.activities")).toBe(before + 1);
  });

  it("form versi lama tidak menimpa perubahan terbaru", async () => {
    const a = run();
    await save(owner, a);
    await save(owner, { ...a, name: "Edit dari HP" }, 1);
    expect(await errorCode(save(owner, { ...a, name: "Form lama" }, 1))).toBe("YU409:version_conflict");
    const item = (await list(owner)).items.find(x => x.id === a.id)!;
    expect(item).toMatchObject({ name: "Edit dari HP", version: 2 });
  });
});

describe("akses", () => {
  let mine: Json;
  beforeAll(async () => { mine = run({ name: "Milik pemilik" }); await save(owner, mine); });

  it("pengguna lain tidak dapat membaca atau mengubah induk maupun detail", async () => {
    expect(await errorCode(list(stranger))).toMatch(/^42501/);
    for (const t of ["activities", "run_details", "gym_exercises", "gym_sets", "exercise_catalog", "change_log"]) {
      expect((await asUser(db, stranger, `select * from public.${t}`)).rows, t).toEqual([]);
      expect((await asUser(db, second, `select * from public.${t}`)).rows, t).toEqual([]);
    }
    expect((await list(second)).items).toEqual([]);
    expect(await errorCode(save(stranger, run()))).toMatch(/^42501/);
    expect(await errorCode(save(second, { ...mine, name: "Ambil alih" }, 1))).toBe("YU404:not_found");
    expect(await errorCode(asUser(db, second, "select public.delete_activity($1::uuid, $2::uuid, 1)", [randomUUID(), mine.id]))).toBe("YU404:not_found");
    expect((await list(owner)).items.find(x => x.id === mine.id)).toMatchObject({ name: "Milik pemilik" });
  });

  it("menolak penulisan langsung ke tabel, juga dari pemilik", async () => {
    for (const q of [
      `insert into public.activities (id,user_id,sport_id,activity_date,name) values ('${randomUUID()}','${owner}','run','${today}','x')`,
      `update public.activities set name = 'x'`,
      `delete from public.activities`,
      `delete from public.run_details`,
      `insert into public.gym_sets (exercise_id,user_id,position,reps) values ('${randomUUID()}','${owner}',0,1)`,
      `update public.exercise_catalog set name = 'x'`,
      `insert into public.change_log (user_id,entity,entity_id,action) values ('${owner}','activity','${randomUUID()}','create')`,
      `insert into public.sports values ('ski','Ski','ski','none',true,9,true)`,
      `select * from private.activity_requests`,
      `select private.enable_sport('run')`
    ]) {
      await expect(asUser(db, owner, q), q).rejects.toThrow();
    }
  });

  it("anonim tidak dapat memanggil RPC", async () => {
    await db.exec("set role anon");
    try {
      await expect(db.query("select public.list_activities()")).rejects.toThrow();
      await expect(db.query("select public.save_activity($1::uuid, '{}'::jsonb)", [randomUUID()])).rejects.toThrow();
    } finally { await db.exec("reset role"); }
  });
});

describe("hapus", () => {
  it("menghapus induk dan seluruh detail, idempoten, dan memeriksa versi", async () => {
    const g = { id: randomUUID(), sport_id: "gym", activity_date: today, duration_s: 1200, exercises: [{ name: "Row", sets: [{ reps: 10, weight_kg: 30 }, { reps: 10, weight_kg: 30 }] }] };
    await save(owner, g);
    const del = (v: number, req = randomUUID()) => asUser<{ r: Json }>(db, owner, "select public.delete_activity($1::uuid, $2::uuid, $3::int) as r", [req, g.id, v]).then(r => r.rows[0].r);
    expect(await errorCode(del(5))).toBe("YU409:version_conflict");
    const req = randomUUID();
    expect(await del(1, req)).toMatchObject({ deleted: true, replayed: false });
    expect(await del(1, req)).toMatchObject({ deleted: true, replayed: true });
    expect((await db.query("select 1 from public.gym_exercises e where e.activity_id = $1", [g.id])).rows).toEqual([]);
    expect((await db.query("select 1 from public.gym_sets s left join public.gym_exercises e on e.id = s.exercise_id where e.id is null")).rows).toEqual([]);
    expect((await list(owner)).items.find(x => x.id === g.id)).toBeUndefined();
    const log = await db.query<{ action: string }>("select action from public.change_log where entity_id = $1 order by id", [g.id]);
    expect(log.rows.map(r => r.action)).toEqual(["create", "delete"]);
  });

  it("filter tanggal dan jenis dihitung di server", async () => {
    const old = run({ activity_date: addDays(today, -40) });
    await save(owner, old);
    expect((await list(owner, addDays(today, -6), today)).items.some(x => x.id === old.id)).toBe(false);
    expect((await list(owner, addDays(today, -40), addDays(today, -40))).items.map(x => x.id)).toEqual([old.id]);
    expect((await list(owner, null, null, "swim")).items.every(x => x.sport_id === "swim")).toBe(true);
  });
});
