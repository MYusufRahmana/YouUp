import type { SupabaseClient } from "@supabase/supabase-js";
import type { DailyData } from "@/domain/daily";

export type DailiesLoad = { data: DailyData; failed: null | "migration" | "error" };
/** Baca daily + penyelesaian pemilik (RPC list_dailies; database menolak non-pemilik). */
export async function loadDailies(client: SupabaseClient): Promise<DailiesLoad> {
  const { data, error } = await client.rpc("list_dailies");
  const empty: DailyData = { dailies: [], completions: [] };
  if (error) return { data: empty, failed: error.code === "PGRST202" || error.code === "42883" ? "migration" : "error" };
  const d = data as Partial<DailyData> | null;
  return { data: { dailies: d?.dailies ?? [], completions: d?.completions ?? [] }, failed: d ? null : "error" };
}
