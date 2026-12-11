"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getOwnerForAction } from "@/lib/auth";
import { SPORT_IDS } from "@/domain/activity";

/* Server Action Program & Event. Validasi ulang di server; database (RPC + RLS) tetap penjaga terakhir.
   Setiap mutasi membawa requestId stabil dari form: klik ganda/coba ulang tidak membuat data ganda. */
const date = z.iso.date();
const session = z.object({
  id: z.uuid(), weekday: z.int().min(0).max(6), sport_id: z.enum([...SPORT_IDS, "rest"]), name: z.string().min(1).max(50),
  distance_m: z.int().min(1).max(100000).nullable(), duration_min: z.int().min(1).max(600).nullable(), notes: z.string().max(200).nullable(),
  exercises: z.array(z.object({ name: z.string().min(1).max(60), sets: z.int().min(1).max(20), reps: z.int().min(1).max(1000) })).max(20)
});
const program = z.object({
  id: z.uuid(), name: z.string().min(1).max(50), template: z.enum(["mix", "10k", "hm", "gym3"]).nullable(), event_id: z.uuid().nullable(),
  weeks: z.union([z.literal(4), z.literal(6), z.literal(8), z.literal(12), z.literal(16)]).nullable(), start_date: date.nullable(),
  sessions: z.array(session).min(1).max(70)
});
const event = z.object({
  id: z.uuid(), sport_id: z.enum(SPORT_IDS), name: z.string().min(1).max(60), event_date: date, location: z.string().max(40).nullable(),
  distance_m: z.int().min(1).max(300000).nullable(), status: z.enum(["plan", "registered"]), target_s: z.int().min(1).max(172800).nullable(),
  result_s: z.int().min(1).max(172800).nullable(), result_text: z.string().max(40).nullable(), notes: z.string().max(300).nullable()
});
const ver = z.int().min(1);
const saveProgramSchema = z.object({ requestId: z.uuid(), expectedVersion: ver.nullable(), program });
const scheduleSchema = z.object({ requestId: z.uuid(), id: z.uuid(), expectedVersion: ver, start: date.nullable() });
const deleteSchema = z.object({ requestId: z.uuid(), id: z.uuid(), expectedVersion: ver });
const saveEventSchema = z.object({ requestId: z.uuid(), expectedVersion: ver.nullable(), event });

export type PlanError = { ok: false; kind: "auth" | "validation" | "conflict" | "reused" | "not_found" | "migration" | "network"; message: string; field?: string };
export type ProgramChange = { id: string; name: string; change: "ended" | "unscheduled" };
export type PlanResult = { ok: true; id: string; version?: number; replayed: boolean; changes: ProgramChange[] } | PlanError;

type DbError = { code?: string; message?: string };
function mapError(e: DbError, what: string): PlanError {
  switch (e.code) {
    case "42501": return { ok: false, kind: "auth", message: "Sesi tidak lagi valid. Masuk ulang; isian tetap ada di layar ini." };
    case "YU422": return { ok: false, kind: "validation", message: "Ada isian yang belum valid.", field: e.message };
    case "YU404": return { ok: false, kind: "not_found", message: `${what} ini sudah tidak ada. Mungkin sudah dihapus di perangkat lain.` };
    case "YU409": return e.message === "request_reused"
      ? { ok: false, kind: "reused", message: "Permintaan bentrok. Coba simpan lagi." }
      : { ok: false, kind: "conflict", message: `${what} ini sudah diubah di tempat lain. Tutup lalu buka lagi untuk melihat versi terbaru.` };
    case "PGRST202": case "42883": case "42P01":
      return { ok: false, kind: "migration", message: what === "Daily" ? "Database belum siap untuk Daily: migrasi 202612110003 belum diterapkan." : "Database belum siap untuk Program/Event: migrasi 202612110002 belum diterapkan." };
    default: return { ok: false, kind: "network", message: "Belum dapat terhubung ke server. Isian tetap ada; coba simpan lagi." };
  }
}
const unauthorized: PlanError = { ok: false, kind: "auth", message: "Sesi berakhir. Masuk ulang; isian tetap ada di layar ini." };
const invalid: PlanError = { ok: false, kind: "validation", message: "Ada isian yang belum valid." };

