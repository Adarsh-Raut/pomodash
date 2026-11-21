import { prisma } from "@/lib/prisma";
import { resetRateLimits } from "@/lib/rate-limit";

type G = typeof globalThis & { __testUserId?: string | null; __testTz?: string };

export function actAs(userId: string | null, tz?: string) {
  (globalThis as G).__testUserId = userId;
  (globalThis as G).__testTz = tz;
}

export async function resetDb() {
  resetRateLimits();
  actAs(null);
  await prisma.$executeRawUnsafe('TRUNCATE "User" CASCADE');
}

export async function makeUser(email: string, settings = true) {
  return prisma.user.create({
    data: { email, name: email.split("@")[0], ...(settings ? { settings: { create: {} } } : {}) },
  });
}

export async function makeTask(userId: string, title = "Task", extra: object = {}) {
  return prisma.task.create({ data: { userId, title, ...extra } });
}
