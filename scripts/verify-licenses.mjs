#!/usr/bin/env node
/**
 * Dependency license audit.
 *
 * Reads every package installed by `npm ci` (via package-lock.json), reads the
 * license declared by each package, and checks it against an explicit
 * allowlist. Runtime packages are held to the shipped-dependency allowlist;
 * build-only packages may use a wider set because they never reach the site.
 *
 * The audit also checks the project license identifier and the presence of the
 * canonical legal files, so a release cannot ship without them.
 *
 * Run with `npm run verify:licenses`.
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/** Licenses permitted for packages bundled into the built site. */
const RUNTIME_LICENSES = ["MIT", "ISC", "BSD-3-Clause"];

/** Licenses permitted for packages used only to build, test, or verify. */
const BUILD_ONLY_LICENSES = [
  ...RUNTIME_LICENSES,
  "BSD-2-Clause",
  "Apache-2.0",
  "MPL-2.0",
  "Python-2.0",
  "CC-BY-4.0",
  "BlueOak-1.0.0",
  "MIT-0",
];

const REQUIRED_LEGAL_FILES = [
  { path: "LICENSE", contains: ["GNU GENERAL PUBLIC LICENSE", "Version 3, 29 June 2007"] },
  { path: "NOTICE", contains: ["SPDX-License-Identifier: GPL-3.0-only"] },
  { path: "DISCLAIMER.md", contains: ["Disclaimer"] },
  { path: "THIRD_PARTY_NOTICES.md", contains: ["Third-Party Notices"] },
  {
    path: "src/assets/fonts/licenses/mulish-OFL.txt",
    contains: ["SIL OPEN FONT LICENSE"],
  },
];

const runtimeAllowed = new Set(RUNTIME_LICENSES.map((id) => id.toLowerCase()));
const buildAllowed = new Set(BUILD_ONLY_LICENSES.map((id) => id.toLowerCase()));

function isAllowed(expression, allowlist) {
  // SPDX expressions here are simple: identifiers joined by AND / OR, with
  // optional parentheses. Split on OR and accept a branch only when every
  // identifier in that branch is allowlisted.
  return expression.split(/\s+OR\s+/i).some((branch) => {
    const identifiers = branch
      .replace(/[()]/g, " ")
      .split(/\s+/)
      .filter((token) => token && !/^AND$/i.test(token));
    return (
      identifiers.length > 0 &&
      identifiers.every((identifier) => allowlist.has(identifier.toLowerCase()))
    );
  });
}

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function declaredLicense(pkg) {
  if (typeof pkg.license === "string" && pkg.license.trim()) {
    return pkg.license.trim();
  }
  if (Array.isArray(pkg.licenses)) {
    const ids = pkg.licenses
      .map((entry) => (typeof entry === "string" ? entry : entry?.type))
      .filter(Boolean);
    if (ids.length > 0) return ids.join(" OR ");
  }
  return null;
}

const failures = [];
const runtime = new Map();
const build = new Map();

const packageJson = readJson(join(root, "package.json"));
const lockfile = readJson(join(root, "package-lock.json"));

if (packageJson.license !== "GPL-3.0-only") {
  failures.push(
    `package.json license is ${JSON.stringify(packageJson.license)}; expected "GPL-3.0-only"`,
  );
}

const rootLock = lockfile.packages?.[""];
if (rootLock?.license !== "GPL-3.0-only") {
  failures.push(
    `package-lock.json root license is ${JSON.stringify(rootLock?.license)}; expected "GPL-3.0-only"`,
  );
}

for (const forbidden of ["COPYING", "COPYING.md", "COPYING.txt"]) {
  if (existsSync(join(root, forbidden))) {
    failures.push(
      `${forbidden} duplicates LICENSE; keep a single canonical license file`,
    );
  }
}

for (const file of REQUIRED_LEGAL_FILES) {
  const path = join(root, file.path);
  if (!existsSync(path)) {
    failures.push(`missing legal file: ${file.path}`);
    continue;
  }
  const contents = readFileSync(path, "utf8");
  for (const needle of file.contains) {
    if (!contents.includes(needle)) {
      failures.push(`${file.path} does not contain ${JSON.stringify(needle)}`);
    }
  }
}

for (const [key, entry] of Object.entries(lockfile.packages ?? {})) {
  if (!key) continue;
  const manifestPath = join(root, key, "package.json");
  if (!existsSync(manifestPath)) continue;

  const pkg = readJson(manifestPath);
  const name = pkg.name ?? key;
  const version = pkg.version ?? "unknown";
  const license = declaredLicense(pkg);
  const isDev = Boolean(entry.dev);
  const bucket = isDev ? build : runtime;
  const label = isDev ? "build-only" : "runtime";

  if (!license) {
    failures.push(`${label} package ${name}@${version} declares no license`);
    continue;
  }

  const allowlist = isDev ? buildAllowed : runtimeAllowed;
  if (!isAllowed(license, allowlist)) {
    failures.push(
      `${label} package ${name}@${version} has license ${JSON.stringify(license)}, which is outside the allowlist`,
    );
    continue;
  }

  bucket.set(license, (bucket.get(license) ?? 0) + 1);
}

function summarise(title, counts) {
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  console.log(`${title}: ${total}`);
  for (const [license, count] of [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    console.log(`  ${license}: ${count}`);
  }
}

console.log("Dependency license audit\n");
summarise("Runtime packages", runtime);
summarise("Build-only packages", build);
console.log(
  `\nRuntime allowlist: ${RUNTIME_LICENSES.join(", ")}\nBuild-only allowlist: ${BUILD_ONLY_LICENSES.join(", ")}\n`,
);

if (failures.length > 0) {
  console.error(`License audit failed with ${failures.length} problem(s):\n`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log(
  "All dependencies, the project license, and the canonical legal files passed.",
);
