// actions/sessions.ts
"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import type { CreateSessionInput } from "@/types";
import { recordSession } from "@/lib/sessions";
import { buildHeatmap, HEATMAP_WEEKS, type Heatmap } from "@/lib/heatmap";
import { getUserTimeZone } from "@/lib/tz-server";
import {
  addDays,
  bucketKeyFor,
  calculateStreaks,
  dayKey,
  getPeriodRange,
  getTodayRange,
  startOfDay,
  toYmd,
  weekdayMon0,
  type StatsPeriod,
} from "@/lib/tz";
import { getTaskStats } from "./tasks";

const LEADERBOARD_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

async function requireUserId() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  return session.user.id;
}

export async function createSession(input: CreateSessionInput) {
  // Always authenticate in Server Actions — never trust the caller
  const userId = await requireUserId();
  const pomodoroSession = await recordSession(userId, input);

  // Invalidate the stats pages so they re-fetch fresh data
  revalidatePath("/dashboard");
  revalidatePath("/stats");
  revalidateTag(`sessions-${userId}`, "max");
  revalidateTag("leaderboard", "max");

  return pomodoroSession;
}

export async function getRecentSessions(limit = 10) {
  const userId = await requireUserId();

  return prisma.pomodoroSession.findMany({
    where: { userId },
    orderBy: { startedAt: "desc" },
    take: Math.min(Math.max(limit, 1), 50),
    select: {
      id: true,
      userId: true,
      type: true,
      duration: true,
      completed: true,
      startedAt: true,
      completedAt: true,
      notes: true,
      task: { select: { id: true, title: true } },
    },
  });
}

/** Today's focus sessions in the user's time zone. */
export async function getTodaySessions() {
  const userId = await requireUserId();
  const tz = await getUserTimeZone();
  const { start, end } = getTodayRange(tz);

  return unstable_cache(
    async () =>
      prisma.pomodoroSession.findMany({
        where: { userId, startedAt: { gte: start, lte: end }, type: "FOCUS" },
        orderBy: { startedAt: "asc" },
        select: { completed: true, duration: true, startedAt: true },
      }),
    [`sessions-${userId}-day-${tz}-${start.getTime()}`],
    { revalidate: 60, tags: [`sessions-${userId}`] },
  )();
}

export async function getLeaderboard() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  const userId = session.user.id;

  // The ranking is the same for everyone, so it is cached once; only the
  // "this is me" flag is per-viewer.
  const rows = await unstable_cache(
    async () => {
      const sevenDaysAgo = new Date(Date.now() - LEADERBOARD_WINDOW_MS);

      const results = await prisma.pomodoroSession.groupBy({
        by: ["userId"],
        where: {
          type: "FOCUS",
          completed: true,
          startedAt: { gte: sevenDaysAgo },
          user: { isGuest: false },
        },
        _sum: { duration: true },
        _count: { id: true },
        orderBy: { _sum: { duration: "desc" } },
        take: 20,
      });

      const users = await prisma.user.findMany({
        where: { id: { in: results.map((r) => r.userId) } },
        select: { id: true, name: true, image: true },
      });
      const userMap = new Map(users.map((u) => [u.id, u]));

      return results.map((r, index) => ({
        rank: index + 1,
        userId: r.userId,
        name: userMap.get(r.userId)?.name ?? "Anonymous",
        image: userMap.get(r.userId)?.image ?? null,
        totalFocusTime: r._sum.duration ?? 0,
        sessionsCompleted: r._count.id,
      }));
    },
    ["leaderboard-accounts"],
    { revalidate: 300, tags: ["leaderboard"] },
  )();

  const demo = session.guest ? await prisma.pomodoroSession.aggregate({
    where: {
      type: "FOCUS",
      completed: true,
      userId,
      startedAt: { gte: new Date(Date.now() - LEADERBOARD_WINDOW_MS) },
    },
    _sum: { duration: true },
    _count: { id: true },
  }) : null;

  return {
    entries: rows.map((r) => ({ ...r, isCurrentUser: r.userId === userId })),
    demoScore: demo ? {
      totalFocusTime: demo._sum.duration ?? 0,
      sessionsCompleted: demo._count.id,
    } : null,
  };
}

export type ChartBucket = { key: string; date: string };
export type ChartTask = { id: string; title: string };
export type ChartDataPoint = { date: string; [key: string]: string | number };
export type ChartData = {
  buckets: ChartBucket[];
  tasks: ChartTask[];
  data: ChartDataPoint[];
};

function getChartTaskKey(taskId: string, completed: boolean) {
  return completed ? taskId : `${taskId}__partial`;
}

