"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getOwnerForAction } from "@/lib/auth";
import { SPORT_IDS, TIME_KINDS, CONTINUITIES, LIMITS } from "@/domain/activity";

// Validasi ulang di server (database tetap menjadi penjaga terakhir).
const setSchema = z.object({ reps: z.int().min(1).max(1000), weight_kg: z.number().min(0).max(1000).nullable(), bodyweight: z.boolean() })
  .refine(s => !(s.bodyweight && s.weight_kg !== null));
const payloadSchema = z.object({
  id: z.uuid(),
  sport_id: z.enum(SPORT_IDS),
  activity_date: z.iso.date(),
  name: z.string().max(LIMITS.name).nullable(),
  notes: z.string().max(LIMITS.notes).nullable(),
  duration_s: z.int().min(60).max(86400).nullable(),
  distance_m: z.int().min(1).max(LIMITS.otherMaxM).nullable(),
  run: z.object({ time_s: z.int().min(1).max(172800), time_kind: z.enum(TIME_KINDS), continuity: z.enum(CONTINUITIES), rpe: z.int().min(1).max(10).nullable() }).nullable(),
  exercises: z.array(z.object({ name: z.string().min(1).max(LIMITS.exerciseName), sets: z.array(setSchema).min(1).max(LIMITS.sets) })).max(LIMITS.exercises)
});
const saveSchema = z.object({ requestId: z.uuid(), expectedVersion: z.int().min(1).nullable(), activity: payloadSchema });
const deleteSchema = z.object({ requestId: z.uuid(), id: z.uuid(), expectedVersion: z.int().min(1) });

export type ActionError = { ok: false; kind: "auth" | "validation" | "conflict" | "reused" | "not_found" | "network"; message: string; field?: string; currentVersion?: number };
export type SaveResult = { ok: true; id: string; version: number; status: "created" | "updated"; replayed: boolean } | ActionError;
export type DeleteResult = { ok: true; replayed: boolean } | ActionError;

type DbError = { code?: string; message?: string; details?: string | null };
function mapError(error: DbError): ActionError {
  switch (error.code) {
    case "42501": return { ok: false, kind: "auth", message: "Sesi tidak lagi valid. Masuk ulang; isi form tetap tersimpan di layar ini." };
    case "YU422": return { ok: false, kind: "validation", message: "Ada isian yang belum valid.", field: error.message };
    case "YU404": return { ok: false, kind: "not_found", message: "Aktivitas ini sudah tidak ada. Mungkin sudah dihapus dari perangkat lain." };
    case "YU409":
      if (error.message === "request_reused") return { ok: false, kind: "reused", message: "Permintaan bentrok. Coba simpan lagi." };
      return { ok: false, kind: "conflict", message: "Aktivitas ini sudah diubah di tempat lain. Muat ulang untuk melihat versi terbaru; isi form Anda belum disimpan.", currentVersion: error.details ? Number(error.details) || undefined : undefined };
    default: return { ok: false, kind: "network", message: "Belum dapat terhubung ke server. Isi form tetap ada; coba simpan lagi." };
  }
}
const unauthorized: ActionError = { ok: false, kind: "auth", message: "Sesi berakhir. Masuk ulang; isi form tetap ada di layar ini." };

export async function saveActivityAction(input: unknown): Promise<SaveResult> {
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, kind: "validation", message: "Ada isian yang belum valid." };
  const owner = await getOwnerForAction();
  if (!owner) return unauthorized;
  try {
    const { data, error } = await owner.client.rpc("save_activity", {
      p_request_id: parsed.data.requestId, p_activity: parsed.data.activity, p_expected_version: parsed.data.expectedVersion
    });
    if (error) return mapError(error);
    const r = data as { id: string; version: number; status: "created" | "updated"; replayed: boolean };
    revalidatePath("/aktivitas");
    revalidatePath("/");
    return { ok: true, id: r.id, version: r.version, status: r.status, replayed: r.replayed };
  } catch {
    // Jangan mencatat payload latihan ke log.
    return mapError({});
  }
}

export async function deleteActivityAction(input: unknown): Promise<DeleteResult> {
  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, kind: "validation", message: "Permintaan hapus tidak valid." };
  const owner = await getOwnerForAction();
  if (!owner) return unauthorized;
  try {
    const { data, error } = await owner.client.rpc("delete_activity", {
      p_request_id: parsed.data.requestId, p_id: parsed.data.id, p_expected_version: parsed.data.expectedVersion
    });
    if (error) return mapError(error);
    revalidatePath("/aktivitas");
    revalidatePath("/");
    return { ok: true, replayed: Boolean((data as { replayed?: boolean }).replayed) };
  } catch {
    return mapError({});
  }
}
