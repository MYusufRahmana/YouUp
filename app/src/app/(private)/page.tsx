import { ownerLoad } from "@/lib/auth";
import { loadPlans } from "@/lib/plans";
import { loadDailies } from "@/lib/dailies";
import { dateInZone, isLocalDate } from "@/domain/dates";
import type { Activity } from "@/domain/activity";
import { nowHour } from "@/lib/date-labels";
import { HomeView } from "@/components/home/home-view";

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const today = dateInZone();
  const q = (await searchParams).tanggal;
  const sel = typeof q === "string" && isLocalDate(q) ? q : today;
  // Status api berasal dari aktivitas tersimpan milik pemilik; tidak ada data contoh.
  const [list, plans, dailies] = await ownerLoad(client => Promise.all([client.rpc("list_activities", { p_from: null, p_to: null, p_sport: null }), loadPlans(client), loadDailies(client)]));
  const data = list.data as { items: Activity[] } | null;
  return <HomeView today={today} initialSel={sel} hour={nowHour()} items={list.error || !data ? [] : data.items} loadFailed={Boolean(list.error) || !data} plans={plans.plans} dailies={dailies.data} dailiesFailed={dailies.failed} />;
}
