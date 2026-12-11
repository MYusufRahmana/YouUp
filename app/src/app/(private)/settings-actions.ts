"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getOwnerForAction } from "@/lib/auth";

const schema = z.object({ name: z.string().trim().min(1).max(24), scale: z.number().min(0.7).max(1.3), anim: z.boolean() });
export type SettingsResult = { ok: true } | { ok: false; message: string };

/** Menyimpan keadaan akhir pengaturan (bukan toggle); aman dikirim ulang. */
export async function saveSettingsAction(input: unknown): Promise<SettingsResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Nama 1–24 karakter dan ukuran api 70–130%." };
  const owner = await getOwnerForAction();
  if (!owner) return { ok: false, message: "Sesi berakhir. Masuk ulang untuk menyimpan pengaturan." };
  try {
    const { error } = await owner.client.rpc("update_profile_settings", {
      p_display_name: parsed.data.name, p_flame_scale: parsed.data.scale, p_animations: parsed.data.anim
    });
    if (error) {
      if (error.code === "PGRST202") return { ok: false, message: "Pengaturan belum bisa disimpan: migrasi pengaturan profil belum diterapkan di Supabase." };
      if (error.code === "42501") return { ok: false, message: "Sesi tidak lagi valid. Masuk ulang untuk menyimpan pengaturan." };
      if (error.code === "YU422") return { ok: false, message: "Nama 1–24 karakter dan ukuran api 70–130%." };
      return { ok: false, message: "Pengaturan belum tersimpan. Coba lagi." };
    }
    revalidatePath("/", "layout");
    return { ok: true };
  } catch {
    return { ok: false, message: "Belum dapat terhubung ke server. Pengaturan belum tersimpan." };
  }
}
