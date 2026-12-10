import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getConfig } from "@/lib/config";
export async function createSupabaseServerClient() {
  const config = getConfig();
  if (!config) throw new Error("Konfigurasi aplikasi belum lengkap");
  const cookieStore = await cookies();
  return createServerClient(config.supabaseUrl, config.publishableKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(values) {
        // Server Components cannot set cookies; proxy refreshes the session.
        try { for (const { name, value, options } of values) cookieStore.set(name, value, options); } catch {}
      }
    }
  });
}
