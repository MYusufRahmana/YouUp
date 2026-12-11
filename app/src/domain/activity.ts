import { addDays, isLocalDate } from "./dates";
import { paceSeconds } from "./pace";
import { parseDecimal, parseDuration } from "./parse";

// Definisi jenis olahraga bawaan (konfigurasi UI). Baris tabel `sports` baru dibuat
// oleh database saat pemilik menyimpan aktivitas dengan jenis tersebut.
export const SPORT_IDS = ["run", "gym", "swim", "padel", "other"] as const;
export type SportId = (typeof SPORT_IDS)[number];
export const SPORTS: Record<SportId, { label: string; distance: "required" | "optional" | "none" }> = {
  run: { label: "Lari", distance: "required" },
  gym: { label: "Gym", distance: "none" },
  swim: { label: "Renang", distance: "optional" },
  padel: { label: "Padel", distance: "optional" },
  other: { label: "Lainnya", distance: "optional" }
};
export const isSportId = (v: unknown): v is SportId => typeof v === "string" && (SPORT_IDS as readonly string[]).includes(v);

export const TIME_KINDS = ["moving", "elapsed", "unknown"] as const;
export type TimeKind = (typeof TIME_KINDS)[number];
export const TIME_KIND_LABEL: Record<TimeKind, string> = { moving: "Waktu bergerak", elapsed: "Waktu total", unknown: "Tidak tahu" };
export const CONTINUITIES = ["nonstop", "run_walk", "stopped", "unknown"] as const;
export type Continuity = (typeof CONTINUITIES)[number];
export const CONTINUITY_LABEL: Record<Continuity, string> = { nonstop: "Nonstop", run_walk: "Lari–jalan", stopped: "Sempat berhenti", unknown: "Belum diketahui" };

export const LIMITS = { name: 60, notes: 500, exerciseName: 50, exercises: 30, sets: 50, runMaxM: 200000, otherMaxM: 300000 } as const;

// ---- bentuk data dari server ----
export type GymSet = { reps: number; weight_kg: number | null; bodyweight: boolean };
export type GymExercise = { name: string; sets: GymSet[] };
export type RunDetail = { time_s: number; time_kind: TimeKind; continuity: Continuity; rpe: number | null };
export type Activity = {
  id: string; sport_id: SportId; activity_date: string; name: string; notes: string | null;
  duration_s: number | null; distance_m: number | null; version: number;
  run: RunDetail | null; exercises: GymExercise[];
};

// ---- payload ke RPC save_activity ----
export type ActivityPayload = {
  id: string; sport_id: SportId; activity_date: string; name: string | null; notes: string | null;
  duration_s: number | null; distance_m: number | null;
  run: { time_s: number; time_kind: TimeKind; continuity: Continuity; rpe: number | null } | null;
  exercises: GymExercise[];
};

// ---- status form (semua string agar input tidak hilang) ----
export type SetDraft = { key: string; reps: string; weight: string; bodyweight: boolean };
export type ExerciseDraft = { key: string; name: string; sets: SetDraft[] };
export type ActivityDraft = {
  id: string; sport: SportId; date: string; name: string; notes: string;
  distanceKm: string; time: string; timeKind: TimeKind; continuity: Continuity; rpe: number | null;
  durationMin: string; exercises: ExerciseDraft[];
};

export function emptyDraft(id: string, date: string, sport: SportId = "run"): ActivityDraft {
  return { id, sport, date, name: "", notes: "", distanceKm: "", time: "", timeKind: "unknown", continuity: "unknown", rpe: null, durationMin: "", exercises: [] };
}

export function formatKm(distanceM: number, digits = 2): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: digits }).format(distanceM / 1000);
}
export function formatClock(seconds: number): string {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}
export function formatDuration(seconds: number): string {
  const totalMin = Math.round(seconds / 60);
  const h = Math.floor(totalMin / 60), m = totalMin % 60;
  if (h === 0) return `${m} mnt`;
  return m === 0 ? `${h} j` : `${h} j ${m} mnt`;
}
export function formatWeight(set: GymSet): string {
  if (set.bodyweight) return "bodyweight";
  if (set.weight_kg === null) return "beban tidak dicatat";
  return `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(set.weight_kg)} kg`;
}
export function normalizeExerciseName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}
const clean = (v: string) => v.trim().replace(/\s+/g, " ");

