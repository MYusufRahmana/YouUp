/* Daily (PRD FR-10): kebiasaan wajib buatan pengguna. Penyelesaian biner per tanggal; tidak menambah km/durasi/volume. */
export type Daily = { id: string; name: string; schedule: "daily" | "days"; days: number[]; start_date: string; archived_on: string | null; version: number };
export type DailyCompletion = { daily_id: string; date: string };
export type DailyData = { dailies: Daily[]; completions: DailyCompletion[] };
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];
const SHORT = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const dow = (d: string) => new Date(d + "T00:00:00Z").getUTCDay();

export const scheduledOn = (d: Daily, date: string) =>
  d.start_date <= date && (!d.archived_on || date < d.archived_on) && (d.schedule === "daily" || d.days.includes(dow(date)));
/** Daily yang tampil pada tanggal: terjadwal, atau sudah diselesaikan pada tanggal itu (riwayat tetap terlihat). */
export const dailiesFor = (dailies: Daily[], doneIds: ReadonlySet<string>, date: string) =>
  dailies.filter(d => doneIds.has(d.id) || scheduledOn(d, date));
export const schedText = (d: Pick<Daily, "schedule" | "days">) =>
  d.schedule === "daily" ? "Setiap hari" : WEEK_ORDER.filter(x => d.days.includes(x)).map(x => SHORT[x]).join(", ");

export type DailyDraft = { id: string; name: string; schedule: "daily" | "days"; days: number[]; start: string };
export type DailyPayload = { id: string; name: string; schedule: "daily" | "days"; days: number[]; start_date: string };
export function validateDaily(f: DailyDraft): { ok: true; payload: DailyPayload } | { ok: false; errors: Record<string, string> } {
  const E: Record<string, string> = {};
  const name = f.name.trim().replace(/\s+/g, " ");
  if (!name) E.name = "Isi nama daily.";
  else if (name.length > 50) E.name = "Nama maksimal 50 karakter.";
  if (f.schedule === "days" && !f.days.length) E.days = "Pilih minimal satu hari.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.start)) E.start = "Pilih tanggal mulai.";
  if (Object.keys(E).length) return { ok: false, errors: E };
  return { ok: true, payload: { id: f.id, name, schedule: f.schedule, days: f.schedule === "days" ? [...new Set(f.days)].sort() : [], start_date: f.start } };
}
