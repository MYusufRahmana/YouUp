import { ownerLoad } from "@/lib/auth";
import { loadPlans } from "@/lib/plans";
import { dateInZone } from "@/domain/dates";
import type { Activity } from "@/domain/activity";
import { ProfileView } from "@/components/profile/profile-view";

export default async function ProfilePage() {
  const today = dateInZone();
  // Aktivitas dan event/program diambil sejajar (bukan berurutan).
  const [list, plans] = await ownerLoad(client => Promise.all([client.rpc("list_activities", { p_from: null, p_to: null, p_sport: null }), loadPlans(client)]));
  const data = list.data as { items: Activity[] } | null;
  return <ProfileView today={today} items={list.error || !data ? [] : data.items} loadFailed={Boolean(list.error) || !data} plans={plans.plans} plansFailed={plans.failed} />;
}
