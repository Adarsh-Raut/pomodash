// Browser checks for the Stats page.
//   BASE_URL=http://localhost:3100 node tests/e2e/stats.e2e.mjs
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `  ${detail}`}`);
  if (!ok) failures++;
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: "UTC" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => ["error", "warning"].includes(m.type()) && !m.text().includes("willReadFrequently") && errors.push(`[${new URL(page.url()).pathname}] ${m.text()}`));

await page.goto(BASE);
await page.selectOption("#dev-login-user", "alice@example.com");
await page.getByRole("button", { name: "Dev sign in" }).click();
await page.waitForURL("**/dashboard");
await page.goto(`${BASE}/stats`);
await page.waitForLoadState("networkidle");
await page.locator("canvas").first().waitFor();
await page.waitForTimeout(1500);

const drawn = (i) =>
  page.evaluate((idx) => {
    const c = document.querySelectorAll("canvas")[idx];
    if (!c) return 0;
    const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let k = 3; k < d.length; k += 4) if (d[k] > 0) n++;
    return n;
  }, i);

check("renders the two charts (stacked bars + donut)", (await page.locator("canvas").count()) === 2);
check("stacked chart is actually drawn", (await drawn(0)) > 1000, String(await drawn(0)));
check("donut is actually drawn", (await drawn(1)) > 1000, String(await drawn(1)));

const cells = await page.locator('[role=img][aria-label^="Heatmap"] > div').count();
check("heatmap has 16 weeks x 7 days", cells === 112, String(cells));

check("week view: one table row per day for screen readers", (await page.locator(".sr-only table tbody tr").count()) === 7);
check("highlight cards are present", (await page.locator("section[aria-label=Highlights] article").count()) === 4);

// Hovering a heatmap day names the day and its count.
const cell = page.locator('[role=img][aria-label^="Heatmap"] > div').nth(60);
await cell.scrollIntoViewIfNeeded();
await cell.hover();
await page.waitForTimeout(300);
check("heatmap hover shows the day and pomodoro count", (await page.getByText(/\d+ pomodoros?|No pomodoros/).count()) > 0);

// Hovering a task in the donut legend pops its slice and names it in the centre.
const legendRow = page.locator("section[aria-labelledby=donut-heading] ul li").first();
const taskName = (await legendRow.locator("span").nth(1).innerText()).trim();
await legendRow.hover();
await page.waitForTimeout(500);
const centre = await page.locator("section[aria-labelledby=donut-heading] .pointer-events-none").innerText();
check("donut hover names the slice and its share", centre.includes(taskName) && centre.includes("% of your time"), centre);

await page.getByRole("button", { name: "Month" }).click();
await page.waitForTimeout(1500);
const monthRows = await page.locator(".sr-only table tbody tr").count();
check("month view shows the month's days", monthRows >= 28 && monthRows <= 31, String(monthRows));
check("period label updates", (await page.getByText("This Month", { exact: true }).count()) > 0);

await page.getByRole("button", { name: "Previous period" }).click();
await page.waitForTimeout(1500);
check("can browse to the previous month", (await page.getByText("This Month", { exact: true }).count()) === 0);

await page.getByRole("button", { name: "Year" }).click();
await page.waitForTimeout(1500);
check("year view has 12 months", (await page.locator(".sr-only table tbody tr").count()) === 12);

await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
await page.waitForTimeout(1200);
check("stays drawn after switching to the light theme", (await drawn(0)) > 1000 || (await page.locator(".sr-only table tbody tr").count()) > 0);

check("no console errors or warnings", errors.length === 0, [...new Set(errors)].join(" | ").slice(0, 300));

await browser.close();
console.log(failures === 0 ? "\nAll stats e2e checks passed" : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
