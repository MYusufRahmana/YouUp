import { describe, expect, it } from "vitest";
import { runBack, streakState } from "@/domain/streak";

describe("streakState (aturan prototipe)", () => {
  const t = "2026-12-10";
  it("is none for an empty account", () => expect(streakState(new Set(), t)).toEqual({ n: 0, st: "none" }));
  it("counts back from today when today is active", () => expect(streakState(new Set(["2026-12-08", "2026-12-09", t]), t)).toEqual({ n: 3, st: "on" }));
  it("keeps the streak waiting when only yesterday is active", () => expect(streakState(new Set(["2026-12-08", "2026-12-09"]), t)).toEqual({ n: 2, st: "wait" }));
  it("breaks after a missed day", () => expect(streakState(new Set(["2026-12-07"]), t)).toEqual({ n: 0, st: "none" }));
  it("runBack stops at the first gap", () => expect(runBack(new Set(["2026-12-05", "2026-12-07", "2026-12-08"]), "2026-12-08")).toBe(2));
});
