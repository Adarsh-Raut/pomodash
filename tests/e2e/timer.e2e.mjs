// Browser regression tests for the timer's save paths.
//   BASE_URL=http://localhost:3100 node tests/e2e/timer.e2e.mjs
// Needs the local docker Postgres + a dev server with DEV_LOGIN=1 (see .env.local).
import { chromium } from "playwright";
import pg from "pg";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const DB = process.env.DATABASE_URL ?? "postgresql://pomodash:pomodash@localhost:5441/pomodash";
if (!["localhost", "127.0.0.1"].includes(new URL(DB).hostname)) {
  throw new Error("Refusing to run e2e against a non-local database");
}
// A dedicated user, so these tests never disturb the demo data on `alice`.
const EMAIL = "noah@example.com";

const db = new pg.Client({ connectionString: DB });
await db.connect();
const { rows: [{ id: userId }] } = await db.query('SELECT id FROM "User" WHERE email=$1', [EMAIL]);

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `  ${detail}`}`);
  if (!ok) failures++;
};

async function newSessions(since) {
  const { rows } = await db.query(
    'SELECT type, duration, completed FROM "PomodoroSession" WHERE "userId"=$1 AND "startedAt" > $2 ORDER BY "startedAt"',
    [userId, since],
  );
  return rows;
}
async function settle(since, minRows, ms = 4000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if ((await newSessions(since)).length >= minRows) break;
    await new Promise((r) => setTimeout(r, 150));
  }
  await new Promise((r) => setTimeout(r, 800)); // let any duplicate arrive
  return newSessions(since);
}

// 120s focus, no sound, no auto-start; a clean slate of recent sessions for the daily cap.
await db.query(
  'UPDATE "Settings" SET "focusDuration"=120, "soundEnabled"=false, "autoStartBreaks"=false, "autoStartFocus"=false WHERE "userId"=$1',
  [userId],
);
await db.query('DELETE FROM "PomodoroSession" WHERE "userId"=$1 AND "startedAt" > now() - interval \'2 days\'', [userId]);

// The timer can't start without an active task, so the user needs one.
await db.query('DELETE FROM "Task" WHERE "userId"=$1 AND title=$2', [userId, "E2E focus task"]);
await db.query('INSERT INTO "Task" (id, "userId", title, "updatedAt") VALUES ($1,$2,$3,now())', [`e2e${Date.now()}`, userId, "E2E focus task"]);

const browser = await chromium.launch();

// Sign in once, reuse the cookies.
const loginCtx = await browser.newContext();
const loginPage = await loginCtx.newPage();
await loginPage.goto(BASE);
await loginPage.selectOption("#dev-login-user", EMAIL);
await loginPage.getByRole("button", { name: "Dev sign in" }).click();
await loginPage.waitForURL("**/dashboard");
const storageState = await loginCtx.storageState();
await loginCtx.close();

async function openDashboard(tz = "UTC") {
  const ctx = await browser.newContext({ storageState, timezoneId: tz });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.clock.install({ time: Date.now() });
  await page.goto(`${BASE}/dashboard`);
  await page.getByText("E2E focus task").click();
  await page.getByRole("button", { name: "Start timer" }).waitFor();
  return { ctx, page, errors };
}

// 1. A full focus run is recorded exactly once, as completed.
{
  const since = new Date();
  const { ctx, page, errors } = await openDashboard();
  await page.getByRole("button", { name: "Start timer" }).click();
  await page.clock.runFor(125_000);
  const rows = await settle(since, 1);
  check("full run saves exactly one completed focus session",
    rows.length === 1 && rows[0].completed && rows[0].type === "FOCUS" && rows[0].duration === 120, JSON.stringify(rows));
  check("no console errors during a full run", errors.length === 0, errors.join(" | "));
  await ctx.close();
}

// 2. Reset after 90s saves one partial; a following pagehide must not duplicate it.
{
  const since = new Date();
  const { ctx, page } = await openDashboard();
  await page.getByRole("button", { name: "Start timer" }).click();
  await page.clock.runFor(90_000);
  await page.getByRole("button", { name: "Reset timer" }).click();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  const rows = await settle(since, 1);
  check("reset + pagehide records one partial session",
    rows.length === 1 && !rows[0].completed && rows[0].duration >= 89 && rows[0].duration <= 91, JSON.stringify(rows));
  await ctx.close();
}

// 3. Pausing then closing the tab keeps the elapsed time (previously lost).
{
  const since = new Date();
  const { ctx, page } = await openDashboard();
  await page.getByRole("button", { name: "Start timer" }).click();
  await page.clock.runFor(75_000);
  await page.getByRole("button", { name: "Pause timer" }).click();
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
  const rows = await settle(since, 1);
  check("paused run is saved as a partial on tab close",
    rows.length === 1 && !rows[0].completed && rows[0].duration >= 74 && rows[0].duration <= 76, JSON.stringify(rows));
  await ctx.close();
}

// 4. Runs under the minimum are noise: nothing is saved.
{
  const since = new Date();
  const { ctx, page } = await openDashboard();
  await page.getByRole("button", { name: "Start timer" }).click();
  await page.clock.runFor(20_000);
  await page.getByRole("button", { name: "Reset timer" }).click();
  const rows = await settle(since, 1, 1500);
  check("a 20s run is not recorded", rows.length === 0, JSON.stringify(rows));
  await ctx.close();
}

// 5. Skipping mid-run keeps the focus time already spent.
{
  const since = new Date();
  const { ctx, page } = await openDashboard();
  await page.getByRole("button", { name: "Start timer" }).click();
  await page.clock.runFor(80_000);
  await page.getByRole("button", { name: "Skip to next session" }).click();
  const rows = await settle(since, 1);
  check("skip saves the partial focus time",
    rows.length === 1 && !rows[0].completed && rows[0].duration >= 79 && rows[0].duration <= 81, JSON.stringify(rows));
  await ctx.close();
}

// 6. The dashboard "today" follows the browser's time zone cookie.
{
  const ctx = await browser.newContext({ storageState, timezoneId: "Asia/Kolkata" });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/dashboard`);
  await page.waitForLoadState("networkidle");
  const cookies = await ctx.cookies();
  const tz = decodeURIComponent(cookies.find((c) => c.name === "tz")?.value ?? "");
  check("tz cookie is set from the browser", ["Asia/Kolkata", "Asia/Calcutta"].includes(tz), `got "${tz}"`);
  await ctx.close();
}

// 7. Space starts and pauses the timer after picking a task with the mouse.
{
  const { ctx, page } = await openDashboard();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "Pause timer" }).waitFor({ timeout: 3000 }).catch(() => {});
  const running = await page.getByRole("button", { name: "Pause timer" }).isVisible();
  await page.keyboard.press("Space");
  await page.getByText("paused", { exact: true }).waitFor({ timeout: 3000 }).catch(() => {});
  const paused = await page.getByText("paused", { exact: true }).isVisible();
  check("Space starts then pauses the timer", running && paused, `running=${running} paused=${paused}`);
  await page.getByRole("button", { name: "Reset timer" }).click(); // leaves no partial: <60s
  await ctx.close();
}

await browser.close();
await db.end();
console.log(failures === 0 ? "\nAll timer e2e checks passed" : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
