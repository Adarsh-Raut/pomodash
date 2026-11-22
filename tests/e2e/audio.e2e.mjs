// The completion bell. Needs the local docker Postgres and a dev server with DEV_LOGIN=1.
//   BASE_URL=http://localhost:3200 node tests/e2e/audio.e2e.mjs
import { chromium } from "playwright";
import pg from "pg";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const DB = process.env.DATABASE_URL ?? "postgresql://pomodash:pomodash@localhost:5441/pomodash";
if (!["localhost", "127.0.0.1"].includes(new URL(DB).hostname)) throw new Error("Refusing to run against a non-local database");
const EMAIL = "noah@example.com"; // dedicated e2e user

let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `  ${detail}`}`);
  if (!ok) failures++;
};

const db = new pg.Client({ connectionString: DB });
await db.connect();
const { rows: [{ id: userId }] } = await db.query('SELECT id FROM "User" WHERE email=$1', [EMAIL]);
await db.query('UPDATE "Settings" SET "focusDuration"=60, "soundEnabled"=true, "soundVolume"=80, "autoStartBreaks"=false, "autoStartFocus"=false WHERE "userId"=$1', [userId]);
await db.query('DELETE FROM "PomodoroSession" WHERE "userId"=$1 AND "startedAt" > now() - interval \'2 days\'', [userId]);
await db.query('DELETE FROM "Task" WHERE "userId"=$1 AND title=$2', [userId, "Audio e2e task"]);
await db.query('INSERT INTO "Task" (id, "userId", title, "updatedAt") VALUES ($1,$2,$3,now())', [`aud${Date.now()}`, userId, "Audio e2e task"]);

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const loginCtx = await browser.newContext();
const lp = await loginCtx.newPage();
await lp.goto(BASE);
await lp.selectOption("#dev-login-user", EMAIL);
await lp.getByRole("button", { name: "Dev sign in" }).click();
await lp.waitForURL("**/dashboard");
const storageState = await loginCtx.storageState();
await loginCtx.close();

/** Open the dashboard with audio instrumented. Events are logged with a real timestamp. */
async function open({ breakDecode = false, holdSaveMs = 0 } = {}) {
  const ctx = await browser.newContext({ storageState, viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  const events = [];
  const requests = [];
  const stamp = (e) => events.push({ e, t: Date.now() });
  page.on("console", (m) => m.text().startsWith("[audio]") && stamp(m.text().slice(8)));
  page.on("request", (r) => requests.push(r.url()));
  await page.addInitScript((broken) => {
    const L = (s) => console.log("[audio] " + s);
    const AC = window.AudioContext;
    if (broken) AC.prototype.decodeAudioData = () => Promise.reject(new Error("simulated decode failure"));
    const cbs = AC.prototype.createBufferSource;
    AC.prototype.createBufferSource = function () {
      const s = cbs.call(this);
      const st = s.start.bind(s);
      s.start = (...a) => { L("bell start dur=" + (s.buffer ? s.buffer.duration.toFixed(2) : "none")); return st(...a); };
      s.addEventListener("ended", () => L("bell ended"));
      return s;
    };
    const co = AC.prototype.createOscillator;
    AC.prototype.createOscillator = function () {
      const o = co.call(this);
      const st = o.start.bind(o);
      o.start = (...a) => { if (o.frequency.value > 100) L("chime " + o.frequency.value); return st(...a); };
      return o;
    };
  }, breakDecode);
  if (holdSaveMs) {
    // Slow the save down: server actions are POSTs carrying a next-action header.
    await page.route("**/*", async (route) => {
      const req = route.request();
      if (req.method() === "POST" && req.headers()["next-action"]) {
        stamp("save held");
        await new Promise((r) => setTimeout(r, holdSaveMs));
        stamp("save released");
      }
      await route.continue();
    });
  }
  await page.clock.install({ time: Date.now() });
  await page.goto(`${BASE}/dashboard`);
  await page.getByText("Audio e2e task").click();
  return { ctx, page, events, requests };
}

async function runOnce(page) {
  await page.getByRole("button", { name: "Start timer" }).click();
  await page.waitForTimeout(1800); // let the bell decode (real time)
  await page.clock.runFor(62_000); // the one-minute countdown
}
const names = (events) => events.map((x) => x.e);

// 1. The bell rings, and no audio file is ever requested (nothing for a download manager to catch).
{
  const { ctx, page, events, requests } = await open();
  await runOnce(page);
  await page.waitForTimeout(5000);
  const start = events.find((x) => x.e.startsWith("bell start"));
  check("bell rings when the one-minute timer ends", !!start && Number(start.e.split("dur=")[1]) > 3, names(events).join(" | "));
  check("bell plays to the end", names(events).includes("bell ended"), names(events).join(" | "));
  const audioReqs = requests.filter((u) => /\.(mp3|wav|ogg|m4a)(\?|$)/i.test(u) || u.includes("/sounds/"));
  check("no audio file is requested (a download manager has nothing to intercept)", audioReqs.length === 0, audioReqs.join(", "));
  await ctx.close();
}

// 2. The bell rings immediately, even while the save is still in flight.
{
  const { ctx, page, events } = await open({ holdSaveMs: 3000 });
  await runOnce(page);
  await page.waitForTimeout(1500);
  const bell = events.find((x) => x.e.startsWith("bell start"));
  const held = events.find((x) => x.e === "save held");
  const released = events.find((x) => x.e === "save released");
  check("the save was slowed down for this test", !!held, names(events).join(" | "));
  check("bell rings before the slow save finishes", !!bell && (!released || bell.t < released.t), names(events).join(" | "));
  await page.waitForTimeout(3500);
  await ctx.close();
}

// 3. If the bell can't be decoded, a built-in chime plays instead of silence.
{
  const { ctx, page, events } = await open({ breakDecode: true });
  await runOnce(page);
  await page.waitForTimeout(1000);
  const n = names(events);
  check("fallback chime plays when the bell can't be decoded", n.includes("chime 880") && n.includes("chime 1318.5"), n.join(" | "));
  check("no silent failure: bell source is not used", !n.some((e) => e.startsWith("bell start")), n.join(" | "));
  await ctx.close();
}

// The sessions were still recorded.
await new Promise((r) => setTimeout(r, 1500));
const { rows } = await db.query('SELECT count(*)::int AS n FROM "PomodoroSession" WHERE "userId"=$1 AND completed AND "startedAt" > now() - interval \'1 hour\'', [userId]);
check("completed sessions were saved", rows[0].n >= 2, `saved=${rows[0].n}`);

await browser.close();
await db.end();
console.log(failures === 0 ? "\nAll audio checks passed" : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
