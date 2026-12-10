import { describe, expect, it } from "vitest";
import { formatPace } from "@/domain/pace";
import {
  activityMeta, activityToDraft, emptyDraft, filterRange, filterToQuery, findSimilar, formatWeight, groupByDate,
  livePace, normalizeExerciseName, parseFilter, serverFieldToDraftKey, summarize, validateDraft,
  type Activity, type ActivityDraft
} from "@/domain/activity";

const today = "2026-12-10";
const id = "11111111-1111-4111-8111-111111111111";
const runDraft = (over: Partial<ActivityDraft> = {}): ActivityDraft => ({ ...emptyDraft(id, today, "run"), distanceKm: "5,2", time: "33:48", ...over });
const act = (over: Partial<Activity>): Activity => ({
  id: crypto.randomUUID(), sport_id: "run", activity_date: today, name: "Lari", notes: null, duration_s: 2028, distance_m: 5200, version: 1,
  run: { time_s: 2028, time_kind: "moving", continuity: "unknown", rpe: null }, exercises: [], ...over
});
let n = 0;
const key = () => `k${n++}`;

describe("form lari", () => {
  it("5,2 km dalam 33:48 = pace 6:30/km", () => {
    expect(formatPace(livePace("5,2", "33:48"))).toBe("6:30/km");
    expect(formatPace(livePace("5.2", "33:48"))).toBe("6:30/km");
    expect(livePace("", "33:48")).toBeNull();
    expect(livePace("5,2", "33")).toBeNull();
  });
  it("menghasilkan payload dengan jarak meter dan waktu detik; cara lari tidak diasumsikan nonstop", () => {
    const r = validateDraft(runDraft({ time: "1:05:00" }), today);
    expect(r).toEqual({ ok: true, payload: { id, sport_id: "run", activity_date: today, name: null, notes: null, duration_s: null, distance_m: 5200, run: { time_s: 3900, time_kind: "unknown", continuity: "unknown", rpe: null }, exercises: [] } });
  });
  it("menolak tanggal mendatang, jarak/waktu kosong atau salah format", () => {
    const r = validateDraft(runDraft({ date: "2026-12-11", distanceKm: "", time: "33.48" }), today);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["date", "distance", "time"]);
    const r2 = validateDraft(runDraft({ distanceKm: "5,2345" }), today);
    expect(r2.ok || r2.errors.distance).toBeTruthy();
    expect(r2.ok).toBe(false);
  });
  it("nama kosong dikirim null agar database memakai nama olahraga", () => {
    const r = validateDraft(runDraft({ name: "   " }), today);
    expect(r.ok && r.payload.name).toBeNull();
    const r2 = validateDraft(runDraft({ name: "  Long   run " }), today);
    expect(r2.ok && r2.payload.name).toBe("Long run");
  });
});

describe("form gym dan olahraga lain", () => {
  it("membedakan beban tidak dicatat, 0 kg, dan bodyweight; urutan dipertahankan", () => {
    const d: ActivityDraft = { ...emptyDraft(id, today, "gym"), durationMin: "50", exercises: [
      { key: "a", name: " Bench  press", sets: [{ key: "1", reps: "8", weight: "42,5", bodyweight: false }, { key: "2", reps: "8", weight: "", bodyweight: false }] },
      { key: "b", name: "Pull-up", sets: [{ key: "3", reps: "5", weight: "", bodyweight: true }, { key: "4", reps: "5", weight: "0", bodyweight: false }] }
    ] };
    const r = validateDraft(d, today);
    expect(r.ok && r.payload).toMatchObject({ duration_s: 3000, distance_m: null, run: null, exercises: [
      { name: "Bench press", sets: [{ reps: 8, weight_kg: 42.5, bodyweight: false }, { reps: 8, weight_kg: null, bodyweight: false }] },
      { name: "Pull-up", sets: [{ reps: 5, weight_kg: null, bodyweight: true }, { reps: 5, weight_kg: 0, bodyweight: false }] }
    ] });
    expect(formatWeight({ reps: 1, weight_kg: null, bodyweight: false })).toBe("beban tidak dicatat");
    expect(formatWeight({ reps: 1, weight_kg: 0, bodyweight: false })).toBe("0 kg");
    expect(formatWeight({ reps: 1, weight_kg: null, bodyweight: true })).toBe("bodyweight");
  });
  it("menandai field gerakan dan set yang salah", () => {
    const d: ActivityDraft = { ...emptyDraft(id, today, "gym"), durationMin: "", exercises: [{ key: "a", name: "", sets: [{ key: "1", reps: "0", weight: "abc", bodyweight: false }] }, { key: "b", name: "Row", sets: [] }] };
    const r = validateDraft(d, today);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["duration", "exercises.0.name", "exercises.0.sets.0.reps", "exercises.0.sets.0.weight", "exercises.1.sets"]);
  });
  it("renang: durasi wajib, jarak opsional dan tidak menjadi km lari", () => {
    const r = validateDraft({ ...emptyDraft(id, today, "swim"), durationMin: "45", distanceKm: "1,5" }, today);
    expect(r.ok && r.payload).toMatchObject({ duration_s: 2700, distance_m: 1500, run: null });
    const r2 = validateDraft({ ...emptyDraft(id, today, "padel"), durationMin: "90" }, today);
    expect(r2.ok && r2.payload.distance_m).toBeNull();
    expect(summarize([act({ sport_id: "swim", distance_m: 1500, duration_s: 2700, run: null })]).runKm).toBeNull();
  });
  it("normalisasi nama gerakan sama dengan database", () => {
    expect(normalizeExerciseName("  Bench   PRESS ")).toBe("bench press");
  });
  it("draft dari aktivitas tersimpan dapat disimpan ulang tanpa perubahan", () => {
    const a = act({ name: "Lari", run: { time_s: 2028, time_kind: "elapsed", continuity: "run_walk", rpe: 6 } });
    const r = validateDraft(activityToDraft(a, key), today);
    expect(r.ok && r.payload).toMatchObject({ name: null, distance_m: 5200, run: { time_s: 2028, time_kind: "elapsed", continuity: "run_walk", rpe: 6 } });
    const g = act({ sport_id: "gym", name: "Push", distance_m: null, duration_s: 3000, run: null, exercises: [{ name: "Dip", sets: [{ reps: 8, weight_kg: 12.5, bodyweight: false }] }] });
    const r2 = validateDraft(activityToDraft(g, key), today);
    expect(r2.ok && r2.payload).toMatchObject({ name: "Push", duration_s: 3000, exercises: [{ name: "Dip", sets: [{ reps: 8, weight_kg: 12.5, bodyweight: false }] }] });
  });
  it("memetakan field error database ke field form", () => {
    expect(serverFieldToDraftKey("activity_date_future")).toBe("date");
    expect(serverFieldToDraftKey("exercises.1.sets.0.weight_kg")).toBe("exercises.1.sets.0.weight");
  });
});

