export function parseDecimal(value: string): number | null {
  const clean = value.trim();
  if (!/^\d+(?:[.,]\d+)?$/.test(clean)) return null;
  const result = Number(clean.replace(",", "."));
  return Number.isFinite(result) ? result : null;
}
export function parseDuration(value: string): number | null {
  const clean = value.trim();
  if (!/^\d+:\d{2}(?::\d{2})?$/.test(clean)) return null;
  const parts = clean.split(":").map(Number);
  if (parts.slice(1).some(n => n > 59)) return null;
  const result = parts.length === 2 ? parts[0] * 60 + parts[1] : parts[0] * 3600 + parts[1] * 60 + parts[2];
  return Number.isSafeInteger(result) && result > 0 ? result : null;
}
