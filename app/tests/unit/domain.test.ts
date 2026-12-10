import { describe, expect, it } from "vitest";
import { addDays, dateInZone, formatDate, isoWeekday, isLocalDate, weekStart } from "@/domain/dates";
import { parseDecimal, parseDuration } from "@/domain/parse";
import { achieved10k, formatPace, paceSeconds } from "@/domain/pace";
import { streaks } from "@/domain/streak";
import { getConfig, isOwnerEmail } from "@/lib/config";
describe("training dates", () => {
 it("changes day at Jakarta midnight", () => {
  expect(dateInZone(new Date("2026-12-10T16:59:59Z"))).toBe("2026-12-10");
  expect(dateInZone(new Date("2026-12-10T17:00:00Z"))).toBe("2026-12-11");
  expect(dateInZone(new Date("2026-12-10T23:59:00-08:00"))).toBe("2026-12-11");
 });
 it("validates real calendar dates", () => {
  expect(isLocalDate("2026-02-29")).toBe(false);
  expect(isLocalDate("2028-02-29")).toBe(true);
  expect(isLocalDate("2026-13-01")).toBe(false);
  expect(isLocalDate("bad")).toBe(false);
  expect(() => addDays("bad", 1)).toThrow();
  expect(() => isoWeekday("bad")).toThrow();
  expect(() => formatDate("bad")).toThrow();
 });
 it("uses ISO days and crosses calendar boundaries", () => {
  expect(isoWeekday("2026-12-07")).toBe(1);
  expect(isoWeekday("2026-12-13")).toBe(7);
  expect(weekStart("2026-12-13")).toBe("2026-12-07");
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  expect(addDays("2028-03-01", -1)).toBe("2028-02-29");
  expect(formatDate("2026-12-10")).toContain("Desember");
 });
});
describe("input and pace", () => {
 it.each([["5,2",5.2],["5.2",5.2],[" 5 ",5],["",null],["1.234,56",null],["-1",null],["Infinity",null]])("parses %s", (value,result) => expect(parseDecimal(value as string)).toBe(result));
 it.each([["33:48",2028],["1:02:30",3750],["00:00",null],["1:60",null],["1:60:00",null],["1:2",null],["1:00:00:00",null]])("parses duration %s", (value,result) => expect(parseDuration(value as string)).toBe(result));
 it("calculates pace only from valid data", () => {
  expect(paceSeconds(5200,2028)).toBe(390);
  expect(formatPace(paceSeconds(5200,2028))).toBe("6:30/km");
  expect(paceSeconds(0,500)).toBeNull();
  expect(paceSeconds(100,NaN)).toBeNull();
  expect(formatPace(null)).toBe("—");
  expect(formatPace(359.9)).toBe("6:00/km");
 });
 it("distinguishes an hour and sub-60 without inventing splits", () => {
  expect(achieved10k(10000,3600)).toEqual({withinHour:true,sub60:false});
  expect(achieved10k(10000,3599)).toEqual({withinHour:true,sub60:true});
  expect(achieved10k(11000,3500).sub60).toBe(false);
  expect(achieved10k(10000,-1).sub60).toBe(false);
 });
});
describe("streaks", () => {
 it("starts empty", () => expect(streaks([],"2026-12-10")).toEqual({current:0,longest:0,activeToday:false}));
 it("counts dates once and preserves yesterday's streak", () => {
  expect(streaks(["2026-12-08","2026-12-09","2026-12-09","2026-12-11","bad"],"2026-12-10")).toEqual({current:2,longest:2,activeToday:false});
 });
 it("recalculates gaps and corrections", () => {
  expect(streaks(["2026-12-07","2026-12-08"],"2026-12-10").current).toBe(0);
  expect(streaks(["2026-12-07","2026-12-08","2026-12-10"],"2026-12-10")).toEqual({current:1,longest:2,activeToday:true});
 });
});
describe("owner configuration", () => {
 it("fails closed without credentials", () => expect(getConfig()).toBeNull());
 it("matches only the exact owner email", () => {
  expect(isOwnerEmail(" OWNER@EXAMPLE.COM ","owner@example.com")).toBe(true);
  expect(isOwnerEmail("owner+other@example.com","owner@example.com")).toBe(false);
  expect(isOwnerEmail(undefined,"owner@example.com")).toBe(false);
 });
});