export function activityToDraft(a: Activity, newKey: () => string): ActivityDraft {
  const base = emptyDraft(a.id, a.activity_date, a.sport_id);
  const isDefaultName = a.name === SPORTS[a.sport_id].label;
  return {
    ...base,
    name: isDefaultName ? "" : a.name,
    notes: a.notes ?? "",
    distanceKm: a.distance_m === null ? "" : formatKm(a.distance_m, 3).replace(/\./g, ""),
    time: a.run ? formatClock(a.run.time_s) : "",
    timeKind: a.run?.time_kind ?? "unknown",
    continuity: a.run?.continuity ?? "unknown",
    rpe: a.run?.rpe ?? null,
    durationMin: a.sport_id !== "run" && a.duration_s !== null ? String(Math.round(a.duration_s / 60)) : "",
    exercises: a.exercises.map(e => ({
      key: newKey(), name: e.name,
      sets: e.sets.map(s => ({ key: newKey(), reps: String(s.reps), weight: s.weight_kg === null ? "" : String(s.weight_kg).replace(".", ","), bodyweight: s.bodyweight }))
    }))
  };
}

/** Pace langsung dari input form; null bila belum lengkap/valid. */
export function livePace(distanceKm: string, time: string): number | null {
  const km = parseDecimal(distanceKm);
  const t = parseDuration(time);
  if (km === null || t === null || km <= 0) return null;
  return paceSeconds(km * 1000, t);
}

export type DraftErrors = Record<string, string>;
export type DraftResult = { ok: true; payload: ActivityPayload } | { ok: false; errors: DraftErrors };

function parseKm(value: string, max: number): number | null | "invalid" {
  if (value.trim() === "") return null;
  const km = parseDecimal(value);
  if (km === null || km <= 0) return "invalid";
  const m = Math.round(km * 1000);
  if (Math.abs(km * 1000 - m) > 1e-6 || m < 1 || m > max) return "invalid";
  return m;
}

