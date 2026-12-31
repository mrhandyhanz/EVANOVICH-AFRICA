// Browser checks for the built site.
// Start a server first (`npm run serve`), then run: node scripts/qa-browser.mjs
// Screenshots are written to qa/ (ignored by Git).

import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const base = process.env.BASE_URL || "http://localhost:8080";
// Same base path rule as .eleventy.js (use BASE_PATH=/EVANOVICH-AFRICA/ for the Pages sub-path).
function normalizeBase(value) {
  let p = String(value || "/").trim();
  if (!p.startsWith("/")) p = "/" + p;
  if (!p.endsWith("/")) p += "/";
  return p.replace(/\/{2,}/g, "/");
}
const basePath = normalizeBase(process.env.BASE_PATH);
const outDir = path.resolve(import.meta.dirname, "..", "qa");
fs.mkdirSync(outDir, { recursive: true });

const pages = [
  ["home", "/"],
  ["about", "/about/"],
  ["programs", "/programs/"],
  ["stories", "/stories/"],
  ["gallery", "/gallery/"],
  ["donate", "/donate/"],
  ["contact", "/contact/"],
  ["privacy", "/privacy-policy/"],
  ["terms", "/terms/"],
  ["donation-policy", "/donation-policy/"],
  ["404", "/404.html"],
];

const problems = [];
const results = [];
const browser = await chromium.launch();

// Block third-party font requests so the checks are fast and repeatable.
async function newPage(context) {
  const page = await context.newPage();
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) =>
    route.fulfill({ status: 200, contentType: "text/css", body: "" })
  );
  return page;
}

for (const [name, url] of pages) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await newPage(context);
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (error) => consoleErrors.push("pageerror: " + error.message));

  const response = await page.goto(base + url, { waitUntil: "domcontentloaded" });
  if (!response || response.status() >= 400) {
    problems.push(`${url}: HTTP ${response ? response.status() : "no response"}`);
  }

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) problems.push(`${url}: horizontal overflow at 1440px`);

  // Scroll through the page so lazy images load and reveal animations run.
  await page.evaluate(async () => {
    let y = 0;
    while (y < document.body.scrollHeight) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 70));
      y += 500;
    }
    window.scrollTo(0, document.body.scrollHeight);
    await new Promise((resolve) => setTimeout(resolve, 400));
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(500);
  await page
    .waitForFunction(() => Array.from(document.images).every((img) => img.complete), { timeout: 8000 })
    .catch(() => {});
  await page.waitForTimeout(400);

  const brokenImages = await page.evaluate(() =>
    Array.from(document.images)
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.currentSrc || img.src)
  );
  brokenImages.forEach((src) => problems.push(`${url}: image did not load ${src}`));

  await page.screenshot({ path: path.join(outDir, `${name}-desktop.png`), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(250);
  const overflowMobile = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
  if (overflowMobile) problems.push(`${url}: horizontal overflow at 390px`);
  await page.screenshot({ path: path.join(outDir, `${name}-mobile.png`), fullPage: true });

  consoleErrors.forEach((error) => problems.push(`${url}: console error ${error}`));
  results.push(`${url} ok`);
  await context.close();
}

/* ---------------- Interaction checks ---------------- */

// Mobile menu
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await newPage(context);
  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  const toggle = page.locator("[data-menu-toggle]");
  await toggle.click();
  const expanded = await toggle.getAttribute("aria-expanded");
  const menuVisible = await page.locator("[data-mobile-menu]").isVisible();
  if (expanded !== "true" || !menuVisible) problems.push("mobile menu did not open");
  await page.keyboard.press("Escape");
  if (await page.locator("[data-mobile-menu]").isVisible()) problems.push("mobile menu did not close on Escape");
  results.push("mobile menu ok");
  await context.close();
}

// Home: counters and slider
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await newPage(context);
  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1600);
  const counter = await page.locator(".stat-value").first().innerText();
  if (!/1,200\+|1200\+/.test(counter.replace(/\s/g, ""))) problems.push(`counter shows "${counter}"`);
  const slider = page.locator("#impact-slider");
  await slider.fill("3");
  await slider.dispatchEvent("input");
  const amount = await page.locator("#impact-amount").innerText();
  if (amount !== "US$150") problems.push(`slider amount shows "${amount}"`);
  results.push("counters and slider ok");
  await context.close();
}

