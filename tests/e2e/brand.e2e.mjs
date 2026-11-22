// Branding checks: the hourglass mark everywhere it should be.
//   BASE_URL=http://localhost:3200 node tests/e2e/brand.e2e.mjs
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const PATH_START = "M15.24 2H8.76004";
let failures = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `  ${detail}`}`);
  if (!ok) failures++;
};

const get = async (path) => {
  const r = await fetch(`${BASE}${path}`);
  return { status: r.status, type: r.headers.get("content-type") ?? "", buf: Buffer.from(await r.arrayBuffer()) };
};

const svg = await get("/icon.svg");
check("favicon SVG is the hourglass", svg.status === 200 && svg.type.includes("svg") && svg.buf.toString().includes(PATH_START));
check("favicon SVG uses the neutral dark tile", svg.buf.toString().includes("#1C1C1E"));
const ico = await get("/favicon.ico");
check("favicon.ico is a real multi-size icon", ico.status === 200 && ico.buf.readUInt16LE(2) === 1 && ico.buf.readUInt16LE(4) >= 3, `count=${ico.buf.readUInt16LE(4)}`);
const apple = await get("/apple-icon");
check("Apple touch icon is a PNG", apple.status === 200 && apple.type.includes("png") && apple.buf.length > 500);
const og = await get("/opengraph-image");
check("share image is served", og.status === 200 && og.type.includes("png"));

const html = (await (await fetch(BASE)).text());
check("page links the svg, ico and apple icons", /rel="icon"[^>]*icon\.svg/.test(html) && /rel="icon"[^>]*favicon\.ico/.test(html) && /rel="apple-touch-icon"/.test(html));

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await page.goto(BASE);
const landing = page.locator('header a[href="/"] svg').first();
check("landing header shows the hourglass", ((await landing.locator("path").getAttribute("d")) ?? "").startsWith(PATH_START));
check("landing logo uses the theme blue", (await landing.evaluate((el) => getComputedStyle(el).color)) === "rgb(76, 155, 255)");
check("no old ring-on-square mark remains", (await page.locator("header a[href='/'] span.bg-primary").count()) === 0);

await page.selectOption("#dev-login-user", "alice@example.com");
await page.getByRole("button", { name: "Dev sign in" }).click();
await page.waitForURL("**/dashboard");
const side = page.locator('aside a[href="/dashboard"] svg').first();
check("sidebar shows the hourglass", ((await side.locator("path").getAttribute("d")) ?? "").startsWith(PATH_START));
await page.evaluate(() => document.documentElement.setAttribute("data-theme", "light"));
await page.waitForTimeout(300);
check("mark turns the deeper blue in the light theme", (await side.evaluate((el) => getComputedStyle(el).color)) === "rgb(47, 111, 237)");

await browser.close();
console.log(failures === 0 ? "\nAll branding checks passed" : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);