/** Validasi form → payload. Aturan sama dengan validasi database. */
export function validateDraft(d: ActivityDraft, today: string): DraftResult {
  const errors: DraftErrors = {};
  if (!isSportId(d.sport)) errors.sport = "Pilih jenis olahraga.";
  if (!isLocalDate(d.date)) errors.date = "Pilih tanggal yang valid.";
  else if (d.date > today) errors.date = "Tanggal aktivitas tidak boleh di masa depan.";
  else if (d.date < "2000-01-01") errors.date = "Tanggal terlalu lama.";
  const name = clean(d.name), notes = d.notes.trim().replace(/\s+/g, " ");
  if (name.length > LIMITS.name) errors.name = `Nama maksimal ${LIMITS.name} karakter.`;
  if (notes.length > LIMITS.notes) errors.notes = `Catatan maksimal ${LIMITS.notes} karakter.`;

  let duration: number | null = null, distance: number | null = null, run: ActivityPayload["run"] = null;
  const exercises: GymExercise[] = [];
  if (d.sport === "run") {
    const m = parseKm(d.distanceKm, LIMITS.runMaxM);
    if (m === null) errors.distance = "Isi jarak lari, misalnya 5,2.";
    else if (m === "invalid") errors.distance = "Jarak harus angka 0,001–200 km (maks. 3 desimal).";
    else distance = m;
    const t = parseDuration(d.time);
    if (d.time.trim() === "") errors.time = "Isi waktu, misalnya 33:48.";
    else if (t === null || t > 172800) errors.time = "Format waktu mm:dd atau j:mm:dd.";
    else duration = t;
    if (d.rpe !== null && !(Number.isInteger(d.rpe) && d.rpe >= 1 && d.rpe <= 10)) errors.rpe = "RPE 1–10.";
    if (duration !== null) run = { time_s: duration, time_kind: d.timeKind, continuity: d.continuity, rpe: d.rpe };
  } else {
    const mins = d.durationMin.trim();
    if (mins === "") errors.duration = "Isi durasi dalam menit.";
    else if (!/^\d{1,4}$/.test(mins) || Number(mins) < 1 || Number(mins) > 1440) errors.duration = "Durasi 1–1440 menit.";
    else duration = Number(mins) * 60;
    if (SPORTS[d.sport]?.distance === "optional") {
      const m = parseKm(d.distanceKm, LIMITS.otherMaxM);
      if (m === "invalid") errors.distance = "Jarak harus angka 0,001–300 km.";
      else distance = m;
    }
    if (d.sport === "gym") {
      if (d.exercises.length > LIMITS.exercises) errors.exercises = `Maksimal ${LIMITS.exercises} gerakan.`;
      d.exercises.forEach((ex, i) => {
        const exName = clean(ex.name);
        if (!exName) errors[`exercises.${i}.name`] = "Isi nama gerakan.";
        else if (exName.length > LIMITS.exerciseName) errors[`exercises.${i}.name`] = `Maksimal ${LIMITS.exerciseName} karakter.`;
        if (ex.sets.length === 0) errors[`exercises.${i}.sets`] = "Tambahkan minimal satu set.";
        if (ex.sets.length > LIMITS.sets) errors[`exercises.${i}.sets`] = `Maksimal ${LIMITS.sets} set.`;
        const sets: GymSet[] = [];
        ex.sets.forEach((s, j) => {
          const reps = s.reps.trim();
          if (!/^\d{1,4}$/.test(reps) || Number(reps) < 1 || Number(reps) > 1000) errors[`exercises.${i}.sets.${j}.reps`] = "Repetisi 1–1000.";
          let kg: number | null = null;
          if (!s.bodyweight && s.weight.trim() !== "") {
            const w = parseDecimal(s.weight);
            if (w === null || w > 1000 || Math.round(w * 100) !== w * 100) errors[`exercises.${i}.sets.${j}.weight`] = "Beban 0–1000 kg.";
            else kg = w;
          }
          sets.push({ reps: Number(reps), weight_kg: s.bodyweight ? null : kg, bodyweight: s.bodyweight });
        });
        exercises.push({ name: exName, sets });
      });
    }
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    payload: { id: d.id, sport_id: d.sport, activity_date: d.date, name: name || null, notes: notes || null, duration_s: d.sport === "run" ? null : duration, distance_m: distance, run, exercises }
  };
}

/** Peta pesan error dari database (nama field) ke key error form. */
export function serverFieldToDraftKey(field: string): string {
  const map: Record<string, string> = {
    activity_date: "date", activity_date_future: "date", distance_m: "distance", duration_s: "duration",
    time_s: "time", rpe: "rpe", name: "name", notes: "notes", sport_id: "sport", exercises: "exercises"
  };
  if (map[field]) return map[field];
  return field.replace(/\.weight_kg$/, ".weight").replace(/\.bodyweight$/, ".weight");
}

// ---- daftar, filter, ringkasan ----
export type Period = "all" | "7" | "30" | "day";
export type ActivityFilter = { sport: SportId | null; period: Period; date: string | null };

export function parseFilter(params: Record<string, string | string[] | undefined>, today: string): ActivityFilter {
  const one = (k: string) => { const v = params[k]; return typeof v === "string" ? v : undefined; };
  const sport = isSportId(one("jenis")) ? (one("jenis") as SportId) : null;
  const p = one("periode");
  const date = one("tanggal");
  if (p === "day" && date && isLocalDate(date) && date <= today) return { sport, period: "day", date };
  if (p === "7" || p === "30") return { sport, period: p, date: null };
  return { sport, period: "all", date: null };
}
export function filterRange(f: ActivityFilter, today: string): { from: string | null; to: string | null } {
  if (f.period === "7") return { from: addDays(today, -6), to: today };
  if (f.period === "30") return { from: addDays(today, -29), to: today };
  if (f.period === "day" && f.date) return { from: f.date, to: f.date };
  return { from: null, to: null };
}
export function filterToQuery(f: ActivityFilter): string {
  const q = new URLSearchParams();
  if (f.sport) q.set("jenis", f.sport);
  if (f.period !== "all") q.set("periode", f.period);
  if (f.period === "day" && f.date) q.set("tanggal", f.date);
  const s = q.toString();
  return s ? `?${s}` : "";
}