function getChartTaskTitle(title: string, completed: boolean) {
  return completed ? title : `${title} (partial)`;
}

export async function getChartData(
  period: StatsPeriod,
  offset: number,
): Promise<ChartData> {
  const userId = await requireUserId();
  const tz = await getUserTimeZone();
  const range = getPeriodRange(period, offset, tz);

  const sessions = await prisma.pomodoroSession.findMany({
    where: {
      userId,
      type: "FOCUS",
      startedAt: { gte: range.start, lte: range.end },
      taskId: { not: null },
    },
    select: {
      taskId: true,
      duration: true,
      completed: true,
      startedAt: true,
      task: { select: { id: true, title: true } },
    },
    orderBy: { startedAt: "asc" },
  });

  const taskMap = new Map<
    string,
    { id: string; title: string; latestStartedAt: number }
  >();
  for (const s of sessions) {
    if (!s.task || !s.taskId) continue;

    const chartTaskId = getChartTaskKey(s.taskId, s.completed);
    const startedAt = s.startedAt.getTime();
    const existing = taskMap.get(chartTaskId);

    taskMap.set(chartTaskId, {
      id: chartTaskId,
      title: getChartTaskTitle(s.task.title, s.completed),
      latestStartedAt: existing
        ? Math.max(existing.latestStartedAt, startedAt)
        : startedAt,
    });
  }
  const tasks = Array.from(taskMap.values())
    .sort((a, b) => a.latestStartedAt - b.latestStartedAt)
    .map(({ id, title }) => ({ id, title }));

  const bucketIndex = new Map(range.buckets.map((b, i) => [b.key, i]));

  const data: ChartDataPoint[] = range.buckets.map(({ label }) => {
    const row: ChartDataPoint = { date: label };
    for (const task of tasks) row[task.id] = 0;
    return row;
  });

  for (const s of sessions) {
    if (!s.taskId) continue;
    const index = bucketIndex.get(bucketKeyFor(s.startedAt, range.bucketUnit, tz));
    if (index === undefined) continue;
    const key = getChartTaskKey(s.taskId, s.completed);
    data[index][key] = ((data[index][key] as number) || 0) + s.duration / 60;
  }

  for (const row of data) {
    for (const task of tasks) {
      row[task.id] = Math.round((row[task.id] as number) || 0);
    }
  }

  return {
    buckets: range.buckets.map((b) => ({ key: b.key, date: b.label })),
    tasks,
    data,
  };
}

/** Distinct days (in the user's zone) with a completed focus session. */
async function getCompletedDayKeys(userId: string, tz: string) {
  const rows = await prisma.$queryRaw<{ day: string }[]>`
    SELECT DISTINCT to_char(("startedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${tz}, 'YYYY-MM-DD') AS day
    FROM "PomodoroSession"
    WHERE "userId" = ${userId} AND "type" = 'FOCUS' AND "completed" = true
  `;
  return rows.map((r) => r.day);
}

export async function getStatsSnapshot(period: StatsPeriod, offset: number) {
  const userId = await requireUserId();
  const tz = await getUserTimeZone();
  const range = getPeriodRange(period, offset, tz);
  const prevRange = getPeriodRange(period, offset + 1, tz);

  const [rangeSessions, previous, dayKeys, taskStats, chartData] = await Promise.all([
    prisma.pomodoroSession.findMany({
      where: {
        userId,
        type: "FOCUS",
        startedAt: { gte: range.start, lte: range.end },
      },
      orderBy: { startedAt: "asc" },
      select: { completed: true, duration: true, startedAt: true },
    }),
    // The period before this one, for "vs last week/month/year".
    prisma.pomodoroSession.aggregate({
      where: {
        userId,
        type: "FOCUS",
        completed: true,
        startedAt: { gte: prevRange.start, lte: prevRange.end },
      },
      _sum: { duration: true },
      _count: { _all: true },
    }),
    getCompletedDayKeys(userId, tz),
    getTaskStats(period, offset),
    getChartData(period, offset),
  ]);

  const completedSessions = rangeSessions.filter((item) => item.completed);
  const totalFocusTime = completedSessions.reduce((sum, i) => sum + i.duration, 0);
  const partialFocusTime = rangeSessions
    .filter((item) => !item.completed)
    .reduce((sum, i) => sum + i.duration, 0);
  const { currentStreak, longestStreak } = calculateStreaks(
    dayKeys,
    toYmd(new Date(), tz),
  );

  // Completed focus per bucket (day, or month for a year view): sparkline + mini bars.
  const bucketIndex = new Map(range.buckets.map((b, i) => [b.key, i]));
  const trend = {
    minutes: range.buckets.map(() => 0),
    sessions: range.buckets.map(() => 0),
  };
  for (const item of completedSessions) {
    const i = bucketIndex.get(bucketKeyFor(item.startedAt, range.bucketUnit, tz));
    if (i === undefined) continue;
    trend.minutes[i] += item.duration / 60;
    trend.sessions[i] += 1;
  }

  return {
    period,
    offset,
    label: range.label,
    cards: {
      label: range.label,
      totalFocusTime,
      partialFocusTime,
      completedSessions: completedSessions.length,
      currentStreak,
      longestStreak,
      tasksTracked: taskStats.length,
      tasksCompleted: taskStats.filter((task) => task.completed).length,
    },
    previous: {
      totalFocusTime: previous._sum.duration ?? 0,
      completedSessions: previous._count._all,
    },
    trend,
    taskStats,
    chartData,
  };
}

