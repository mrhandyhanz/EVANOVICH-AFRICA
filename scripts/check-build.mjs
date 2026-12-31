// Quality check for the built site in _site.
// Run: node scripts/check-build.mjs (after npm run build)

import fs from "node:fs";
import path from "node:path";

const siteDir = path.resolve(import.meta.dirname, "..", "_site");
// Same base path rule as .eleventy.js: set BASE_PATH when the site lives in a sub-path.
function normalizeBase(value) {
  let base = String(value || "/").trim();
  if (!base.startsWith("/")) base = "/" + base;
  if (!base.endsWith("/")) base += "/";
  return base.replace(/\/{2,}/g, "/");
}
const basePath = normalizeBase(process.env.BASE_PATH);
const problems = [];
const stats = { pages: 0, links: 0, images: 0, altMissing: 0, titles: 0, h1: 0 };

if (!fs.existsSync(siteDir)) {
  console.error("No _site directory. Run `npm run build` first.");
  process.exit(1);
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = walk(siteDir);
const htmlFiles = files.filter((f) => f.endsWith(".html"));

function resolveLocal(url, fromFile) {
  const clean = url.split("#")[0].split("?")[0];
  if (!clean) return null; // pure hash link on the same page
  if (clean.startsWith("/")) {
    const withoutBase =
      basePath !== "/" && clean.startsWith(basePath)
        ? "/" + clean.slice(basePath.length)
        : clean;
    return path.join(siteDir, withoutBase);
  }
  return path.resolve(path.dirname(fromFile), clean);
}

// In sub-path builds, every root-relative URL must start with the base path.
function hasBase(url) {
  return basePath === "/" || !url.startsWith("/") || url.startsWith(basePath);
}

function existsFor(target) {
  if (fs.existsSync(target)) return true;
  if (fs.existsSync(path.join(target, "index.html"))) return true;
  if (fs.existsSync(target + ".html")) return true;
  return false;
}

for (const file of htmlFiles) {
  stats.pages += 1;
  const rel = path.relative(siteDir, file);
  const html = fs.readFileSync(file, "utf8");

  // Document basics
  if (!/<html[^>]*lang="[^"]+"/.test(html)) problems.push(`${rel}: missing html lang`);
  if (!/<title>[^<]{10,}<\/title>/.test(html)) problems.push(`${rel}: missing or short <title>`);
  else stats.titles += 1;
  if (!/<meta name="description" content="[^"]{40,}"/.test(html))
    problems.push(`${rel}: missing meta description`);
  if (!/<link rel="canonical"/.test(html)) problems.push(`${rel}: missing canonical`);

  const h1Count = (html.match(/<h1[\s>]/g) || []).length;
  if (h1Count !== 1) problems.push(`${rel}: has ${h1Count} <h1> elements`);
  else stats.h1 += 1;

  // Local links
  for (const match of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const url = match[1];
    if (/^(https?:|mailto:|tel:|data:|\/\/)/.test(url)) continue;
    if (url.startsWith("#")) {
      if (url === "#") problems.push(`${rel}: dead link href="#"`);
      continue;
    }
    stats.links += 1;
    if (!hasBase(url)) problems.push(`${rel}: link is missing the base path ${url}`);
    const target = resolveLocal(url, file);
    if (target && !existsFor(target)) problems.push(`${rel}: broken link ${url}`);
  }

  // srcset entries
  for (const match of html.matchAll(/srcset="([^"]+)"/g)) {
    for (const part of match[1].split(",")) {
      const url = part.trim().split(" ")[0];
      if (!url || /^(https?:|data:)/.test(url)) continue;
      if (!hasBase(url)) problems.push(`${rel}: srcset entry is missing the base path ${url}`);
      const target = resolveLocal(url, file);
      if (target && !existsFor(target)) problems.push(`${rel}: broken srcset entry ${url}`);
    }
  }

  // Images
  for (const tag of html.match(/<img[^>]*>/g) || []) {
    stats.images += 1;
    if (!/\salt="[^"]*"/.test(tag)) {
      stats.altMissing += 1;
      problems.push(`${rel}: img without alt -> ${tag.slice(0, 80)}`);
    }
    if (!/\swidth="\d+"/.test(tag) || !/\sheight="\d+"/.test(tag))
      problems.push(`${rel}: img without width/height -> ${tag.slice(0, 80)}`);
  }

  // Content hygiene
  if (/\+256\s*X/i.test(html)) problems.push(`${rel}: placeholder phone number found`);
  if (/lorem ipsum/i.test(html)) problems.push(`${rel}: lorem ipsum found`);
  if (/dQw4w9WgXcQ/.test(html)) problems.push(`${rel}: placeholder video found`);
  if (/cdn\.tailwindcss\.com/.test(html)) problems.push(`${rel}: Tailwind CDN found`);

  // JSON-LD must parse
  for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      JSON.parse(match[1]);
    } catch (error) {
      problems.push(`${rel}: invalid JSON-LD (${error.message})`);
    }
  }
}

for (const required of ["robots.txt", "sitemap.xml", "404.html", "assets/css/style.css", "assets/js/main.js"]) {
  if (!fs.existsSync(path.join(siteDir, required))) problems.push(`_site/${required} is missing`);
}

const sizeMb = (files.reduce((sum, f) => sum + fs.statSync(f).size, 0) / 1024 / 1024).toFixed(1);
console.log(
  `Pages: ${stats.pages} | internal links checked: ${stats.links} | images: ${stats.images} | ` +
    `titles: ${stats.titles} | single h1: ${stats.h1} | output size: ${sizeMb} MB`
);

if (problems.length) {
  console.log(`\n${problems.length} problem(s):`);
  for (const problem of problems) console.log(" - " + problem);
  process.exit(1);
}

console.log("All checks passed.");
