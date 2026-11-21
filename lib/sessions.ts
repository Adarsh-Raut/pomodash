import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "./prisma";
import { limitUser } from "./rate-limit";
import { MIN_PARTIAL_SESSION_SECONDS } from "./timer-constants";

/** Slack for timer rounding between client and server. */
const DURATION_SLACK_SECONDS = 5;
const DAY_SECONDS = 24 * 60 * 60;

export const sessionInputSchema = z.object({
  type: z.enum(["FOCUS", "SHORT_BREAK", "LONG_BREAK"]),
  duration: z.number().int().positive().max(7200),
  completed: z.boolean(),
  notes: z.string().max(500).optional(),
  taskId: z.string().min(1).max(64).optional(),
  clientId: z.string().min(8).max(64).optional(),
});

export type SessionInput = z.infer<typeof sessionInputSchema>;

export class SessionRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SessionRejectedError";
  }
}

function configuredSeconds(
  type: SessionInput["type"],
  s: {
    focusDuration: number;
    shortBreakDuration: number;
    longBreakDuration: number;
  },
) {
  return type === "FOCUS"
    ? s.focusDuration
    : type === "SHORT_BREAK"
      ? s.shortBreakDuration
      : s.longBreakDuration;
}

/**
 * Records one timer run. The single write path for the server action and the
 * pagehide beacon route, so both enforce the same rules:
 *  - idempotent per `clientId` (a replay returns the stored row)
 *  - rate limited per user
 *  - a *completed* run can't claim more than the configured duration
 *  - a user can't log more than 24h of timer in any 24h (leaderboard integrity)
 *  - a task must belong to the user and be live
 * `Task.completedPomodoros` is not stored; it is derived from these rows.
 */
export async function recordSession(userId: string, rawInput: unknown) {
  const input = sessionInputSchema.parse(rawInput);

  if (input.clientId) {
    const existing = await prisma.pomodoroSession.findUnique({
      where: { clientId: input.clientId },
    });
    if (existing) {
      if (existing.userId !== userId) {
        throw new SessionRejectedError("Invalid session");
      }
      return existing;
    }
  }

  limitUser(userId, "sessionWrite");

  const settings = await prisma.settings.findUnique({ where: { userId } });
  if (settings && input.completed) {
    const max = configuredSeconds(input.type, settings) + DURATION_SLACK_SECONDS;
    if (input.duration > max) {
      throw new SessionRejectedError("Session longer than the configured timer");
    }
  }
  if (input.completed && input.duration < MIN_PARTIAL_SESSION_SECONDS) {
    throw new SessionRejectedError("Session too short to count as completed");
  }

  const since = new Date(Date.now() - DAY_SECONDS * 1000);
  const recent = await prisma.pomodoroSession.aggregate({
    where: { userId, startedAt: { gte: since } },
    _sum: { duration: true },
  });
  if ((recent._sum.duration ?? 0) + input.duration > DAY_SECONDS) {
    throw new SessionRejectedError("Daily timer limit reached");
  }

  let taskId: string | undefined;
  if (input.taskId && input.type === "FOCUS") {
    const task = await prisma.task.findFirst({
      where: { id: input.taskId, userId, deletedAt: null },
      select: { id: true },
    });
    if (!task) throw new SessionRejectedError("Task not found");
    taskId = task.id;
  }

  try {
    return await prisma.pomodoroSession.create({
      data: {
        userId,
        type: input.type,
        duration: input.duration,
        completed: input.completed,
        completedAt: input.completed ? new Date() : null,
        notes: input.notes,
        taskId,
        clientId: input.clientId,
      },
    });
  } catch (e) {
    // Two requests with the same clientId raced past the check above.
    if (
      input.clientId &&
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === "P2002"
    ) {
      const existing = await prisma.pomodoroSession.findUnique({
        where: { clientId: input.clientId },
      });
      if (existing && existing.userId === userId) return existing;
    }
    throw e;
  }
}