export type Consistency = Heatmap & {
  dailyGoal: number;
  todayDone: number;
  currentStreak: number;
  longestStreak: number;
  /** Last 7 days, oldest first. */
  last7: { key: string; label: string; active: boolean }[];
};

/** The last 16 weeks of completed pomodoros per day, in the user's time zone. */
export async function getConsistency(): Promise<Consistency> {
  const userId = await requireUserId();
  const tz = await getUserTimeZone();
  const today = toYmd(new Date(), tz);
  const start = startOfDay(addDays(today, -weekdayMon0(today) - (HEATMAP_WEEKS - 1) * 7), tz);

  const [settings, rows, dayKeys] = await Promise.all([
    prisma.settings.findUnique({ where: { userId }, select: { dailyGoal: true } }),
    prisma.$queryRaw<{ day: string; count: bigint }[]>`
      SELECT to_char(("startedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${tz}, 'YYYY-MM-DD') AS day,
             COUNT(*) AS count
      FROM "PomodoroSession"
      WHERE "userId" = ${userId} AND "type" = 'FOCUS' AND "completed" = true
        AND "startedAt" >= ${start}
      GROUP BY 1
    `,
    getCompletedDayKeys(userId, tz),
  ]);

  const goal = settings?.dailyGoal ?? 8;
  const counts = new Map(rows.map((r) => [r.day, Number(r.count)]));
  const heatmap = buildHeatmap(counts, today, goal);
  const { currentStreak, longestStreak } = calculateStreaks(dayKeys, today);
  const todayKey = dayKey(new Date(), tz);

  const WD = ["M", "T", "W", "T", "F", "S", "S"];
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i - 6);
    const key = `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}`;
    return { key, label: WD[weekdayMon0(d)], active: (counts.get(key) ?? 0) > 0 };
  });

  return {
    ...heatmap,
    dailyGoal: goal,
    todayDone: counts.get(todayKey) ?? 0,
    currentStreak,
    longestStreak,
    last7,
  };
}

export type DashboardSummary = {
  dailyGoal: number;
  todayDone: number;
  todayFocusSeconds: number;
  streak: number;
  week: { key: string; label: string; count: number; isToday: boolean }[];
};

/** Everything the sidebar goal and the dashboard's right panel show. */
export async function getDashboardSummary(): Promise<DashboardSummary> {
  const userId = await requireUserId();
  const tz = await getUserTimeZone();
  const week = getPeriodRange("week", 0, tz);
  const todayKey = dayKey(new Date(), tz);

  const [settings, weekSessions, dayKeys] = await Promise.all([
    prisma.settings.findUnique({ where: { userId }, select: { dailyGoal: true } }),
    prisma.pomodoroSession.findMany({
      where: {
        userId,
        type: "FOCUS",
        completed: true,
        startedAt: { gte: week.start, lte: week.end },
      },
      select: { startedAt: true, duration: true },
    }),
    getCompletedDayKeys(userId, tz),
  ]);

  const counts = new Map<string, number>();
  let todayFocusSeconds = 0;
  for (const s of weekSessions) {
    const key = dayKey(s.startedAt, tz);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (key === todayKey) todayFocusSeconds += s.duration;
  }

  return {
    dailyGoal: settings?.dailyGoal ?? 8,
    todayDone: counts.get(todayKey) ?? 0,
    todayFocusSeconds,
    streak: calculateStreaks(dayKeys, toYmd(new Date(), tz)).currentStreak,
    week: week.buckets.map((b) => ({
      key: b.key,
      label: b.label.slice(-4, -1), // "Mar 2 (Mon)" -> "Mon"
      count: counts.get(b.key) ?? 0,
      isToday: b.key === todayKey,
    })),
  };
}
