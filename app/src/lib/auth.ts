import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getConfig, isOwnerEmail } from "@/lib/config";
export const requireOwner = cache(async () => {
  const config = getConfig();
  if (!config) redirect("/setup");
  const client = await createSupabaseServerClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) redirect("/login");
  if (!user.email_confirmed_at || !isOwnerEmail(user.email, config.ownerEmail)) redirect("/login?error=access");
  const { data: allowed, error: dbError } = await client.rpc("owner_access");
  if (dbError || !allowed) redirect("/login?error=database");
  return { client, user };
});
/** Untuk Server Action: kembalikan null alih-alih redirect agar isi form tidak hilang. */
export async function getOwnerForAction() {
  const config = getConfig();
  if (!config) return null;
  const client = await createSupabaseServerClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user || !user.email_confirmed_at || !isOwnerEmail(user.email, config.ownerEmail)) return null;
  return { client, user };
}
