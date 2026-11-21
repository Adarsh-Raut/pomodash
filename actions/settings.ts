// actions/settings.ts
"use server";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { limitUser } from "@/lib/rate-limit";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const updateSettingsSchema = z.object({
  focusDuration: z.number().int().min(60).max(7200).optional(),
  shortBreakDuration: z.number().int().min(60).max(3600).optional(),
  longBreakDuration: z.number().int().min(60).max(7200).optional(),
  longBreakInterval: z.number().int().min(1).max(10).optional(),
  autoStartBreaks: z.boolean().optional(),
  autoStartFocus: z.boolean().optional(),
  soundEnabled: z.boolean().optional(),
  soundVolume: z.number().int().min(0).max(100).optional(),
  dailyGoal: z.number().int().min(1).max(20).optional(),
});

export async function getUserSettings() {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  const userId = session.user.id;

  // ON CONFLICT DO NOTHING, then read: concurrent first-time requests can't
  // collide on the unique userId (Prisma's upsert is not atomic).
  await ensureSettings(userId);
  return prisma.settings.findUniqueOrThrow({ where: { userId } });
}

async function ensureSettings(userId: string) {
  await prisma.settings.createMany({ data: [{ userId }], skipDuplicates: true });
}

export async function updateSettings(input: unknown) {
  const session = await auth();
  if (!session?.user?.id) throw new Error("Unauthorized");
  const userId = session.user.id;
  limitUser(userId, "settingsWrite");

  const validated = updateSettingsSchema.parse(input);

  await ensureSettings(userId);
  const settings = await prisma.settings.update({
    where: { userId },
    data: validated,
  });

  revalidatePath("/settings");
  revalidatePath("/dashboard");

  return settings;
}
