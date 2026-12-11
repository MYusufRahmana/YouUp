import { requireOwner } from "@/lib/auth";
import { dateInZone } from "@/domain/dates";
import type { Activity } from "@/domain/activity";
import { ProfileView } from "@/components/profile/profile-view";

export default async function ProfilePage() {
  const { client } = await requireOwner();
  const today = dateInZone();
  const list = await client.rpc("list_activities", { p_from: null, p_to: null, p_sport: null });
  const data = list.data as { items: Activity[] } | null;
  return <ProfileView today={today} items={list.error || !data ? [] : data.items} loadFailed={Boolean(list.error) || !data} />;
}
