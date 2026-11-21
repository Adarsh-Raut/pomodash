import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { getChartData, getStatsSnapshot, getTodaySessions } from "@/actions/sessions";
import { actAs, makeTask, makeUser, resetDb } from "./helpers";

// "Now" is Wed 4 Mar 2026, 10:00 UTC (15:30 in Kolkata, 02:00 in Los Angeles).
const NOW = new Date("2026-03-04T10:00:00Z");

let user: { id: string };

async function focus(at: string, extra: object = {}) {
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

describe("stats follow the user's time zone", () => {
  it("a late-evening session counts for the user's day (streak + today)", async () => {
    // 19:00 UTC on 3 Mar == 00:30 on 4 Mar in Kolkata
    await focus("2026-03-03T19:00:00Z");

    actAs(user.id, "Asia/Kolkata");
    expect(await getTodaySessions()).toHaveLength(1); // it's "today" for them

    actAs(user.id, "UTC");
    expect(await getTodaySessions()).toHaveLength(0); // yesterday in UTC
  });

  it("streaks are computed per zone", async () => {
    // UTC days: Mar 2, Mar 3 (consecutive). Kolkata days: Mar 3 (from Mar 2 19:00Z), Mar 4.
    await focus("2026-03-02T19:00:00Z");
    await focus("2026-03-03T19:00:00Z");

    actAs(user.id, "UTC");
    const utc = (await getStatsSnapshot("week", 0)).cards;
    expect(utc.currentStreak).toBe(2); // Mar 3 is yesterday, streak still alive
    expect(utc.longestStreak).toBe(2);

    actAs(user.id, "Asia/Kolkata");
    const ist = (await getStatsSnapshot("week", 0)).cards;
    expect(ist.currentStreak).toBe(2); // Mar 3 + Mar 4(today)
  });

  it("a streak with yesterday but not today is still alive; a gap breaks it", async () => {
    await focus("2026-03-03T12:00:00Z");
    await focus("2026-03-02T12:00:00Z");
    actAs(user.id, "UTC");
    expect((await getStatsSnapshot("week", 0)).cards.currentStreak).toBe(2);

    await resetDb();
    user = await makeUser("alice@example.com");
    await focus("2026-03-01T12:00:00Z"); // two days ago
    actAs(user.id, "UTC");
    expect((await getStatsSnapshot("week", 0)).cards.currentStreak).toBe(0);
  });

  it("chart buckets put the session on the user's local day", async () => {
    const task = await makeTask(user.id, "Deep work");
    await focus("2026-03-03T19:00:00Z", { taskId: task.id });

    actAs(user.id, "Asia/Kolkata");
    const ist = await getChartData("week", 0);
    const row = ist.data.find((r) => r.date.startsWith("Mar 4"));
    expect(row?.[task.id]).toBe(25);

    actAs(user.id, "UTC");
    const utc = await getChartData("week", 0);
    expect(utc.data.find((r) => r.date.startsWith("Mar 3"))?.[task.id]).toBe(25);
    expect(utc.data.find((r) => r.date.startsWith("Mar 4"))?.[task.id]).toBe(0);
  });

  it("week range excludes sessions from the previous local week", async () => {
    // Sun 1 Mar 20:00 UTC is Mon 2 Mar 01:30 in Kolkata -> THIS week there, LAST week in UTC.
    await focus("2026-03-01T20:00:00Z");
    actAs(user.id, "Asia/Kolkata");
    expect((await getStatsSnapshot("week", 0)).cards.completedSessions).toBe(1);
    actAs(user.id, "UTC");
    expect((await getStatsSnapshot("week", 0)).cards.completedSessions).toBe(0);
    expect((await getStatsSnapshot("week", 1)).cards.completedSessions).toBe(1);
  });

  it("year view buckets by month in the user's zone", async () => {
    const task = await makeTask(user.id, "T");
    // 31 Jan 20:00 UTC is 1 Feb in Kolkata
    await focus("2026-01-31T20:00:00Z", { taskId: task.id });
    actAs(user.id, "Asia/Kolkata");
    const chart = await getChartData("year", 0);
    expect(chart.data[1][task.id]).toBe(25); // Feb
    expect(chart.data[0][task.id]).toBe(0); // Jan
  });

  it("falls back to UTC when the cookie is missing or junk", async () => {
    await focus("2026-03-04T08:00:00Z");
    actAs(user.id, undefined);
    expect(await getTodaySessions()).toHaveLength(1);
    actAs(user.id, "Not/AZone");
    expect(await getTodaySessions()).toHaveLength(1);
  });
});
