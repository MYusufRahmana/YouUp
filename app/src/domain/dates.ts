export const TIME_ZONE = "Asia/Jakarta";
export function dateInZone(now: Date = new Date(), timeZone = TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const value = (type: string) => parts.find(p => p.type === type)!.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}
export function isLocalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T12:00:00Z`);
  return !Number.isNaN(d.valueOf()) && d.toISOString().slice(0, 10) === value;
}
export function addDays(value: string, days: number): string {
  if (!isLocalDate(value) || !Number.isInteger(days)) throw new Error("Tanggal atau jumlah hari tidak valid");
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function isoWeekday(value: string): number {
  if (!isLocalDate(value)) throw new Error("Tanggal tidak valid");
  return new Date(`${value}T12:00:00Z`).getUTCDay() || 7;
}
export function weekStart(value: string): string { return addDays(value, 1 - isoWeekday(value)); }
export function formatDate(value: string): string {
  if (!isLocalDate(value)) throw new Error("Tanggal tidak valid");
  return new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${value}T12:00:00Z`));
}
