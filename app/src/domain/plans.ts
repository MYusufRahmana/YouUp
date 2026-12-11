import type { Activity, SportId } from "./activity";
import { addDays } from "./dates";
import { parseDecimal, parseDuration } from "./parse";

/* Program dan Event (PRD FR-12, FR-15). Status program diturunkan dari tanggal, tidak disimpan. */
export type SessType = SportId | "rest";
export type PlanExercise = { name: string; sets: number; reps: number };
export type ProgramSession = { id: string; weekday: number; sport_id: SessType; name: string; distance_m: number | null; duration_min: number | null; notes: string | null; exercises: PlanExercise[] };
export type Program = { id: string; name: string; template: TemplateId | null; event_id: string | null; weeks: number | null; start_date: string | null; end_on: string | null; version: number; sessions: ProgramSession[] };
export type EventStatus = "plan" | "registered";
export type PlanEvent = {
  id: string; sport_id: SportId; name: string; event_date: string; location: string | null; distance_m: number | null; status: EventStatus;
  target_s: number | null; result_s: number | null; result_text: string | null; notes: string | null; version: number;
};
export type Plans = { events: PlanEvent[]; programs: Program[] };
export type ProgState = "active" | "scheduled" | "done" | "saved";

export const PROG_STATE: Record<ProgState, string> = { active: "Aktif", scheduled: "Terjadwal", done: "Selesai", saved: "Tersimpan" };
export const EV_STATUS: Record<EventStatus, string> = { plan: "Rencana", registered: "Sudah daftar" };
export const EV_DIST: [number, string][] = [[5, "5K"], [10, "10K"], [21.1, "Half 21,1"], [42.2, "Full 42,2"]];
export const WD_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const PROGRAM_WEEKS = [4, 8, 12, 16];
export const LIM = { progName: 50, sessName: 50, sessNotes: 200, evName: 60, evLoc: 40, evNotes: 300, evResult: 40, exercises: 20 } as const;

export const progEnd = (p: Program, events: PlanEvent[]): string | null => {
  if (p.end_on) return p.end_on;
  const ev = p.event_id ? events.find(e => e.id === p.event_id) : null;
  if (ev) return ev.event_date;
  return p.weeks && p.start_date ? addDays(p.start_date, p.weeks * 7 - 1) : null;
};
export const progState = (p: Program, events: PlanEvent[], today: string): ProgState => {
  if (!p.start_date) return "saved";
  if (p.start_date > today) return "scheduled";
  const e = progEnd(p, events);
  return e && e < today ? "done" : "active";
};
export const progsOn = (programs: Program[], events: PlanEvent[], date: string) =>
  programs.filter(p => p.start_date && p.start_date <= date && (() => { const e = progEnd(p, events); return !e || date <= e; })());
