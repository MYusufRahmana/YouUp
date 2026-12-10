"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getConfig, isOwnerEmail } from "@/lib/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
export type LoginState = { message: string; sent: boolean };
export async function requestLogin(_previous: LoginState, form: FormData): Promise<LoginState> {
  const config = getConfig();
  if (!config) return { message: "Koneksi belum disiapkan. Ikuti panduan pengaturan terlebih dahulu.", sent: false };
  const email = z.email().safeParse(String(form.get("email") ?? "").trim().toLowerCase());
  if (!email.success) return { message: "Isi alamat email yang valid.", sent: false };
  const generic = { message: "Jika email terdaftar sebagai pemilik, tautan masuk akan dikirim. Periksa kotak masuk Anda.", sent: true };
  if (!isOwnerEmail(email.data, config.ownerEmail)) return generic;
  const client = await createSupabaseServerClient();
  const { error } = await client.auth.signInWithOtp({ email: email.data, options: {
    shouldCreateUser: false,
    emailRedirectTo: new URL("/auth/confirm", config.appUrl).toString()
  } });
  if (error) return { message: "Tautan belum dapat dikirim. Tunggu sebentar atau periksa pengaturan akun pemilik.", sent: false };
  return generic;
}
export async function signOut() {
  if (getConfig()) { const client = await createSupabaseServerClient(); await client.auth.signOut(); }
  redirect("/login");
}
