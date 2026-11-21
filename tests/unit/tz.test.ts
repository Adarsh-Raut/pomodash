import { describe, expect, it } from "vitest";
import {
  calculateStreaks,
  dayKey,
  endOfDay,
  getPeriodRange,
  getTodayRange,
  safeTimeZone,
  startOfDay,
  toYmd,
} from "@/lib/tz";

describe("time zone helpers", () => {
  it("assigns an evening IST session to the user's day, not the UTC day", () => {
    // 23:30 IST on 3 Mar == 18:00 UTC on 3 Mar; 00:30 IST on 4 Mar == 19:00 UTC on 3 Mar
    const lateNight = new Date("2026-03-03T19:00:00Z");
    expect(dayKey(lateNight, "UTC")).toBe("2026-03-03");
    expect(dayKey(lateNight, "Asia/Kolkata")).toBe("2026-03-04");
  });

  it("computes start/end of day in the zone", () => {
    const ymd = { y: 2026, m: 3, d: 4 };
    expect(startOfDay(ymd, "Asia/Kolkata").toISOString()).toBe("2026-03-03T18:30:00.000Z");
    expect(endOfDay(ymd, "Asia/Kolkata").toISOString()).toBe("2026-03-04T18:29:59.999Z");
    expect(startOfDay(ymd, "America/Los_Angeles").toISOString()).toBe("2026-03-04T08:00:00.000Z");
  });

  it("handles DST days (23h and 25h long)", () => {
    // US spring forward: 8 Mar 2026
    const spring = { y: 2026, m: 3, d: 8 };
    const sMs = endOfDay(spring, "America/New_York").getTime() - startOfDay(spring, "America/New_York").getTime() + 1;
    expect(sMs).toBe(23 * 3600_000);
    // US fall back: 1 Nov 2026
    const fall = { y: 2026, m: 11, d: 1 };
    const fMs = endOfDay(fall, "America/New_York").getTime() - startOfDay(fall, "America/New_York").getTime() + 1;
    expect(fMs).toBe(25 * 3600_000);
  });

  it("falls back to UTC for invalid zones", () => {
    expect(safeTimeZone("Not/AZone")).toBe("UTC");
    expect(safeTimeZone(undefined)).toBe("UTC");
    expect(safeTimeZone("Asia/Kolkata")).toBe("Asia/Kolkata");
  });

  it("today range follows the zone", () => {
    const now = new Date("2026-03-03T22:00:00Z"); // 03:30 on 4 Mar in IST
    const { start, end } = getTodayRange("Asia/Kolkata", now);
    expect(start.toISOString()).toBe("2026-03-03T18:30:00.000Z");
    expect(end.toISOString()).toBe("2026-03-04T18:29:59.999Z");
  });
});

describe("getPeriodRange", () => {
  const now = new Date("2026-03-04T10:00:00Z"); // Wednesday

  it("week starts Monday", () => {
    const r = getPeriodRange("week", 0, "UTC", now);
    expect(r.buckets[0].key).toBe("2026-03-02");
    expect(r.buckets[6].key).toBe("2026-03-08");
    expect(r.label).toBe("This Week");
    expect(r.buckets[0].label).toBe("Mar 2 (Mon)");
  });

  it("week offset moves back whole weeks", () => {
    const r = getPeriodRange("week", 1, "UTC", now);
    expect(r.buckets[0].key).toBe("2026-02-23");
    expect(r.label).toBe("Last Week");
  });

  it("month has the right number of buckets, incl. leap years and offsets across years", () => {
    expect(getPeriodRange("month", 0, "UTC", now).buckets).toHaveLength(31);
    expect(getPeriodRange("month", 1, "UTC", now).buckets).toHaveLength(28);
    const jan = new Date("2028-01-15T00:00:00Z");
    const r = getPeriodRange("month", 11, "UTC", jan);
    expect(r.buckets[0].key).toBe("2027-02-01");
    expect(getPeriodRange("month", 11, "UTC", jan).buckets).toHaveLength(28);
    expect(getPeriodRange("month", 10, "UTC", jan).buckets).toHaveLength(31); // Mar 2027
    expect(getPeriodRange("month", 1, "UTC", new Date("2028-03-10T00:00:00Z")).buckets).toHaveLength(29);
  });

  it("year has 12 month buckets", () => {
    const r = getPeriodRange("year", 0, "UTC", now);
    expect(r.buckets).toHaveLength(12);
    expect(r.bucketUnit).toBe("month");
    expect(r.start.toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(r.end.toISOString()).toBe("2026-12-31T23:59:59.999Z");
  });

  it("range boundaries use the user's zone", () => {
    const r = getPeriodRange("week", 0, "Asia/Kolkata", now);
    expect(r.start.toISOString()).toBe("2026-03-01T18:30:00.000Z");
  });

  it("toYmd agrees across zones near midnight", () => {
    expect(toYmd(new Date("2026-03-04T00:30:00Z"), "America/Los_Angeles")).toEqual({ y: 2026, m: 3, d: 3 });
  });
});

describe("calculateStreaks", () => {
  const today = { y: 2026, m: 3, d: 10 };

  it("is zero with no activity", () => {
    expect(calculateStreaks([], today)).toEqual({ currentStreak: 0, longestStreak: 0 });
  });

  it("counts a streak that includes today", () => {
    expect(calculateStreaks(["2026-03-10", "2026-03-09", "2026-03-08"], today).currentStreak).toBe(3);
  });

  it("keeps yesterday's streak alive until today ends", () => {
    expect(calculateStreaks(["2026-03-09", "2026-03-08"], today).currentStreak).toBe(2);
  });

  it("breaks after a missed day", () => {
    expect(calculateStreaks(["2026-03-08"], today).currentStreak).toBe(0);
  });

  it("finds the longest historic streak across month boundaries", () => {
    const r = calculateStreaks(["2026-01-30", "2026-01-31", "2026-02-01", "2026-02-02", "2026-03-10"], today);
    expect(r.longestStreak).toBe(4);
    expect(r.currentStreak).toBe(1);
  });

  it("ignores duplicates and ordering", () => {
    const r = calculateStreaks(["2026-03-10", "2026-03-09", "2026-03-10"], today);
    expect(r).toEqual({ currentStreak: 2, longestStreak: 2 });
  });
});
