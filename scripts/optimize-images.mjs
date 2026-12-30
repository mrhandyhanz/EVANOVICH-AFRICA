// Build optimized image variants from the original photographs.
//
// For every JPG in src/assets/images/original it writes:
//   src/assets/images/photo/<name>-480.webp
//   src/assets/images/photo/<name>-960.webp
//   src/assets/images/photo/<name>-1440.webp
//   src/assets/images/photo/<name>-960.jpg
// It also writes src/data/image-manifest.json with the real pixel sizes and
// builds the logo and favicon files. Originals are never modified.

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const srcDir = path.join(root, "src/assets/images/original");
const outDir = path.join(root, "src/assets/images/photo");
const manifestPath = path.join(root, "src/data/image-manifest.json");

const WIDTHS = [400, 800, 1200];
fs.mkdirSync(outDir, { recursive: true });

const run = (args) => execFileSync("magick", args, { stdio: "pipe" });

function identify(file) {
  const out = execFileSync("magick", ["identify", "-format", "%w %h", file], {
    encoding: "utf8",
  }).trim();
  const [w, h] = out.split(" ").map(Number);
  return { w, h };
}

const manifest = {};
const files = fs
  .readdirSync(srcDir)
  .filter((f) => /\.(jpe?g|png)$/i.test(f))
  .sort();

for (const file of files) {
  if (/^EVANOVICH/i.test(file)) continue;
  const base = path.basename(file, path.extname(file)).toLowerCase().replace(/\s+/g, "-");
  const input = path.join(srcDir, file);
  const { w, h } = identify(input);
  manifest[base] = { width: w, height: h, variants: [] };

  for (const target of WIDTHS) {
    const width = Math.min(target, w);
    const out = path.join(outDir, `${base}-${target}.webp`);
    if (!fs.existsSync(out)) {
      run([input, "-auto-orient", "-resize", `${width}x`, "-strip", "-quality", "72", out]);
    }
    manifest[base].variants.push({ width, webp: `photo/${base}-${target}.webp` });
  }

  const jpgOut = path.join(outDir, `${base}-800.jpg`);
  if (!fs.existsSync(jpgOut)) {
    run([
      input,
      "-auto-orient",
      "-resize",
      `${Math.min(800, w)}x`,
      "-strip",
      "-interlace",
      "Plane",
      "-quality", "70",
      jpgOut,
    ]);
  }
}

// --- Logo: gold wordmark made transparent, for the dark header -------------
const logoSrc = path.join(srcDir, "EVANOVICH.png");
if (fs.existsSync(logoSrc)) {
  const transparent = path.join(root, "src/assets/images/logo.png");
  run([logoSrc, "-fuzz", "12%", "-transparent", "black", "-trim", transparent]);
  run([transparent, "-resize", "560x", transparent]);
}

// --- Favicon: the full logo on the brand espresso colour -----------------
if (fs.existsSync(logoSrc)) {
  const mark = path.join(root, "src/assets/images/favicon-source.png");
  run([
    logoSrc,
    "-fuzz",
    "12%",
    "-transparent",
    "black",
    "-trim",
    "+repage",
    "-background",
    "#1F1A12",
    "-flatten",
    "-resize",
    "480x310",
    "-gravity",
    "center",
    "-background",
    "#1F1A12",
    "-extent",
    "480x480",
    mark,
  ]);
  for (const size of [32, 48, 180, 192, 512]) {
    run([mark, "-resize", `${size}x${size}`, path.join(root, `src/assets/images/favicon-${size}.png`)]);
  }
  fs.rmSync(mark);
}

fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
console.log(`Done. ${Object.keys(manifest).length} photographs optimized.`);