// Gallery: filter and lightbox
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await newPage(context);
  await page.goto(base + "/gallery/", { waitUntil: "domcontentloaded" });
  await page.locator('[data-filter="water"]').click();
  const visible = await page.locator(".gallery-item:not([hidden])").count();
  if (visible !== 2) problems.push(`water filter shows ${visible} items`);
  const status = await page.locator("[data-gallery-status]").innerText();
  if (!status.includes("2 photos")) problems.push(`gallery status reads "${status}"`);

  await page.locator(".gallery-item:not([hidden])").first().click();
  const dialogOpen = await page.evaluate(() => document.getElementById("lightbox").open);
  if (!dialogOpen) problems.push("lightbox did not open");
  await page.locator("[data-lightbox-next]").click();
  const counter = await page.locator("[data-lightbox-counter]").innerText();
  if (counter !== "2 / 2") problems.push(`lightbox counter reads "${counter}"`);
  await page.screenshot({ path: path.join(outDir, "lightbox.png") });
  await page.keyboard.press("Escape");
  if (await page.evaluate(() => document.getElementById("lightbox").open)) problems.push("lightbox did not close");
  results.push("gallery filter and lightbox ok");
  await context.close();
}

// Contact form: validation then mailto panel
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await newPage(context);
  await page.goto(base + "/contact/", { waitUntil: "domcontentloaded" });
  await page.locator("#contact-form button[type=submit]").click();
  const invalidCount = await page.locator('[aria-invalid="true"]').count();
  if (invalidCount !== 4) problems.push(`contact validation flagged ${invalidCount} fields`);
  const statusKind = await page.locator("#contact-status").getAttribute("class");
  if (!statusKind.includes("error")) problems.push("contact form did not show an error status");

  await page.fill("#name", "Test Person");
  await page.fill("#email", "test@example.com");
  await page.fill("#subject", "Partnership question");
  await page.fill("#message", "This is a test message that is long enough to pass validation.");
  await page.locator("#contact-form button[type=submit]").click();
  const info = await page.locator("#contact-status").getAttribute("class");
  if (!info.includes("info")) problems.push("contact form did not show the email hand-off panel");
  const href = await page.locator("#contact-status a.btn").getAttribute("href");
  if (!href || !href.startsWith("mailto:info@evanovichafrica.org")) problems.push("mailto link is wrong");
  await page.screenshot({ path: path.join(outDir, "contact-ready.png") });
  results.push("contact form ok");
  await context.close();
}

// Donation builder
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await newPage(context);
  await page.goto(base + "/donate/", { waitUntil: "domcontentloaded" });
  await page.locator('input[name="amount"][value="100"]').check();
  await page.locator('input[name="frequency"][value="monthly"]').check();
  await page.selectOption("#donation-purpose", "Clean Water");
  const summary = await page.locator("#donation-summary").innerText();
  if (!summary.includes("US$100") || !summary.includes("monthly") || !summary.includes("Clean Water"))
    problems.push(`donation summary reads "${summary}"`);
  const href = await page.locator("#donation-email").getAttribute("href");
  if (!href.includes("mailto:info@evanovichafrica.org") || !href.includes("Clean%20Water"))
    problems.push("donation mailto link is wrong");
  await page.screenshot({ path: path.join(outDir, "donate-desktop.png"), fullPage: true });
  results.push("donation builder ok");
  await context.close();
}

// Program CTA passes the program to the donate page
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await newPage(context);
  await page.goto(base + "/programs/", { waitUntil: "domcontentloaded" });
  const href = await page.locator("#clean-water a.btn-gold").getAttribute("href");
  const expectedHref = basePath + "donate/?program=clean-water";
  if (href !== expectedHref) problems.push(`program CTA href is "${href}"`);
  await page.goto(base + "/donate/?program=clean-water", { waitUntil: "domcontentloaded" });
  const selected = await page.locator("#donation-purpose").inputValue();
  const summaryText = await page.locator("#donation-summary").innerText();
  if (selected !== "Clean Water" || !summaryText.includes("Clean Water"))
    problems.push(`program link did not preselect Clean Water (got "${selected}")`);
  results.push("program CTA ok");
  await context.close();
}

await browser.close();

console.log(results.join("\n"));
console.log(`\nScreenshots: ${outDir}`);
if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  problems.forEach((p) => console.log(" - " + p));
  process.exit(1);
}
console.log("Browser checks passed.");
