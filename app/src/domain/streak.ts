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
/** Jumlah hari aktif beruntun yang berakhir pada `date` (0 bila `date` tidak aktif). */
export function runBack(active: ReadonlySet<string>, date: string): number {
  let n = 0, cursor = date;
  while (active.has(cursor)) { n++; cursor = addDays(cursor, -1); }
  return n;
}
/** Status streak gaya prototipe: on = hari ini aktif, wait = hari ini belum tapi kemarin aktif (belum putus). */
export function streakState(active: ReadonlySet<string>, today: string): { n: number; st: "on" | "wait" | "none" } {
  if (active.has(today)) return { n: runBack(active, today), st: "on" };
  const y = addDays(today, -1);
  if (active.has(y)) return { n: runBack(active, y), st: "wait" };
  return { n: 0, st: "none" };
}
