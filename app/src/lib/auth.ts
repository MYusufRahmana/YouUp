import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getConfig, isOwnerEmail } from "@/lib/config";

/* Sesi pemilik untuk Server Component.
   - proxy.ts sudah memanggil auth.getUser() (verifikasi ke server Auth + penyegaran sesi) pada request yang sama.
   - Di sini dipakai getClaims(): tanda tangan JWT diverifikasi lokal bila proyek memakai kunci asimetris,
     dan otomatis kembali ke getUser() bila tidak. Tidak ada jalur tanpa verifikasi.
   - Pemeriksaan database owner_access() dijalankan sejajar dengan pengambilan data halaman. Ini aman karena
     setiap RPC/tabel data sendiri menolak non-pemilik (RLS/owner_access di database), dan hasilnya tidak
     ditampilkan bila owner_access gagal (redirect). */
export const ownerSession = cache(async () => {
  const config = getConfig();
  if (!config) redirect("/setup");
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) redirect("/login");
  if (!isOwnerEmail(typeof claims.email === "string" ? claims.email : undefined, config.ownerEmail)) redirect("/login?error=access");
  const access = Promise.resolve(client.rpc("owner_access")).then(({ data: allowed, error: dbError }) => { if (dbError || !allowed) redirect("/login?error=database"); });
  // Hindari unhandled rejection bila pemanggil belum sempat menunggu; pemanggil tetap wajib await access.
  access.catch(() => {});
  return { client, userId: claims.sub as string, access };
});

/** Pemilik terverifikasi penuh (identitas + owner_access database). */
export const requireOwner = cache(async () => {
  const s = await ownerSession();
  await s.access;
  return { client: s.client, userId: s.userId };
});

/** Ambil data halaman sejajar dengan pemeriksaan owner_access. */
export async function ownerLoad<T>(load: (client: Awaited<ReturnType<typeof ownerSession>>["client"]) => PromiseLike<T>): Promise<T> {
  const s = await ownerSession();
  const [, result] = await Promise.all([s.access, load(s.client)]);
  return result;
}

/** Untuk Server Action: kembalikan null alih-alih redirect agar isi form tidak hilang. */
export async function getOwnerForAction() {
  const config = getConfig();
  if (!config) return null;
  const client = await createSupabaseServerClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user || !user.email_confirmed_at || !isOwnerEmail(user.email, config.ownerEmail)) return null;
  return { client, user };
}
