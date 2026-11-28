"use server";

import { refresh, revalidatePath, updateTag } from "next/cache";
import { auth } from "@/lib/auth";
import { resetGuestWorkspace } from "@/lib/guest";
import { getUserTimeZone } from "@/lib/tz-server";

export async function resetDemo() {
  const session = await auth();
  if (!session?.guest) return false;

  const { id } = session.user;
  const tz = await getUserTimeZone();
  if (!await resetGuestWorkspace(id, tz)) return false;

  updateTag(`sessions-${id}`);
  revalidatePath("/dashboard", "page");
  revalidatePath("/stats", "page");
  revalidatePath("/settings", "page");
  revalidatePath("/leaderboard", "page");
  refresh();
  return true;
}
