import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { createTask, deleteTask, getTasks, updateTask } from "@/actions/tasks";
import { getUserSettings, updateSettings } from "@/actions/settings";
import { actAs, makeTask, makeUser, resetDb } from "./helpers";

let alice: { id: string };
let bob: { id: string };

beforeEach(async () => {
  await resetDb();
  alice = await makeUser("alice@example.com");
  bob = await makeUser("bob@example.com", false);
  actAs(alice.id);
});
afterAll(() => prisma.$disconnect());

describe("tasks", () => {
  it("requires auth", async () => {
    actAs(null);
    await expect(createTask({ title: "x" })).rejects.toThrow("Unauthorized");
    await expect(getTasks()).rejects.toThrow("Unauthorized");
  });

  it("validates input", async () => {
    await expect(createTask({ title: "" })).rejects.toThrow();
    await expect(createTask({ title: "   " })).rejects.toThrow();
    await expect(createTask({ title: "ok", estimatedPomodoros: 0 })).rejects.toThrow();
    await expect(createTask({ title: "x".repeat(201) })).rejects.toThrow();
  });

  it("survives many concurrent creates with unique ordering (no serialization failures)", async () => {
    const created = await Promise.all(
      Array.from({ length: 15 }, (_, i) => createTask({ title: `t${i}` })),
    );
    expect(created).toHaveLength(15);
    const orders = (await prisma.task.findMany({ where: { userId: alice.id } })).map((t) => t.order);
    expect(new Set(orders).size).toBe(15);
  });

  it("rate limits creates", async () => {
    for (let i = 0; i < 30; i++) await createTask({ title: `t${i}` });
    await expect(createTask({ title: "one too many" })).rejects.toThrow(/Too many requests/);
  });

  it("caps live tasks per user", async () => {
    await prisma.task.createMany({
      data: Array.from({ length: 200 }, (_, i) => ({ userId: alice.id, title: `t${i}`, order: i })),
    });
    await expect(createTask({ title: "201st" })).rejects.toThrow(/up to 200 tasks/);
  });

  it("getTasks is bounded and only returns the caller's live, open tasks", async () => {
    await makeTask(alice.id, "mine");
    await makeTask(alice.id, "done", { completed: true });
    await makeTask(alice.id, "deleted", { deletedAt: new Date() });
    await makeTask(bob.id, "bobs");
    const tasks = await getTasks();
    expect(tasks.map((t) => t.title)).toEqual(["mine"]);
  });

  it("update/delete: friendly 'Task not found' for missing, foreign and already-deleted tasks", async () => {
    const mine = await makeTask(alice.id);
    const theirs = await makeTask(bob.id);

    await expect(updateTask("does-not-exist", { completed: true })).rejects.toThrow("Task not found");
    await expect(updateTask(theirs.id, { title: "hijack" })).rejects.toThrow("Task not found");
    await expect(deleteTask(theirs.id)).rejects.toThrow("Task not found");
    expect((await prisma.task.findUniqueOrThrow({ where: { id: theirs.id } })).title).toBe("Task");

    const updated = await updateTask(mine.id, { title: "renamed" });
    expect(updated.title).toBe("renamed");
    expect(updated.completedPomodoros).toBe(0);

    await deleteTask(mine.id);
    await expect(deleteTask(mine.id)).rejects.toThrow("Task not found");
    await expect(updateTask(mine.id, { title: "zombie" })).rejects.toThrow("Task not found");
  });
});

describe("settings", () => {
  it("creates defaults on first read, even when many first reads race", async () => {
    actAs(bob.id); // bob has no settings row
    const results = await Promise.all(Array.from({ length: 5 }, () => getUserSettings()));
    expect(new Set(results.map((r) => r.id)).size).toBe(1);
    expect(await prisma.settings.count({ where: { userId: bob.id } })).toBe(1);
  });

  it("updates and validates", async () => {
    const s = await updateSettings({ focusDuration: 1800, soundVolume: 40 });
    expect(s).toMatchObject({ focusDuration: 1800, soundVolume: 40 });
    await expect(updateSettings({ focusDuration: 5 })).rejects.toThrow();
    await expect(updateSettings({ soundVolume: 101 })).rejects.toThrow();
    await expect(updateSettings({ dailyGoal: 0 })).rejects.toThrow();
  });

  it("works for a user whose settings row is missing", async () => {
    actAs(bob.id);
    await expect(updateSettings({ dailyGoal: 5 })).resolves.toMatchObject({ dailyGoal: 5 });
  });

  it("only changes the caller's settings", async () => {
    await updateSettings({ dailyGoal: 3 });
    actAs(bob.id);
    expect((await getUserSettings()).dailyGoal).toBe(8);
  });

  it("rate limits writes", async () => {
    for (let i = 0; i < 20; i++) await updateSettings({ dailyGoal: (i % 5) + 1 });
    await expect(updateSettings({ dailyGoal: 2 })).rejects.toThrow(/Too many requests/);
  });
});
