import { describe, expect, it } from "vitest";
import { dailiesFor, scheduledOn, schedText, validateDaily, type Daily } from "@/domain/daily";

const d = (p: Partial<Daily>): Daily => ({ id: "a", name: "Push up", schedule: "daily", days: [], start_date: "2026-12-01", archived_on: null, version: 1, ...p });
describe("daily", () => {
  it("jadwal: mulai, hari tertentu, arsip", () => {
    expect(scheduledOn(d({}), "2026-11-30")).toBe(false);
    expect(scheduledOn(d({}), "2026-12-11")).toBe(true);
    expect(scheduledOn(d({ schedule: "days", days: [1, 3] }), "2026-12-14")).toBe(true); // Senin
    expect(scheduledOn(d({ schedule: "days", days: [1, 3] }), "2026-12-11")).toBe(false); // Jumat
    expect(scheduledOn(d({ archived_on: "2026-12-10" }), "2026-12-11")).toBe(false);
  });
  it("daily terarsip tetap tampil pada tanggal yang sudah dicentang", () => {
    expect(dailiesFor([d({ archived_on: "2026-12-05" })], new Set(["a"]), "2026-12-11")).toHaveLength(1);
    expect(dailiesFor([d({ archived_on: "2026-12-05" })], new Set(), "2026-12-11")).toHaveLength(0);
  });
  it("teks jadwal dan validasi", () => {
    expect(schedText({ schedule: "days", days: [0, 1, 5] })).toBe("Sen, Jum, Min");
    expect(validateDaily({ id: "a", name: " ", schedule: "days", days: [], start: "" })).toMatchObject({ ok: false, errors: { name: expect.any(String), days: expect.any(String), start: expect.any(String) } });
    expect(validateDaily({ id: "a", name: " Sit  up ", schedule: "days", days: [3, 1, 3], start: "2026-12-11" })).toMatchObject({ ok: true, payload: { name: "Sit up", days: [1, 3] } });
  });
});