export type Summary = {
  count: number;
  runKm: number | null;        // null = tidak ada lari pada filter ini (bukan nol)
  durationS: number | null;    // null = tidak ada durasi tercatat
  runPace: number | null;      // hanya bila semua lari memakai jenis waktu yang sama dan diketahui
  runPaceKind: TimeKind | "mixed" | null;
};
export function summarize(items: Activity[]): Summary {
  const runs = items.filter(a => a.sport_id === "run" && a.distance_m !== null && a.run);
  const durations = items.map(a => a.duration_s).filter((v): v is number => v !== null);
  const kinds = new Set(runs.map(r => r.run!.time_kind));
  let runPace: number | null = null;
  let runPaceKind: Summary["runPaceKind"] = null;
  if (runs.length > 0) {
    if (kinds.size > 1) runPaceKind = "mixed";
    else {
      runPaceKind = [...kinds][0];
      if (runPaceKind !== "unknown") {
        runPace = paceSeconds(runs.reduce((s, r) => s + r.distance_m!, 0), runs.reduce((s, r) => s + r.run!.time_s, 0));
      }
    }
  }
  return {
    count: items.length,
    runKm: runs.length ? runs.reduce((s, r) => s + r.distance_m!, 0) / 1000 : null,
    durationS: durations.length ? durations.reduce((s, v) => s + v, 0) : null,
    runPace, runPaceKind
  };
}
export function groupByDate(items: Activity[]): { date: string; items: Activity[] }[] {
  const groups = new Map<string, Activity[]>();
  for (const a of [...items].sort((x, y) => (x.activity_date < y.activity_date ? 1 : x.activity_date > y.activity_date ? -1 : 0))) {
    const list = groups.get(a.activity_date) ?? [];
    list.push(a);
    groups.set(a.activity_date, list);
  }
  return [...groups].map(([date, list]) => ({ date, items: list }));
}

/** Aktivitas lain yang mirip (tanggal & jenis sama, angka berdekatan). Hanya peringatan, tidak pernah menggabungkan. */
export function findSimilar(p: ActivityPayload, items: Activity[]): Activity | null {
  return items.find(a => {
    if (a.id === p.id || a.sport_id !== p.sport_id || a.activity_date !== p.activity_date) return false;
    if (p.sport_id === "run" && a.distance_m !== null && p.distance_m !== null) return Math.abs(a.distance_m - p.distance_m) <= Math.max(100, p.distance_m * 0.05);
    const pd = p.run?.time_s ?? p.duration_s;
    if (a.duration_s !== null && pd !== null) return Math.abs(a.duration_s - pd) <= Math.max(300, pd * 0.1);
    return false;
  }) ?? null;
}

/** Ringkasan satu baris untuk daftar; metrik yang tidak diketahui tidak ditampilkan. */
export function activityMeta(a: Activity): string[] {
  const parts: string[] = [];
  if (a.distance_m !== null) parts.push(`${formatKm(a.distance_m)} km`);
  if (a.sport_id === "run" && a.run) {
    parts.push(formatClock(a.run.time_s));
    const pace = a.distance_m ? paceSeconds(a.distance_m, a.run.time_s) : null;
    if (pace !== null) {
      const r = Math.round(pace);
      parts.push(`${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}/km`);
    }
  } else if (a.duration_s !== null) parts.push(formatDuration(a.duration_s));
  if (a.sport_id === "gym" && a.exercises.length) {
    const sets = a.exercises.reduce((s, e) => s + e.sets.length, 0);
    parts.push(`${a.exercises.length} gerakan · ${sets} set`);
  }
  return parts;
}
