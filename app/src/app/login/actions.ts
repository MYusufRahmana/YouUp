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
  if (error) {
    // Hanya email pemilik yang sampai ke sini, jadi penyebab spesifik aman ditampilkan.
    if (error.code === "otp_disabled" || error.code === "user_not_found") return { message: "Akun pemilik belum ada di Supabase. Buat akun dengan email ini di Authentication → Users (centang Auto Confirm), lalu coba lagi.", sent: false };
    if (error.code === "over_email_send_rate_limit" || error.status === 429) return { message: "Batas pengiriman email tercapai. Tunggu beberapa menit lalu coba lagi.", sent: false };
    return { message: `Tautan belum dapat dikirim (${error.code ?? error.status ?? "galat"}). Periksa pengaturan Authentication di Supabase.`, sent: false };
  }
  return generic;
}
export async function signOut() {
  if (getConfig()) { const client = await createSupabaseServerClient(); await client.auth.signOut(); }
  redirect("/login");
}
