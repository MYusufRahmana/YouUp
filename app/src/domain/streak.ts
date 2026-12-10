import { addDays, isLocalDate } from "./dates";
export function streaks(dates: string[], today: string): { current: number; longest: number; activeToday: boolean } {
  if (!isLocalDate(today)) throw new Error("Tanggal tidak valid");
  const active = new Set(dates.filter(d => isLocalDate(d) && d <= today));
  const sorted = [...active].sort();
  let longest = 0, run = 0, previous: string | undefined;
  for (const date of sorted) {
    run = previous && addDays(previous, 1) === date ? run + 1 : 1;
    longest = Math.max(longest, run); previous = date;
  }
  let cursor = active.has(today) ? today : addDays(today, -1), current = 0;
  while (active.has(cursor)) { current++; cursor = addDays(cursor, -1); }
  return { current, longest, activeToday: active.has(today) };
}
