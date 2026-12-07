#!/usr/bin/env node
/**
 * Built-artifact verification.
 *
 * Checks the `dist/` directory produced by `npm run build`: required files,
 * the custom-domain record, root-relative asset references, byte-identical
 * canonical legal copies, and the absence of external asset requests.
 *
 * Run `npm run build` first, then `npm run verify:artifacts`.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
const dist = join(root, "dist");

const problems = [];

function required(path) {
  if (!existsSync(path)) {
    problems.push(`missing: ${relative(root, path)}`);
    return false;
  }
  return true;
}

if (!existsSync(dist)) {
  console.error("Artifact verification failed: dist/ is missing; run npm run build first.");
  process.exit(1);
}

const legalPages = [
  "legal/license.html",
  "legal/notice.html",
  "legal/disclaimer.html",
  "legal/third-party-notices.html",
  "about.html",
];
const brandAssets = [
  "favicon.ico",
  "favicon.svg",
  "apple-touch-icon.png",
  "icon-192.png",
  "icon-512.png",
  "site.webmanifest",
];
const canonicalCopies = [
  ["LICENSE", "LICENSE"],
  ["NOTICE", "NOTICE"],
  ["DISCLAIMER.md", "DISCLAIMER.md"],
  ["THIRD_PARTY_NOTICES.md", "THIRD_PARTY_NOTICES.md"],
  ["src/assets/fonts/licenses/mulish-OFL.txt", "mulish-OFL.txt"],
];

for (const path of ["index.html", "CNAME", ...legalPages, ...brandAssets]) {
  required(join(dist, path));
}

for (const [, output] of canonicalCopies) {
  required(join(dist, output));
}

if (problems.length > 0) {
  console.error(`Artifact verification failed with ${problems.length} problem(s):\n`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

const cname = readFileSync(join(dist, "CNAME"), "utf8").trim();
if (cname !== "three-oceans.ca") {
  problems.push(`dist/CNAME is ${JSON.stringify(cname)}; expected "three-oceans.ca"`);
}

const indexHtml = readFileSync(join(dist, "index.html"), "utf8");
if (!indexHtml.includes('"/assets/')) {
  problems.push("dist/index.html does not reference root-relative /assets/ files");
}
if (indexHtml.includes("/three-oceans/")) {
  problems.push("dist/index.html still contains the old /three-oceans/ base path");
}
for (const reference of [
  'rel="icon"',
  'rel="apple-touch-icon"',
  'rel="manifest"',
]) {
  if (!indexHtml.includes(reference)) {
    problems.push(`dist/index.html does not contain ${reference}`);
  }
}

const manifestPath = join(dist, "site.webmanifest");
if (existsSync(manifestPath)) {
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  for (const icon of manifest.icons ?? []) {
    required(join(dist, icon.src));
  }
}

for (const [source, output] of canonicalCopies) {
  const sourceText = readFileSync(join(root, source), "utf8");
  const outputText = readFileSync(join(dist, output), "utf8");
  if (sourceText !== outputText) {
    problems.push(`dist/${output} does not match ${source} byte for byte`);
  }
}

const pageChecks = [
  ["legal/license.html", "GNU GENERAL PUBLIC LICENSE"],
  ["legal/notice.html", "SPDX-License-Identifier"],
  ["legal/disclaimer.html", "Not Professional Advice"],
  ["legal/third-party-notices.html", "Runtime dependencies"],
  ["about.html", "What it does not model"],
];
for (const [path, needle] of pageChecks) {
  const html = readFileSync(join(dist, path), "utf8");
  if (!html.includes(needle)) {
    problems.push(`dist/${path} does not contain ${JSON.stringify(needle)}`);
  }
}

const externalAssetPatterns = [
  /<(?:link|script|img)\b[^>]*(?:href|src)\s*=\s*["']https?:\/\//i,
  /@import\s+(?:url\(\s*)?["']?https?:\/\//i,
  /url\(\s*["']?https?:\/\//i,
];

function walk(dir) {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(path));
    } else if (/\.(html|css)$/i.test(entry.name)) {
      files.push(path);
    }
  }
  return files;
}

let scanned = 0;
for (const path of walk(dist)) {
  const text = readFileSync(path, "utf8");
  scanned += 1;
  for (const pattern of externalAssetPatterns) {
    if (pattern.test(text)) {
      problems.push(
        `${relative(root, path)} contains an external asset reference matching ${pattern}`,
      );
    }
  }
}

console.log("Artifact verification\n");
console.log(`- dist/CNAME: ${cname}`);
console.log(`- generated pages: ${legalPages.length}`);
console.log(`- canonical copies: ${canonicalCopies.length}`);
console.log(`- root-relative assets: ok`);
console.log(`- HTML/CSS files scanned for external assets: ${scanned}`);

if (problems.length > 0) {
  console.error(`\nArtifact verification failed with ${problems.length} problem(s):\n`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

console.log("\nAll artifact checks passed.");
