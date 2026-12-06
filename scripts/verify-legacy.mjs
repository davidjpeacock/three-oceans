#!/usr/bin/env node
/**
 * Legacy-source verification.
 *
 * Proves the repository no longer carries spreadsheet product code or
 * spreadsheet vocabulary, and that no `.gs` file was added after the recorded
 * pre-web base commit. The historical base commit is supplied with
 * `SHEETS_FINAL_SHA`; before the legacy tags are deleted, the script also
 * accepts the `sheets-final` tag as a local fallback.
 *
 * Run with `npm run verify:legacy`.
 */

import { spawnSync } from "node:child_process";

const root = process.cwd();

function git(args) {
  return spawnSync("git", args, {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
}

function fail(message) {
  console.error(`Legacy verification failed: ${message}`);
  process.exit(1);
}

function runGit(args, label) {
  const result = git(args);
  if (result.error) fail(`${label}: ${result.error.message}`);
  if (result.status !== 0) {
    fail(`${label}: ${(result.stderr || result.stdout || "").trim()}`);
  }
  return result.stdout;
}

function findMatches(args, label, allowNoMatches = true) {
  const result = git(args);
  if (result.error) fail(`${label}: ${result.error.message}`);
  if (result.status === 0) {
    return result.stdout
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  }
  if (result.status === 1 && allowNoMatches) return [];
  fail(`${label}: ${(result.stderr || result.stdout || "").trim()}`);
}

const inside = git(["rev-parse", "--is-inside-work-tree"]);
if (inside.status !== 0 || inside.stdout.trim() !== "true") {
  fail("run this command inside the git working tree");
}

const configuredSha = process.env.SHEETS_FINAL_SHA?.trim();
let baseSha = configuredSha;
if (!baseSha) {
  const tag = git(["rev-parse", "--verify", "sheets-final^{commit}"]);
  if (tag.status === 0) baseSha = tag.stdout.trim();
}
if (!baseSha) {
  fail(
    "set SHEETS_FINAL_SHA to the recorded pre-web commit; the sheets-final tag is unavailable",
  );
}

const ancestor = git(["merge-base", "--is-ancestor", baseSha, "HEAD"]);
if (ancestor.status === 1) {
  fail(`${baseSha} is not an ancestor of HEAD`);
}
if (ancestor.status !== 0) {
  fail(`could not check the base commit: ${(ancestor.stderr || "").trim()}`);
}

const tracked = runGit(["ls-files"], "list tracked files")
  .split("\n")
  .filter(Boolean);

const failures = [];

const gsFiles = tracked.filter((path) => /\.gs$/i.test(path));
if (gsFiles.length > 0) {
  failures.push(`tracked .gs files:\n${gsFiles.map((path) => `  ${path}`).join("\n")}`);
}

const claspFiles = tracked.filter((path) => /clasp|appsscript/i.test(path));
if (claspFiles.length > 0) {
  failures.push(
    `tracked clasp/appsscript files:\n${claspFiles.map((path) => `  ${path}`).join("\n")}`,
  );
}

const addedGs = findMatches(
  ["log", "--diff-filter=A", "--name-only", `${baseSha}..HEAD`, "--", "*.gs"],
  "check .gs files added after the base commit",
);
if (addedGs.length > 0) {
  failures.push(
    `.gs files added after ${baseSha}:\n${addedGs.map((path) => `  ${path}`).join("\n")}`,
  );
}

const servicePattern =
  String.raw`SpreadsheetApp|getRange|\bCharts\.(newChart|insertChart|getChart)|Session\.|Utilities\.`;
const serviceMatches = findMatches(
  ["grep", "-n", "-E", servicePattern, "--", "src/"],
  "scan src/ for spreadsheet services",
);
if (serviceMatches.length > 0) {
  failures.push(`spreadsheet service references in src/:\n${serviceMatches.join("\n")}`);
}

const clockPattern = String.raw`\bnew Date\(\s*\)|Date\.now\(\)`;
const clockMatches = findMatches(
  ["grep", "-n", "-E", clockPattern, "--", "src/model/"],
  "scan src/model/ for wall-clock reads",
);
if (clockMatches.length > 0) {
  failures.push(`wall-clock reads in src/model/:\n${clockMatches.join("\n")}`);
}

const vocabularyPattern = String.raw`\bsheet\b|\btab\b|viewport|rowReady`;
const vocabularyMatches = findMatches(
  ["grep", "-n", "-i", "-E", vocabularyPattern, "--", "src/"],
  "scan src/ for spreadsheet vocabulary",
);
if (vocabularyMatches.length > 0) {
  failures.push(`spreadsheet vocabulary in src/:\n${vocabularyMatches.join("\n")}`);
}

console.log(`Legacy verification (base ${baseSha})\n`);
console.log(`- tracked .gs files: ${gsFiles.length}`);
console.log(`- tracked clasp/appsscript files: ${claspFiles.length}`);
console.log(`- .gs files added after the base commit: ${addedGs.length}`);
console.log(`- spreadsheet service references in src/: ${serviceMatches.length}`);
console.log(`- wall-clock reads in src/model/: ${clockMatches.length}`);
console.log(`- spreadsheet vocabulary in src/: ${vocabularyMatches.length}`);

if (failures.length > 0) {
  console.error(`\n${failures.length} legacy problem(s):\n`);
  for (const failure of failures) console.error(`${failure}\n`);
  process.exit(1);
}

console.log("\nAll legacy checks passed.");
