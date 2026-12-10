export function paceSeconds(distanceM: number, durationS: number): number | null {
  if (!Number.isFinite(distanceM) || !Number.isFinite(durationS) || distanceM <= 0 || durationS <= 0) return null;
  return durationS / (distanceM / 1000);
}
export function formatPace(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) return "—";
  const rounded = Math.round(seconds);
  return `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, "0")}/km`;
}
export function achieved10k(distanceM: number, elapsedS: number): { withinHour: boolean; sub60: boolean } {
  const valid = Number.isFinite(distanceM) && distanceM === 10000 && Number.isFinite(elapsedS) && elapsedS > 0;
  return { withinHour: valid && elapsedS <= 3600, sub60: valid && elapsedS < 3600 };
}