async function call(fn: string, args: Record<string, unknown>, what: string): Promise<PlanResult> {
  const owner = await getOwnerForAction();
  if (!owner) return unauthorized;
  try {
    const { data, error } = await owner.client.rpc(fn, args);
    if (error) return mapError(error, what);
    const r = data as { id: string; version?: number; replayed?: boolean; changes?: ProgramChange[] };
    // Program/Event tampil di Hari Ini, Program, dan Profil: buang cache router untuk seluruh area pribadi.
    revalidatePath("/", "layout");
    return { ok: true, id: r.id, version: r.version, replayed: Boolean(r.replayed), changes: r.changes ?? [] };
  } catch {
    return mapError({}, what); // jangan mencatat isi program/event ke log
  }
}

export async function saveProgramAction(input: unknown): Promise<PlanResult> {
  const p = saveProgramSchema.safeParse(input);
  if (!p.success) return invalid;
  return call("save_program", { p_request_id: p.data.requestId, p_program: p.data.program, p_expected_version: p.data.expectedVersion }, "Program");
}
export async function setProgramScheduleAction(input: unknown): Promise<PlanResult> {
  const p = scheduleSchema.safeParse(input);
  if (!p.success) return invalid;
  return call("set_program_schedule", { p_request_id: p.data.requestId, p_id: p.data.id, p_expected_version: p.data.expectedVersion, p_start: p.data.start }, "Program");
}
export async function deleteProgramAction(input: unknown): Promise<PlanResult> {
  const p = deleteSchema.safeParse(input);
  if (!p.success) return invalid;
  return call("delete_program", { p_request_id: p.data.requestId, p_id: p.data.id, p_expected_version: p.data.expectedVersion }, "Program");
}
export async function saveEventAction(input: unknown): Promise<PlanResult> {
  const p = saveEventSchema.safeParse(input);
  if (!p.success) return invalid;
  return call("save_event", { p_request_id: p.data.requestId, p_event: p.data.event, p_expected_version: p.data.expectedVersion }, "Event");
}
export async function deleteEventAction(input: unknown): Promise<PlanResult> {
  const p = deleteSchema.safeParse(input);
  if (!p.success) return invalid;
  return call("delete_event", { p_request_id: p.data.requestId, p_id: p.data.id, p_expected_version: p.data.expectedVersion }, "Event");
}

/* ---- Daily ---- */
const daily = z.object({ id: z.uuid(), name: z.string().min(1).max(50), schedule: z.enum(["daily", "days"]), days: z.array(z.int().min(0).max(6)).max(7), start_date: date });
const saveDailySchema = z.object({ requestId: z.uuid(), expectedVersion: ver.nullable(), daily });
const archiveSchema = z.object({ requestId: z.uuid(), id: z.uuid(), expectedVersion: ver, archived: z.boolean() });
const completionSchema = z.object({ opId: z.uuid(), dailyId: z.uuid(), date, done: z.boolean() });

export async function saveDailyAction(input: unknown): Promise<PlanResult> {
  const p = saveDailySchema.safeParse(input);
  if (!p.success) return invalid;
  return call("save_daily", { p_request_id: p.data.requestId, p_daily: p.data.daily, p_expected_version: p.data.expectedVersion }, "Daily");
}
export async function setDailyArchivedAction(input: unknown): Promise<PlanResult> {
  const p = archiveSchema.safeParse(input);
  if (!p.success) return invalid;
  return call("set_daily_archived", { p_request_id: p.data.requestId, p_id: p.data.id, p_expected_version: p.data.expectedVersion, p_archived: p.data.archived }, "Daily");
}
/** Keadaan yang diinginkan (selesai/belum) untuk satu daily pada satu tanggal, dengan opId stabil. */
export async function setDailyCompletionAction(input: unknown): Promise<PlanResult> {
  const p = completionSchema.safeParse(input);
  if (!p.success) return invalid;
  const r = await call("set_daily_completion", { p_op_id: p.data.opId, p_daily_id: p.data.dailyId, p_date: p.data.date, p_done: p.data.done }, "Daily");
  return r.ok ? { ...r, id: p.data.dailyId } : r;
}