describe("daftar dan ringkasan", () => {
  it("ringkasan tidak menampilkan nol untuk metrik yang tidak ada", () => {
    expect(summarize([])).toEqual({ count: 0, runKm: null, durationS: null, runPace: null, runPaceKind: null });
    const s = summarize([act({}), act({ sport_id: "gym", distance_m: null, duration_s: 3600, run: null })]);
    expect(s).toMatchObject({ count: 2, runKm: 5.2, durationS: 2028 + 3600, runPaceKind: "moving" });
    expect(formatPace(s.runPace)).toBe("6:30/km");
  });
  it("pace gabungan tidak mencampur waktu bergerak dan waktu total", () => {
    const s = summarize([act({}), act({ run: { time_s: 2400, time_kind: "elapsed", continuity: "unknown", rpe: null }, duration_s: 2400 })]);
    expect(s).toMatchObject({ runKm: 10.4, runPace: null, runPaceKind: "mixed" });
    expect(summarize([act({ run: { time_s: 2028, time_kind: "unknown", continuity: "unknown", rpe: null } })]).runPace).toBeNull();
  });
  it("mengelompokkan per tanggal terbaru dulu", () => {
    const g = groupByDate([act({ activity_date: "2026-12-08" }), act({ activity_date: "2026-12-10" }), act({ activity_date: "2026-12-08" })]);
    expect(g.map(x => [x.date, x.items.length])).toEqual([["2026-12-10", 1], ["2026-12-08", 2]]);
  });
  it("filter dari URL divalidasi dan menjadi rentang tanggal", () => {
    expect(parseFilter({ jenis: "run", periode: "7" }, today)).toEqual({ sport: "run", period: "7", date: null });
    expect(parseFilter({ jenis: "chess", periode: "day", tanggal: "2026-12-11" }, today)).toEqual({ sport: null, period: "all", date: null });
    expect(filterRange({ sport: null, period: "7", date: null }, today)).toEqual({ from: "2026-12-04", to: today });
    expect(filterRange({ sport: null, period: "30", date: null }, today)).toEqual({ from: "2026-11-11", to: today });
    expect(filterRange({ sport: null, period: "day", date: "2026-12-01" }, today)).toEqual({ from: "2026-12-01", to: "2026-12-01" });
    expect(filterToQuery({ sport: "gym", period: "day", date: "2026-12-01" })).toBe("?jenis=gym&periode=day&tanggal=2026-12-01");
    expect(filterToQuery({ sport: null, period: "all", date: null })).toBe("");
  });
  it("aktivitas mirip hanya terdeteksi, tidak digabung", () => {
    const existing = act({});
    const r = validateDraft(runDraft({ distanceKm: "5,25" }), today);
    expect(r.ok && findSimilar(r.payload, [existing])).toBe(existing);
    const other = validateDraft(runDraft({ distanceKm: "10" }), today);
    expect(other.ok && findSimilar(other.payload, [existing])).toBeNull();
    const self = validateDraft(runDraft(), today);
    expect(self.ok && findSimilar(self.payload, [{ ...existing, id }])).toBeNull();
  });
  it("baris daftar hanya menampilkan metrik yang diketahui", () => {
    expect(activityMeta(act({}))).toEqual(["5,2 km", "33:48", "6:30/km"]);
    expect(activityMeta(act({ sport_id: "padel", distance_m: null, duration_s: 5400, run: null }))).toEqual(["1 j 30 mnt"]);
  });
});
