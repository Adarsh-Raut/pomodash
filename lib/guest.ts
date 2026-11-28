import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import type { Prisma } from "@prisma/client";
import { env } from "./env";
import { HEATMAP_WEEKS } from "./heatmap";
import { prisma } from "./prisma";
import { addDays, safeTimeZone, startOfDay, toYmd, weekdayMon0 } from "./tz";

const HOUR = 60 * 60 * 1000;
const FOCUS_DURATION = 25 * 60;
const TASKS = [
  { title: "Write the brief", estimatedPomodoros: 12 },
  { title: "Review pull requests", estimatedPomodoros: 8 },
  { title: "Plan next week", estimatedPomodoros: 4 },
  { title: "Outline a new idea", estimatedPomodoros: 2 },
  { title: "Organize research notes", estimatedPomodoros: 60, completed: true },
  { title: "Draft the design", estimatedPomodoros: 60, completed: true },
  { title: "Prepare the handoff", estimatedPomodoros: 60, completed: true },
];

async function seedWorkspace(tx: Prisma.TransactionClient, userId: string, tz: string, now: Date) {
  await tx.settings.create({ data: { userId } });
  const tasks = await tx.task.createManyAndReturn({
    data: TASKS.map((task, order) => ({ ...task, userId, order })),
    select: { id: true, order: true },
  });
  const taskIds = new Map(tasks.map(({ id, order }) => [order, id]));
  const today = toYmd(now, tz);
  const sessions: Prisma.PomodoroSessionCreateManyInput[] = [];

  for (let daysAgo = 1; daysAgo < HEATMAP_WEEKS * 7; daysAgo++) {
    const day = addDays(today, -daysAgo);
    const weekday = weekdayMon0(day);
    if (daysAgo > 6 && (daysAgo % 7 === 0 || (weekday >= 5 && daysAgo % 3 !== 0))) {
      continue;
    }

    const midnight = startOfDay(day, tz).getTime();
    const count = 1 + ((daysAgo + weekday * 3) % 4);
    for (let i = 0; i < count; i++) {
      const startedAt = midnight + (9 + i) * HOUR;
      const completed = i === 0 || (daysAgo + i) % 9 !== 0;
      const duration = completed ? FOCUS_DURATION : 8 * 60;
      const taskOrder = (weekday + i) % 3 + (daysAgo <= 6 ? 0 : 4);
      sessions.push({
        userId,
        taskId: taskIds.get(taskOrder),
        type: "FOCUS",
        duration,
        completed,
        startedAt: new Date(startedAt),
        completedAt: completed ? new Date(startedAt + duration * 1000) : null,
      });
    }
  }
  await tx.pomodoroSession.createMany({ data: sessions });
}

function signupKey(request: Request) {
  if (process.env.NODE_ENV !== "production") return null;
  const forwarded = process.env.VERCEL === "1"
    ? request.headers.get("x-vercel-forwarded-for")?.trim()
    : undefined;
  const address = forwarded && isIP(forwarded) ? forwarded : "unknown";
  return createHmac("sha256", env.NEXTAUTH_SECRET).update(address).digest("hex");
}

export async function createGuest(timeZone: unknown, request: Request) {
  const tz = safeTimeZone(typeof timeZone === "string" ? timeZone : null);
  const guestSignupKey = signupKey(request);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('pomodash:guest-signup'))`;
    const now = new Date();
    const recent = { isGuest: true, createdAt: { gt: new Date(now.getTime() - HOUR) } };
    if (await tx.user.count({ where: recent }) >= 120) return null;
    if (guestSignupKey && await tx.user.count({ where: { ...recent, guestSignupKey } }) >= 5) {
      return null;
    }

    const expired = await tx.user.findMany({
      where: { isGuest: true, guestExpiresAt: { lte: now } },
      select: { id: true },
      orderBy: { guestExpiresAt: "asc" },
      take: 100,
    });
    if (expired.length) {
      await tx.user.deleteMany({ where: { id: { in: expired.map(({ id }) => id) } } });
    }

    const guest = await tx.user.create({
      data: {
        name: "Guest",
        isGuest: true,
        guestExpiresAt: new Date(now.getTime() + 24 * HOUR),
        guestSignupKey,
      },
    });
    await seedWorkspace(tx, guest.id, tz, now);
    return guest;
  });
}

export async function resetGuestWorkspace(userId: string, tz: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
    const now = new Date();
    const { count } = await tx.user.updateMany({
      where: { id: userId, isGuest: true, guestExpiresAt: { gt: now } },
      data: { updatedAt: now },
    });
    if (!count) return false;

    await tx.pomodoroSession.deleteMany({ where: { userId } });
    await tx.task.deleteMany({ where: { userId } });
    await tx.settings.deleteMany({ where: { userId } });
    await seedWorkspace(tx, userId, tz, now);
    return true;
  });
}
