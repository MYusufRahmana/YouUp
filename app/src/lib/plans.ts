import type { SupabaseClient } from "@supabase/supabase-js";
import type { Plans } from "@/domain/plans";

export type PlansLoad = { plans: Plans; failed: null | "migration" | "error" };
/** Baca program + event pemilik (RPC list_plans; database menolak non-pemilik). */
export async function loadPlans(client: SupabaseClient): Promise<PlansLoad> {
  const { data, error } = await client.rpc("list_plans");
  const empty: Plans = { events: [], programs: [] };
  if (error) return { plans: empty, failed: error.code === "PGRST202" || error.code === "42883" ? "migration" : "error" };
  const d = data as Partial<Plans> | null;
  return { plans: { events: d?.events ?? [], programs: d?.programs ?? [] }, failed: d ? null : "error" };
}
