import { requireOwner } from "@/lib/auth";
import { dateInZone } from "@/domain/dates";
import { filterRange, parseFilter, type Activity } from "@/domain/activity";
import { ActivitiesView } from "@/components/activities/activities-view";

export default async function ActivitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { client } = await requireOwner();
  const today = dateInZone();
  const filter = parseFilter(await searchParams, today);
  const range = filterRange(filter, today);
  const [list, names] = await Promise.all([
    client.rpc("list_activities", { p_from: range.from, p_to: range.to, p_sport: filter.sport }),
    client.rpc("list_exercise_names")
  ]);
  const data = list.data as { items: Activity[]; total: number; truncated: boolean } | null;
  return (
    <ActivitiesView
      today={today}
      filter={filter}
      items={list.error || !data ? [] : data.items}
      truncated={Boolean(data?.truncated)}
      loadFailed={Boolean(list.error) || !data}
      exerciseNames={names.error || !Array.isArray(names.data) ? [] : (names.data as string[])}
    />
  );
}
