import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { getConsistency, getStatsSnapshot } from "@/actions/sessions";
import { actAs, makeUser, resetDb } from "./helpers";

// "Now" is Wed 4 Mar 2026, 10:00 UTC (15:30 in Kolkata).
const NOW = new Date("2026-03-04T10:00:00Z");
let user: { id: string };

async function session(at: string, extra: object = {}) {
  return prisma.pomodoroSession.create({
    data: {
      userId: user.id, type: "FOCUS", duration: 1500, completed: true,
      startedAt: new Date(at), completedAt: new Date(at), ...extra,
    },
  });
}

beforeEach(async () => {
  await resetDb();
  user = await makeUser("alice@example.com");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});
afterEach(() => vi.useRealTimers());
afterAll(() => prisma.$disconnect());

describe("getConsistency", () => {
  it("requires auth", async () => {
    actAs(null);
    await expect(getConsistency()).rejects.toThrow("Unauthorized");
  });

  it("returns a 16-week grid and the user's goal", async () => {
    actAs(user.id, "UTC");
    await prisma.settings.update({ where: { userId: user.id }, data: { dailyGoal: 4 } });
    const c = await getConsistency();
    expect(c.cells).toHaveLength(112);
    expect(c.dailyGoal).toBe(4);
    expect(c.last7).toHaveLength(7);
    expect(c.last7[6].key).toBe("2026-03-04");
  });

  it("counts a late-evening session on the user's own day", async () => {
    // 19:00 UTC on 3 Mar is 00:30 on 4 Mar in Kolkata
    await session("2026-03-03T19:00:00Z");

    actAs(user.id, "Asia/Kolkata");
    const ist = await getConsistency();
    expect(ist.cells.find((x) => x.key === "2026-03-04")?.count).toBe(1);
    expect(ist.todayDone).toBe(1);

    actAs(user.id, "UTC");
    const utc = await getConsistency();
    expect(utc.cells.find((x) => x.key === "2026-03-03")?.count).toBe(1);
    expect(utc.todayDone).toBe(0);
  });

  it("only counts completed focus sessions", async () => {
    await session("2026-03-04T08:00:00Z");
    await session("2026-03-04T08:30:00Z", { completed: false });
    await session("2026-03-04T09:00:00Z", { type: "SHORT_BREAK" });
    actAs(user.id, "UTC");
    const c = await getConsistency();
    expect(c.todayDone).toBe(1);
    expect(c.activeDays).toBe(1);
  });

  it("ignores sessions older than 16 weeks but still reports the all-time longest streak", async () => {
    await session("2025-10-01T12:00:00Z"); // before the grid
    await session("2025-10-02T12:00:00Z");
    await session("2025-10-03T12:00:00Z");
    await session("2026-03-04T08:00:00Z");
    actAs(user.id, "UTC");
    const c = await getConsistency();
    expect(c.activeDays).toBe(1);
    expect(c.longestStreak).toBe(3);
    expect(c.currentStreak).toBe(1);
  });

  it("never mixes in another user's sessions", async () => {
    const other = await makeUser("bob@example.com");
    await prisma.pomodoroSession.create({
      data: { userId: other.id, type: "FOCUS", duration: 1500, completed: true, startedAt: new Date("2026-03-04T08:00:00Z") },
    });
    actAs(user.id, "UTC");
    expect((await getConsistency()).activeDays).toBe(0);
  });
});

describe("getStatsSnapshot: previous period and trend", () => {
  it("compares with the period before", async () => {
    await session("2026-03-02T09:00:00Z"); // this week (Mon)
    await session("2026-03-03T09:00:00Z"); // this week (Tue)
    await session("2026-02-24T09:00:00Z"); // last week
    actAs(user.id, "UTC");
    const s = await getStatsSnapshot("week", 0);
    expect(s.cards.completedSessions).toBe(2);
    expect(s.previous.completedSessions).toBe(1);
    expect(s.previous.totalFocusTime).toBe(1500);
  });

  it("previous is zero when there is no earlier data", async () => {
    await session("2026-03-03T09:00:00Z");
    actAs(user.id, "UTC");
    const s = await getStatsSnapshot("week", 0);
    expect(s.previous).toEqual({ totalFocusTime: 0, completedSessions: 0 });
  });

  it("builds one trend value per bucket, in the user's zone", async () => {
    await session("2026-03-03T19:00:00Z"); // Wed 4 Mar 00:30 in Kolkata
    actAs(user.id, "Asia/Kolkata");
    const ist = await getStatsSnapshot("week", 0);
    expect(ist.trend.minutes).toHaveLength(7);
    expect(ist.trend.sessions[2]).toBe(1); // Wednesday
    expect(ist.trend.minutes[2]).toBe(25);

    actAs(user.id, "UTC");
    const utc = await getStatsSnapshot("week", 0);
    expect(utc.trend.sessions[1]).toBe(1); // Tuesday
    expect(utc.trend.sessions[2]).toBe(0);
  });

  it("excludes partial sessions from the trend", async () => {
    await session("2026-03-03T09:00:00Z", { completed: false, duration: 300 });
    actAs(user.id, "UTC");
    const s = await getStatsSnapshot("week", 0);
    expect(s.trend.sessions.reduce((a, b) => a + b, 0)).toBe(0);
    expect(s.cards.partialFocusTime).toBe(300);
  });

  it("year view buckets by month", async () => {
    await session("2026-01-15T09:00:00Z");
    await session("2026-03-02T09:00:00Z");
    actAs(user.id, "UTC");
    const s = await getStatsSnapshot("year", 0);
    expect(s.trend.sessions).toHaveLength(12);
    expect(s.trend.sessions[0]).toBe(1);
    expect(s.trend.sessions[2]).toBe(1);
  });
});
