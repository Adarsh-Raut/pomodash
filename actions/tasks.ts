// actions/tasks.ts
"use server";

import { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { limitUser } from "@/lib/rate-limit";
import { getUserTimeZone } from "@/lib/tz-server";
import { getPeriodRange, type StatsPeriod } from "@/lib/tz";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { TaskData } from "@/types";

const MAX_LIVE_TASKS = 200;

const createTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(1000).optional(),
  estimatedPomodoros: z.number().int().min(1).max(20).default(1),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  estimatedPomodoros: z.number().int().min(1).max(20).optional(),
  completed: z.boolean().optional(),
  order: z.number().int().optional(),
});

async function requireUserId() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  return session.user.id;
}

// "Pomodoros done" is derived from completed focus sessions, never stored, so
// it cannot drift from the session history.
const withDoneCount = {
  _count: {
    select: {
      sessions: { where: { type: "FOCUS" as const, completed: true } },
    },
  },
} satisfies Prisma.TaskInclude;

type TaskRow = Prisma.TaskGetPayload<{ include: typeof withDoneCount }>;

function toTaskData({ _count, ...task }: TaskRow): TaskData {
  return { ...task, completedPomodoros: _count.sessions };
}

export async function getTasks(): Promise<TaskData[]> {
  const userId = await requireUserId();

  const rows = await prisma.task.findMany({
    where: { userId, completed: false, deletedAt: null },
    orderBy: [{ createdAt: "desc" }, { order: "desc" }],
    take: MAX_LIVE_TASKS,
    include: withDoneCount,
  });
  return rows.map(toTaskData);
}

export async function getCompletedTasks() {
  const userId = await requireUserId();

  const rows = await prisma.task.findMany({
    where: { userId, completed: true, deletedAt: null },
    orderBy: { updatedAt: "desc" },
    take: 10,
    include: withDoneCount,
  });
  return rows.map(toTaskData);
}

export async function createTask(input: unknown): Promise<TaskData> {
  const userId = await requireUserId();
  limitUser(userId, "taskCreate");

  const validated = createTaskSchema.parse(input);

  const task = await prisma.$transaction(async (tx) => {
    // Serialise this user's creates so `order` is unique without needing a
    // Serializable transaction (which fails under concurrent adds).
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;

    const live = await tx.task.count({ where: { userId, deletedAt: null } });
    if (live >= MAX_LIVE_TASKS) {
      throw new Error(`You can keep up to ${MAX_LIVE_TASKS} tasks. Delete some to add more.`);
    }

    const last = await tx.task.aggregate({
      where: { userId },
      _max: { order: true },
    });

    return tx.task.create({
      data: {
        userId,
        title: validated.title,
        description: validated.description,
        estimatedPomodoros: validated.estimatedPomodoros,
        order: (last._max.order ?? 0) + 1,
      },
      include: withDoneCount,
    });
  });

  revalidatePath("/dashboard");
  return toTaskData(task);
}

export async function updateTask(id: string, input: unknown): Promise<TaskData> {
  const userId = await requireUserId();
  limitUser(userId, "taskMutate");

  const validated = updateTaskSchema.parse(input);

  const { count } = await prisma.task.updateMany({
    where: { id, userId, deletedAt: null },
    data: validated,
  });
  if (count === 0) throw new Error("Task not found");

  const task = await prisma.task.findFirstOrThrow({
    where: { id, userId },
    include: withDoneCount,
  });

  revalidatePath("/dashboard");
  return toTaskData(task);
}

export async function deleteTask(id: string) {
  const userId = await requireUserId();
  limitUser(userId, "taskMutate");

  const { count } = await prisma.task.updateMany({
    where: { id, userId, deletedAt: null },
    data: { deletedAt: new Date() },
  });
  if (count === 0) throw new Error("Task not found");

  revalidatePath("/dashboard");
  revalidatePath("/stats");
}

export async function getTaskStats(period: StatsPeriod = "week", offset = 0) {
  const userId = await requireUserId();
  const tz = await getUserTimeZone();
  const { start, end } = getPeriodRange(period, offset, tz);

  const sessionStats = await prisma.pomodoroSession.groupBy({
    by: ["taskId", "completed"],
    where: {
      userId,
      taskId: { not: null },
      type: "FOCUS",
      startedAt: { gte: start, lte: end },
    },
    _sum: { duration: true },
    _count: { id: true },
  });

  const taskIds = sessionStats
    .map((stat) => stat.taskId)
    .filter((taskId): taskId is string => taskId !== null);

  if (taskIds.length === 0) return [];

  const tasks = await prisma.task.findMany({
    where: { userId, id: { in: taskIds } },
    orderBy: { createdAt: "desc" },
    include: withDoneCount,
  });

  const byTask = new Map<
    string,
    { totalFocusTime: number; sessionCount: number; hasCompleted: boolean; hasPartial: boolean }
  >();

  for (const stat of sessionStats) {
    if (!stat.taskId) continue;
    const current = byTask.get(stat.taskId) ?? {
      totalFocusTime: 0,
      sessionCount: 0,
      hasCompleted: false,
      hasPartial: false,
    };
    current.totalFocusTime += stat._sum.duration ?? 0;
    current.sessionCount += stat._count.id;
    current.hasCompleted ||= stat.completed;
    current.hasPartial ||= !stat.completed;
    byTask.set(stat.taskId, current);
  }

  return tasks.map((task) => {
    const stats = byTask.get(task.id);
    return {
      id: task.id,
      title: task.title,
      completed: task.completed,
      isArchived: task.deletedAt !== null,
      estimatedPomodoros: task.estimatedPomodoros,
      completedPomodoros: task._count.sessions,
      totalFocusTime: stats?.totalFocusTime ?? 0,
      sessionCount: stats?.sessionCount ?? 0,
      isPartialOnly: !(stats?.hasCompleted ?? false) && (stats?.hasPartial ?? false),
    };
  });
}
