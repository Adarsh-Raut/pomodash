import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { auth } from "@/lib/auth";
import { RateLimitError } from "@/lib/rate-limit";
import { recordSession, SessionRejectedError } from "@/lib/sessions";
import { ZodError } from "zod";

// Receives the sendBeacon fired on pagehide for a run that was cut short.
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  let body: unknown;
  try {
    body = JSON.parse(await request.text());
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  // This endpoint only ever records partial runs.
  if (typeof body !== "object" || body === null || (body as { completed?: unknown }).completed !== false) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  try {
    await recordSession(userId, body);
  } catch (e) {
    if (e instanceof ZodError) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    if (e instanceof RateLimitError) {
      return NextResponse.json({ error: e.message }, { status: 429 });
    }
    if (e instanceof SessionRejectedError) {
      const status = e.message === "Task not found" ? 404 : 422;
      return NextResponse.json({ error: e.message }, { status });
    }
    throw e;
  }

  revalidatePath("/dashboard");
  revalidatePath("/stats");
  revalidateTag(`sessions-${userId}`, "max");

  return NextResponse.json({ ok: true });
}