export const perWeek = (p: { sessions: { sport_id: SessType }[] }) => p.sessions.filter(s => s.sport_id !== "rest").length;
export const daysTo = (d: string, today: string) => Math.round((Date.parse(d + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 864e5);
const dow = (d: string) => new Date(d + "T00:00:00Z").getUTCDay();

/** Sesi terencana pada satu tanggal (sesi pada hari yang sama dari program yang berjalan di tanggal itu). */
export type PlannedSession = ProgramSession & { date: string; program: string; key: string };
export function sessionsOn(programs: Program[], events: PlanEvent[], date: string): PlannedSession[] {
  return progsOn(programs, events, date).flatMap(p => p.sessions.filter(s => s.weekday === dow(date)).map(s => ({ ...s, date, program: p.name, key: `${date}|${s.id}` })));
}

/* ---- Template (contoh umum; disalin ke program baru, tidak dirujuk) ---- */
export type TemplateId = "mix" | "10k" | "hm" | "gym3";
type TplSess = [number, SessType, string, { km?: number; dur?: number; detail?: string; ex?: [string, number, number][] }];
export const TEMPLATES: { id: TemplateId; name: string; goal: string; weeks: number; sessions: TplSess[] }[] = [
  { id: "mix", name: "Campuran lari + gym", goal: "Lari 3× dan gym 2× per minggu.", weeks: 8, sessions: [
    [1, "gym", "Gym A: tubuh atas", { dur: 50, detail: "Dorong dan tarik, sisakan 2 repetisi di tiap set.", ex: [["Bench press", 3, 8], ["Lat pulldown", 3, 10], ["Shoulder press", 3, 10], ["Seated row", 3, 10]] }],
    [2, "run", "Lari santai", { km: 5, detail: "Pace nyaman, masih bisa bicara. Sekitar 7:00–7:30/km." }],
    [3, "rest", "Istirahat aktif", { detail: "Jalan santai atau mobilitas bila ingin." }],
    [4, "run", "Interval 6×400 m", { km: 5, detail: "Pemanasan 1,5 km, 6×400 m di pace 5:30/km, jalan 90 detik di antaranya." }],
    [5, "gym", "Gym B: tubuh bawah", { dur: 50, detail: "Gerakan terkontrol, jangan sampai gagal repetisi.", ex: [["Squat", 4, 6], ["Romanian deadlift", 3, 8], ["Lunges", 3, 10], ["Calf raise", 3, 15]] }],
    [6, "run", "Long run", { km: 8, detail: "Pelan dan usahakan nonstop. Sekitar 7:15–7:45/km." }],
    [0, "rest", "Istirahat total", { detail: "Pemulihan penuh." }]] },
  { id: "10k", name: "Persiapan 10K sub-60", goal: "Membangun jarak dan kecepatan menuju 10 km dalam 60 menit.", weeks: 8, sessions: [
    [1, "gym", "Gym full body", { dur: 45, detail: "Kekuatan dasar untuk menopang lari.", ex: [["Goblet squat", 3, 10], ["Push-up", 3, 10], ["Dumbbell row", 3, 10], ["Glute bridge", 3, 12]] }],
    [2, "run", "Lari santai", { km: 5, detail: "Pace nyaman, masih bisa bicara." }],
    [3, "rest", "Istirahat aktif", { detail: "Jalan santai atau mobilitas." }],
    [4, "run", "Interval 5×800 m", { km: 6, detail: "Pemanasan 1,5 km, 5×800 m sedikit lebih cepat dari 6:00/km, jalan 2 menit di antaranya." }],
    [6, "run", "Long run", { km: 8, detail: "Pelan dan stabil. Tambah 0,5–1 km per minggu bila terasa ringan." }],
    [0, "rest", "Istirahat total", { detail: "Pemulihan penuh." }]] },
  { id: "hm", name: "Persiapan half marathon", goal: "Menuju 21,1 km tanpa berhenti.", weeks: 12, sessions: [
    [2, "run", "Lari santai", { km: 6, detail: "Pace nyaman." }],
    [3, "gym", "Gym tubuh bawah", { dur: 40, detail: "Kuatkan kaki dan pinggul.", ex: [["Squat", 3, 8], ["Romanian deadlift", 3, 8], ["Step-up", 3, 10], ["Calf raise", 3, 15]] }],
    [4, "run", "Tempo", { km: 6, detail: "2 km santai, 3 km sedikit berat tapi terkendali, 1 km pendinginan." }],
    [6, "run", "Long run", { km: 10, detail: "Usahakan nonstop. Naik bertahap tiap minggu." }],
    [0, "run", "Lari pemulihan", { km: 4, detail: "Sangat pelan." }]] },
  { id: "gym3", name: "Gym 3× per minggu", goal: "Kekuatan seluruh tubuh dengan tiga sesi bergantian.", weeks: 8, sessions: [
    [1, "gym", "Full body A", { dur: 50, detail: "Sisakan 2 repetisi di tiap set.", ex: [["Squat", 3, 8], ["Bench press", 3, 8], ["Seated row", 3, 10]] }],
    [3, "gym", "Full body B", { dur: 50, detail: "Sisakan 2 repetisi di tiap set.", ex: [["Romanian deadlift", 3, 8], ["Shoulder press", 3, 10], ["Lat pulldown", 3, 10]] }],
    [5, "gym", "Full body C", { dur: 50, detail: "Sisakan 2 repetisi di tiap set.", ex: [["Lunges", 3, 10], ["Incline press", 3, 10], ["Dumbbell row", 3, 10]] }]] }
];
export function templateSessions(id: TemplateId, newId: () => string): ProgramSession[] {
  const t = TEMPLATES.find(x => x.id === id);
  return (t?.sessions ?? []).map(([w, type, name, o]) => ({
    id: newId(), weekday: w, sport_id: type, name, distance_m: o.km ? Math.round(o.km * 1000) : null,
    duration_min: type !== "run" && type !== "rest" ? o.dur ?? null : null, notes: o.detail ?? null,
    exercises: type === "gym" ? (o.ex ?? []).map(([n, s, r]) => ({ name: n, sets: s, reps: r })) : []
  }));
}

/* ---- Validasi form (server dan database memeriksa ulang) ---- */
export type ProgramDraft = { id: string; name: string; template: TemplateId | null; event_id: string | null; weeks: number | null; start: string; sessions: ProgramSession[] };
export type ProgramPayload = { id: string; name: string; template: TemplateId | null; event_id: string | null; weeks: number | null; start_date: string | null; sessions: ProgramSession[] };
export function validateProgram(d: ProgramDraft, activate: boolean, started: boolean, events: PlanEvent[]): { ok: true; payload: ProgramPayload } | { ok: false; errors: Record<string, string> } {
  const E: Record<string, string> = {};
  const name = d.name.trim().replace(/\s+/g, " ");
  if (!name) E.name = "Isi nama program.";
  else if (name.length > LIM.progName) E.name = `Nama maksimal ${LIM.progName} karakter.`;
  if (!d.sessions.some(s => s.sport_id !== "rest")) E.sessions = "Tambahkan minimal satu sesi latihan.";
  const ev = d.event_id ? events.find(e => e.id === d.event_id) ?? null : null;
  if ((activate || started) && !d.start) E.start = "Pilih tanggal mulai.";
  if (ev && d.start && d.start > ev.event_date) E.start = "Tanggal mulai harus sebelum tanggal event.";
  if (Object.keys(E).length) return { ok: false, errors: E };
  return { ok: true, payload: { id: d.id, name, template: d.template, event_id: ev ? ev.id : null, weeks: ev ? null : d.weeks, start_date: activate || started ? d.start : null, sessions: d.sessions } };
}

export type SessDraft = { id: string; weekday: number; type: SessType; name: string; km: string; dur: string; notes: string; ex: { key: string; name: string; sets: string; reps: string }[] };
export function validateSession(s: SessDraft): { ok: true; session: ProgramSession } | { ok: false; errors: Record<string, string> } {
  const E: Record<string, string> = {};
  const name = s.name.trim().replace(/\s+/g, " ");
  if (s.type !== "rest" && !name) E.name = "Isi nama sesi.";
  if (name.length > LIM.sessName) E.name = `Nama maksimal ${LIM.sessName} karakter.`;
  const km = s.km.trim() ? parseDecimal(s.km) : null;
  if (s.type === "run" && s.km.trim() && !(km != null && km > 0 && km <= 100)) E.km = "Jarak 0–100 km.";
  const dur = s.dur.trim() ? Number(s.dur.trim()) : null;
  if (s.type !== "run" && s.type !== "rest" && s.dur.trim() && !(dur != null && Number.isInteger(dur) && dur >= 1 && dur <= 600)) E.dur = "Durasi 1–600 menit.";
  const ex = s.ex.filter(x => x.name.trim());
  const int = (v: string, hi: number) => /^\d+$/.test(v.trim()) && Number(v) >= 1 && Number(v) <= hi;
  if (s.type === "gym" && ex.some(x => !int(x.sets, 20) || !int(x.reps, 1000))) E.ex = "Set (1–20) dan repetisi harus angka bulat.";
  if (s.type === "gym" && ex.length > LIM.exercises) E.ex = `Maksimal ${LIM.exercises} gerakan.`;
  if (s.notes.trim().length > LIM.sessNotes) E.notes = `Catatan maksimal ${LIM.sessNotes} karakter.`;
  if (Object.keys(E).length) return { ok: false, errors: E };
  return { ok: true, session: {
    id: s.id, weekday: s.weekday, sport_id: s.type, name: name || (s.type === "rest" ? "Istirahat" : "Latihan"),
    distance_m: s.type === "run" && km != null ? Math.round(km * 1000) : null,
    duration_min: s.type !== "run" && s.type !== "rest" && dur != null ? dur : null,
    notes: s.notes.trim() || null,
    exercises: s.type === "gym" ? ex.map(x => ({ name: x.name.trim().replace(/\s+/g, " "), sets: Number(x.sets), reps: Number(x.reps) })) : []
  } };
}

export type EventDraft = { id: string; sport: SportId; name: string; date: string; loc: string; km: string; status: EventStatus; target: string; result: string; notes: string };
export type EventPayload = { id: string; sport_id: SportId; name: string; event_date: string; location: string | null; distance_m: number | null; status: EventStatus; target_s: number | null; result_s: number | null; result_text: string | null; notes: string | null };
export const eventHasDistance = (s: SportId) => s !== "gym" && s !== "padel";
export function validateEvent(f: EventDraft, today: string): { ok: true; payload: EventPayload } | { ok: false; errors: Record<string, string> } {
  const E: Record<string, string> = {};
  const name = f.name.trim().replace(/\s+/g, " ");
  if (!name) E.name = "Isi nama event.";
  else if (name.length > LIM.evName) E.name = `Nama maksimal ${LIM.evName} karakter.`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) E.date = "Pilih tanggal event.";
  const loc = f.loc.trim().replace(/\s+/g, " ");
  if (loc.length > LIM.evLoc) E.loc = `Lokasi maksimal ${LIM.evLoc} karakter.`;
  const hasDist = eventHasDistance(f.sport);
  let km: number | null = null;
  if (hasDist && f.km.trim()) { const k = parseDecimal(f.km); if (k == null || !(k > 0) || k > 300) E.km = "Jarak tidak valid (maksimal 300 km)."; else km = k; }
  const tg = km && f.target.trim() ? parseDuration(f.target) : null;
  if (km && f.target.trim() && !tg) E.target = "Format j:mm:ss atau mm:ss, misalnya 58:30.";
  const past = !!f.date && f.date <= today;
  const rr = past ? f.result.trim() : "";
  let resS: number | null = null, resT: string | null = null;
  if (rr) {
    if (hasDist && km) { resS = parseDuration(rr); if (!resS) E.result = "Format j:mm:ss atau mm:ss."; }
    else if (rr.length > LIM.evResult) E.result = `Hasil maksimal ${LIM.evResult} karakter.`;
    else resT = rr;
  }
  const notes = f.notes.trim();
  if (notes.length > LIM.evNotes) E.notes = `Catatan maksimal ${LIM.evNotes} karakter.`;
  if (Object.keys(E).length) return { ok: false, errors: E };
  return { ok: true, payload: { id: f.id, sport_id: f.sport, name, event_date: f.date, location: loc || null, distance_m: km != null ? Math.round(km * 1000) : null, status: f.status, target_s: tg, result_s: resS, result_text: resT, notes: notes || null } };
}

/* ---- Perkiraan event (Riegel) dan kesiapan ---- */
/** Acuan: lari tercepat (pace) dengan jarak ≥ 3 km yang sudah tercatat. */
export function runRef(items: Activity[], today: string): { km: number; sec: number } | null {
  const runs = items.filter(a => a.sport_id === "run" && a.run && a.distance_m && a.distance_m >= 3000 && a.run.time_s > 0 && a.activity_date <= today);
  const best = runs.sort((a, b) => a.run!.time_s / a.distance_m! - b.run!.time_s / b.distance_m!)[0];
  return best ? { km: best.distance_m! / 1000, sec: best.run!.time_s } : null;
}
export const riegel = (ref: { km: number; sec: number } | null, km: number) => ref ? ref.sec * Math.pow(km / ref.km, 1.06) : null;
/** Lari terjauh 28 hari terakhir (km). */
export const longest4w = (items: Activity[], today: string) => items
  .filter(a => a.sport_id === "run" && a.distance_m && a.activity_date <= today && a.activity_date > addDays(today, -28))
  .reduce((m, a) => Math.max(m, a.distance_m! / 1000), 0);
