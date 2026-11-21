// Responsive + accessibility sweep: every screen at 375/768/1280.
//   BASE_URL=http://localhost:3100 node tests/e2e/responsive.e2e.mjs
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const SIZES = [375, 768, 1280];
const THEME = process.env.THEME ?? "dark"; // THEME=light to sweep the light theme
const PUBLIC = ["/"];
const PRIVATE = ["/dashboard", "/stats", "/leaderboard", "/settings"];

const browser = await chromium.launch();
let problems = 0;
const report = (msg) => { problems++; console.log(`  ✗ ${msg}`); };

async function sweep(ctx, path, width) {
  const page = await ctx.newPage();
  await page.setViewportSize({ width, height: 900 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${BASE}${path}`);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);

  console.log(`${path} @ ${width}`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 0) report(`horizontal overflow by ${overflow}px`);
  for (const e of errors) report(`console error: ${e.slice(0, 160)}`);

  const small = await page.evaluate(() =>
    [...document.querySelectorAll("button, a, [role=button], input, select")]
      .filter((el) => {
        // A checkbox/switch is operated through its label row, so measure that.
        const target = el.matches("input[type=checkbox]") ? el.closest("label") ?? el : el;
        const r = target.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44);
      })
      .map((el) => (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 30)),
  );
  if (width <= 768 && small.length) report(`${small.length} tap targets < 44px: ${[...new Set(small)].slice(0, 6).join(", ")}`);

  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  for (const v of axe.violations) {
    report(`axe ${v.id} (${v.impact}) x${v.nodes.length}: ${v.help}`);
  }
  await page.close();
}

const anon = await browser.newContext();
await anon.addInitScript((t) => localStorage.setItem("theme", t), THEME);
for (const path of PUBLIC) for (const w of SIZES) await sweep(anon, path, w);

const login = await browser.newContext();
await login.addInitScript((t) => localStorage.setItem("theme", t), THEME);
const lp = await login.newPage();
await lp.goto(BASE);
await lp.selectOption("#dev-login-user", "alice@example.com");
await lp.getByRole("button", { name: "Dev sign in" }).click();
await lp.waitForURL("**/dashboard");
await lp.close();
for (const path of PRIVATE) for (const w of SIZES) await sweep(login, path, w);

await browser.close();
console.log(problems === 0 ? "\nResponsive/a11y sweep clean" : `\n${problems} problem(s) found`);
process.exit(problems === 0 ? 0 : 1);
