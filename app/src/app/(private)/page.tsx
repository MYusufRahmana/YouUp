import { requireOwner } from "@/lib/auth";
import { dateInZone, isLocalDate } from "@/domain/dates";
import type { Activity } from "@/domain/activity";
import { nowHour } from "@/lib/date-labels";
import { HomeView } from "@/components/home/home-view";

export default async function HomePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { client } = await requireOwner();
  const today = dateInZone();
  const q = (await searchParams).tanggal;
  const sel = typeof q === "string" && isLocalDate(q) ? q : today;
  // Status api berasal dari aktivitas tersimpan milik pemilik; tidak ada data contoh.
  const list = await client.rpc("list_activities", { p_from: null, p_to: null, p_sport: null });
  const data = list.data as { items: Activity[] } | null;
  return <HomeView today={today} initialSel={sel} hour={nowHour()} items={list.error || !data ? [] : data.items} loadFailed={Boolean(list.error) || !data} />;
}
