// Requires the local Postgres database and a server running with GUEST_DEMO=1.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import pg from "pg";

const baseURL = process.env.BASE_URL ?? "http://localhost:3000";
const connectionString = process.env.TEST_DEMO_DATABASE_URL ??
  "postgresql://pomodash:pomodash@localhost:5441/pomodash";
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(connectionString).hostname));

const db = new pg.Client({ connectionString });
const browser = await chromium.launch();
const createdIds = [];

async function startGuest(entry, viewport) {
  const context = await browser.newContext({ baseURL, timezoneId: "Asia/Kolkata", viewport });
  const page = await context.newPage();
  await page.goto("/");
  const ctas = page.getByRole("button", { name: "Try the demo", exact: true });
  assert.equal(await ctas.count(), 3);
  await ctas.nth(entry).click();
  await page.waitForURL("**/dashboard");
  await page.getByRole("region", { name: "Guest demo" }).waitFor();
  await page.getByRole("button", { name: /^Write the brief/ }).waitFor();
  const session = await (await page.request.get("/api/auth/session")).json();
  assert.ok(session.guest?.expiresAt);
  createdIds.push(session.user.id);
  return { page, session };
}

await db.connect();
try {
  const first = await startGuest(1, { width: 1280, height: 900 });
  const second = await startGuest(0, { width: 375, height: 850 });
  assert.notEqual(first.session.user.id, second.session.user.id);
  const firstId = first.session.user.id;
  const secondId = second.session.user.id;
  const { rows: [seed] } = await db.query(`
    SELECT count(*)::int AS sessions, min("startedAt") AS earliest,
      bool_and(("startedAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')::date <
        (now() AT TIME ZONE 'Asia/Kolkata')::date) AS all_before_today
    FROM "PomodoroSession" WHERE "userId" = $1
  `, [firstId]);
  assert.ok(seed.sessions >= 150);
  assert.ok(new Date().getTime() - seed.earliest.getTime() >= 100 * 86_400_000);
  assert.ok(seed.all_before_today);
  assert.ok(Math.abs(Date.now() + 86_400_000 - first.session.guest.expiresAt) < 60_000);

  const title = "Private guest test task";
  await first.page.getByRole("button", { name: "Add task" }).click();
  await first.page.getByLabel("Task name").fill(title);
  await first.page.getByRole("button", { name: "Add task" }).click();
  await first.page.getByRole("button", { name: new RegExp(title) }).first().waitFor();
  const { rows: [task] } = await db.query('SELECT id FROM "Task" WHERE "userId" = $1 AND title = $2', [firstId, title]);
  assert.ok(task);

  await second.page.reload();
  assert.equal(await second.page.getByText(title, { exact: true }).count(), 0);
  const crossGuestWrite = await second.page.request.post("/api/sessions/partial", {
    data: { type: "FOCUS", duration: 60, completed: false, taskId: task.id },
  });
  assert.equal(crossGuestWrite.status(), 404);

  await first.page.goto("/stats");
  await first.page.getByRole("heading", { name: "Focus time by task" }).waitFor();

  await db.query(`
    INSERT INTO "PomodoroSession" (id, "userId", type, completed, duration)
    VALUES ($1, $2, 'FOCUS', true, 1500)
  `, [`guest-test-${firstId}`, firstId]);
  await first.page.goto("/leaderboard");
  await second.page.goto("/leaderboard");
  const firstScore = first.page.getByRole("region", { name: "Your demo score" });
  const secondScore = second.page.getByRole("region", { name: "Your demo score" });
  const count = (region) => region.locator("dd").first().textContent().then(Number);
  assert.equal(await count(firstScore), await count(secondScore) + 1);
  assert.equal(await first.page.getByRole("table").getByText("Guest", { exact: true }).count(), 0);

  const violations = await new AxeBuilder({ page: second.page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  assert.deepEqual(violations.violations.map(({ id }) => id), []);
  assert.ok(await second.page.evaluate(() =>
    document.documentElement.scrollWidth <= document.documentElement.clientWidth));

  first.page.once("dialog", (dialog) => dialog.accept());
  await first.page.getByRole("button", { name: "Reset demo" }).click();
  await first.page.getByText("Demo reset.", { exact: true }).waitFor();
  const expectedScore = await count(secondScore);
  await firstScore.locator("dd").first().filter({ hasText: new RegExp(`^${expectedScore}$`) }).waitFor();
  const resetSession = await (await first.page.request.get("/api/auth/session")).json();
  assert.equal(resetSession.guest.expiresAt, first.session.guest.expiresAt);
  await first.page.goto("/dashboard");
  assert.equal(await first.page.getByText(title, { exact: true }).count(), 0);
  await first.page.getByRole("button", { name: /^Write the brief/ }).click();
  await first.page.getByRole("button", { name: "Start timer" }).click();
  await first.page.getByRole("button", { name: "Pause timer" }).waitFor();
  first.page.once("dialog", (dialog) => dialog.accept());
  await first.page.getByRole("button", { name: "Reset demo" }).click();
  await first.page.getByText("Demo reset.", { exact: true }).waitFor();
  await first.page.getByRole("button", { name: "Select a task first" }).waitFor();

  await db.query('UPDATE "User" SET "guestExpiresAt" = now() - interval \'1 second\' WHERE id = $1', [secondId]);
  const expired = await second.page.request.post("/api/sessions/partial", {
    data: { type: "FOCUS", duration: 60, completed: false },
  });
  assert.equal(expired.status(), 401);
  await second.page.goto("/dashboard");
  await second.page.waitForURL(new URL("/", baseURL).href);

  await startGuest(2, { width: 768, height: 900 });
  assert.equal((await db.query('SELECT id FROM "User" WHERE id = $1', [secondId])).rowCount, 0);
  console.log("Guest entry points, seeded history, isolation, private scores, reset, expiry, cleanup and mobile accessibility passed.");
} finally {
  await browser.close();
  await db.query('DELETE FROM "User" WHERE "isGuest" AND id = ANY($1)', [createdIds]);
  await db.end();
}
