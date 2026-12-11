import { describe, expect, it } from "vitest";
import { progEnd, progState, sessionsOn, templateSessions, validateEvent, validateProgram, validateSession, riegel, type PlanEvent, type Program } from "@/domain/plans";

let n = 0; const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const T = "2026-12-11"; // Jumat
const prog = (p: Partial<Program>): Program => ({ id: id(), name: "P", template: null, event_id: null, weeks: 8, start_date: null, end_on: null, version: 1, sessions: [], ...p });
const ev = (p: Partial<PlanEvent>): PlanEvent => ({ id: id(), sport_id: "run", name: "E", event_date: "2027-01-10", location: null, distance_m: 10000, status: "plan", target_s: null, result_s: null, result_text: null, notes: null, version: 1, ...p });

describe("status program dari tanggal", () => {
  it("saved / scheduled / active / done", () => {
    expect(progState(prog({}), [], T)).toBe("saved");
    expect(progState(prog({ start_date: "2026-12-14" }), [], T)).toBe("scheduled");
    expect(progState(prog({ start_date: "2026-12-01" }), [], T)).toBe("active");
    expect(progState(prog({ start_date: "2026-10-01", weeks: 4 }), [], T)).toBe("done");
    expect(progState(prog({ start_date: "2026-12-01", end_on: "2026-12-10" }), [], T)).toBe("done");
  });
  it("program bertaut event berakhir pada hari event; tanpa batas tidak berakhir", () => {
    const e = ev({ event_date: "2027-02-01" });
    expect(progEnd(prog({ start_date: T, event_id: e.id, weeks: null }), [e])).toBe("2027-02-01");
    expect(progEnd(prog({ start_date: T, weeks: null }), [])).toBeNull();
    expect(progEnd(prog({ start_date: "2026-12-07", weeks: 4 }), [])).toBe("2027-01-03");
  });
  it("sesi terencana hanya muncul pada hari dan rentang program", () => {
    const p = prog({ start_date: "2026-12-07", weeks: 1, sessions: templateSessions("10k", id) });
    expect(sessionsOn([p], [], "2026-12-08").map(s => s.name)).toEqual(["Lari santai"]); // Selasa
    expect(sessionsOn([p], [], "2026-12-15")).toEqual([]); // sesudah program berakhir
    expect(sessionsOn([prog({ sessions: templateSessions("10k", id) })], [], "2026-12-08")).toEqual([]); // tersimpan, tidak berjalan
  });
  it("template disalin dengan id baru, bukan dirujuk", () => {
    const a = templateSessions("mix", id), b = templateSessions("mix", id);
    expect(a).toHaveLength(7);
    expect(a[0].id).not.toBe(b[0].id);
    expect(a.find(s => s.sport_id === "gym")!.exercises[0]).toEqual({ name: "Bench press", sets: 3, reps: 8 });
  });
});

describe("validasi form program", () => {
  const d = { id: id(), name: "  Rutin  ", template: null, event_id: null, weeks: 8, start: T, sessions: [] };
  it("butuh nama dan minimal satu sesi latihan", () => {
    const r = validateProgram({ ...d, name: " " }, false, false, []);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["name", "sessions"]);
  });
  it("Simpan saja tidak menjadwalkan; Simpan & aktifkan memakai tanggal mulai", () => {
    const s = templateSessions("gym3", id);
    const a = validateProgram({ ...d, sessions: s }, false, false, []), b = validateProgram({ ...d, sessions: s }, true, false, []);
    expect(a.ok && a.payload.start_date).toBe(null);
    expect(b.ok && b.payload).toMatchObject({ name: "Rutin", start_date: T });
  });
  it("tanggal mulai harus sebelum event tertaut", () => {
    const e = ev({ event_date: "2026-12-12" });
    const r = validateProgram({ ...d, event_id: e.id, start: "2026-12-13", sessions: templateSessions("gym3", id) }, true, false, [e]);
    expect(r.ok).toBe(false);
  });
  it("sesi: jarak hanya untuk lari, set/rep bulat", () => {
    expect(validateSession({ id: id(), weekday: 1, type: "run", name: "Lari", km: "5,5", dur: "", notes: "", ex: [] })).toMatchObject({ ok: true, session: { distance_m: 5500, duration_min: null } });
    expect(validateSession({ id: id(), weekday: 1, type: "gym", name: "Gym", km: "", dur: "45", notes: "", ex: [{ key: "a", name: "Squat", sets: "3", reps: "x" }] }).ok).toBe(false);
    expect(validateSession({ id: id(), weekday: 1, type: "run", name: "", km: "", dur: "", notes: "", ex: [] }).ok).toBe(false);
  });
});

describe("validasi form event", () => {
  const f = { id: id(), sport: "run" as const, name: "Fun run", date: "2027-01-10", loc: "", km: "10", status: "plan" as const, target: "58:30", result: "", notes: "" };
  it("nama dan tanggal wajib", () => {
    const r = validateEvent({ ...f, name: "", date: "" }, T);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["date", "name"]);
  });
  it("target hanya bila ada jarak; hasil hanya untuk tanggal yang sudah tiba", () => {
    expect(validateEvent(f, T)).toMatchObject({ ok: true, payload: { distance_m: 10000, target_s: 3510, result_s: null } });
    expect(validateEvent({ ...f, result: "59:00" }, T)).toMatchObject({ ok: true, payload: { result_s: null } });
    expect(validateEvent({ ...f, date: "2026-12-01", result: "59:00" }, T)).toMatchObject({ ok: true, payload: { result_s: 3540 } });
    expect(validateEvent({ ...f, sport: "padel", km: "10", target: "1:00:00", date: "2026-12-01", result: "Semifinal" }, T)).toMatchObject({ ok: true, payload: { distance_m: null, target_s: null, result_text: "Semifinal" } });
    expect(validateEvent({ ...f, target: "abc" }, T).ok).toBe(false);
  });
  it("perkiraan Riegel", () => {
    expect(Math.round(riegel({ km: 5, sec: 1500 }, 10)!)).toBe(3127);
    expect(riegel(null, 10)).toBeNull();
  });
});
