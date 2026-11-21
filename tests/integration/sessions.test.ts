import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/actions/sessions";
import { getTasks } from "@/actions/tasks";
import { POST as beacon } from "@/app/api/sessions/partial/route";
import { actAs, makeTask, makeUser, resetDb } from "./helpers";

let alice: { id: string };
let bob: { id: string };

beforeEach(async () => {
  await resetDb();
  alice = await makeUser("alice@example.com");
  bob = await makeUser("bob@example.com");
  actAs(alice.id);
});
afterAll(() => prisma.$disconnect());

const focus = (o: object = {}) => ({ type: "FOCUS" as const, duration: 1500, completed: true, ...o });

describe("createSession", () => {
  it("rejects unauthenticated callers", async () => {
    actAs(null);
    await expect(createSession(focus())).rejects.toThrow("Unauthorized");
  });

  it("validates input", async () => {
    await expect(createSession(focus({ duration: -5 }))).rejects.toThrow();
    await expect(createSession(focus({ duration: 99999 }))).rejects.toThrow();
    await expect(createSession({ ...focus(), type: "NAP" } as never)).rejects.toThrow();
  });

  it("derives a task's done-count from completed focus sessions only", async () => {
    const task = await makeTask(alice.id);
    await createSession(focus({ taskId: task.id }));
    await createSession(focus({ taskId: task.id, duration: 600, completed: false }));
    const [t] = await getTasks();
    expect(t.completedPomodoros).toBe(1);
  });

  it("is idempotent per clientId (retry / reset+pagehide never double-count)", async () => {
    const task = await makeTask(alice.id);
    const clientId = "run-abcdef123456";
    const a = await createSession(focus({ taskId: task.id, clientId }));
    const b = await createSession(focus({ taskId: task.id, clientId }));
    expect(b.id).toBe(a.id);
    expect(await prisma.pomodoroSession.count()).toBe(1);
    expect((await getTasks())[0].completedPomodoros).toBe(1);
  });

  it("is idempotent under concurrent duplicates", async () => {
    const clientId = "run-concurrent-1";
    const results = await Promise.all(
      Array.from({ length: 6 }, () => createSession(focus({ clientId }))),
    );
    expect(new Set(results.map((r) => r.id)).size).toBe(1);
    expect(await prisma.pomodoroSession.count()).toBe(1);
  });

  it("does not let one user replay or probe another user's clientId", async () => {
    await createSession(focus({ clientId: "run-owned-by-alice" }));
    actAs(bob.id);
    await expect(createSession(focus({ clientId: "run-owned-by-alice" }))).rejects.toThrow("Invalid session");
  });

  it("refuses another user's task and soft-deleted tasks", async () => {
    const bobsTask = await makeTask(bob.id);
    await expect(createSession(focus({ taskId: bobsTask.id }))).rejects.toThrow("Task not found");
    const gone = await makeTask(alice.id, "gone", { deletedAt: new Date() });
    await expect(createSession(focus({ taskId: gone.id }))).rejects.toThrow("Task not found");
  });

  it("rejects a completed session longer than the configured timer", async () => {
    await expect(createSession(focus({ duration: 7200 }))).rejects.toThrow(/longer than/);
    // within the 5s slack is fine
    await expect(createSession(focus({ duration: 1504 }))).resolves.toBeTruthy();
  });

  it("rejects 'completed' sessions that are implausibly short", async () => {
    await expect(createSession(focus({ duration: 5 }))).rejects.toThrow(/too short/);
  });

  it("caps total logged time at 24h per rolling day (leaderboard integrity)", async () => {
    await prisma.pomodoroSession.create({
      data: { userId: alice.id, type: "FOCUS", duration: 86_000, completed: true },
    });
    await expect(createSession(focus())).rejects.toThrow(/Daily timer limit/);
  });

  it("rate limits writes per user, independently", async () => {
    for (let i = 0; i < 20; i++) await createSession(focus({ duration: 100 }));
    await expect(createSession(focus({ duration: 100 }))).rejects.toThrow(/Too many requests/);
    actAs(bob.id);
    await expect(createSession(focus({ duration: 100 }))).resolves.toBeTruthy();
  });
});

describe("POST /api/sessions/partial (pagehide beacon)", () => {
  const post = (body: unknown) =>
    beacon(new Request("http://localhost/api/sessions/partial", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
    }));
  const partial = (o: object = {}) => ({ type: "FOCUS", duration: 300, completed: false, ...o });

  it("401s when signed out", async () => {
    actAs(null);
    expect((await post(partial())).status).toBe(401);
  });

  it("400s on malformed JSON, bad shape, or completed=true", async () => {
    expect((await post("{nope")).status).toBe(400);
    expect((await post({ type: "FOCUS" })).status).toBe(400);
    expect((await post({ ...partial(), completed: true })).status).toBe(400);
    expect((await post(partial({ duration: -1 }))).status).toBe(400);
  });

  it("records a partial session", async () => {
    const res = await post(partial());
    expect(res.status).toBe(200);
    const row = await prisma.pomodoroSession.findFirstOrThrow();
    expect(row).toMatchObject({ userId: alice.id, completed: false, duration: 300 });
  });

  it("404s for another user's task", async () => {
    const t = await makeTask(bob.id);
    expect((await post(partial({ taskId: t.id }))).status).toBe(404);
    expect(await prisma.pomodoroSession.count()).toBe(0);
  });

  it("does not double-record when reset() and pagehide both fire for one run", async () => {
    const clientId = "run-reset-and-hide";
    await createSession({ type: "FOCUS", duration: 300, completed: false, clientId });
    expect((await post(partial({ clientId }))).status).toBe(200);
    expect(await prisma.pomodoroSession.count()).toBe(1);
  });

  it("429s when flooded", async () => {
    let last = 200;
    for (let i = 0; i < 25; i++) last = (await post(partial({ duration: 100 }))).status;
    expect(last).toBe(429);
  });
});
