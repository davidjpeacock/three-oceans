import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_DIR = path.join(ROOT, "src");

export const EXPECTED_SCOPES = [
  "https://www.googleapis.com/auth/spreadsheets.currentonly",
  "https://www.googleapis.com/auth/script.container.ui"
];

const ALLOWED_MANIFEST_KEYS = new Set([
  "timeZone",
  "dependencies",
  "exceptionLogging",
  "runtimeVersion",
  "oauthScopes",
  "webapp",
  "executionApi",
  "urlFetchWhitelist",
  "addOns",
  "chat",
  "sheets",
  "docs",
  "slides",
  "forms",
  "gmail",
  "calendar",
  "drive",
  "script"
]);

const VERSION_FILES = [
  { file: "README.md", pattern: /v(\d+\.\d+\.\d+)/ },
  { file: "DISCLAIMER.md", pattern: /v(\d+\.\d+\.\d+)/ },
  { file: "AGENTS.md", pattern: /Current version:\s*\*\*(\d+\.\d+\.\d+)\*\*/ },
  { file: "doc/METHODOLOGY.md", pattern: /\(v(\d+\.\d+\.\d+)\)/ }
];

function read(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), "utf8");
}

function readJson(relativePath) {
  return JSON.parse(read(relativePath));
}

export function readGsVersions() {
  return fs
    .readdirSync(SRC_DIR)
    .filter((fileName) => fileName.endsWith(".gs"))
    .sort()
    .map((fileName) => {
      const source = read(path.join("src", fileName));
      const match = source.match(/^\s*\*\s*Version:\s*(\d+\.\d+\.\d+)\s*$/m);
      if (!match) {
        throw new Error(`Missing "Version: x.y.z" header in src/${fileName}`);
      }
      return { file: `src/${fileName}`, version: match[1] };
    });
}

export function readPackageVersions() {
  const pkg = readJson("package.json");
  const lock = readJson("package-lock.json");
  const versions = [
    { file: "package.json", version: pkg.version },
    { file: "package-lock.json", version: lock.version },
    { file: "package-lock.json (root package)", version: lock.packages[""].version }
  ];

  for (const entry of versions) {
    if (!entry.version) throw new Error(`Missing version in ${entry.file}`);
  }
  return versions;
}

export function readDocumentationVersions() {
  return VERSION_FILES.map(({ file, pattern }) => {
    const match = read(file).match(pattern);
    if (!match) throw new Error(`Missing project version reference in ${file}`);
    return { file, version: match[1] };
  });
}

export function validateVersionConsistency() {
  const sources = [
    ...readGsVersions(),
    ...readPackageVersions(),
    ...readDocumentationVersions()
  ];
  const versions = [...new Set(sources.map((entry) => entry.version))];

  if (versions.length !== 1) {
    const details = sources.map((entry) => `${entry.file}: ${entry.version}`).join("\n");
    throw new Error(`Inconsistent project versions:\n${details}`);
  }

  return { version: versions[0], sources };
}

export function validateManifestObject(manifest) {
  for (const key of Object.keys(manifest)) {
    if (!ALLOWED_MANIFEST_KEYS.has(key)) {
      throw new Error(`Unknown appsscript.json field: ${key}`);
    }
  }

  if (manifest.runtimeVersion !== "V8") {
    throw new Error("appsscript.json must use runtimeVersion V8");
  }
  if (manifest.timeZone !== "America/Toronto") {
    throw new Error("appsscript.json must use timeZone America/Toronto");
  }
  if (manifest.dependencies === null || typeof manifest.dependencies !== "object") {
    throw new Error("appsscript.json dependencies must be an object");
  }
  if (!["STACKDRIVER", "NONE"].includes(manifest.exceptionLogging)) {
    throw new Error("appsscript.json exceptionLogging must be STACKDRIVER or NONE");
  }

  const actualScopes = [...(manifest.oauthScopes || [])].sort();
  const expectedScopes = [...EXPECTED_SCOPES].sort();
  if (JSON.stringify(actualScopes) !== JSON.stringify(expectedScopes)) {
    throw new Error(
      `Unexpected oauthScopes.\nExpected: ${expectedScopes.join(", ")}\nActual: ${actualScopes.join(", ")}`
    );
  }

  return manifest;
}

export function validateManifest() {
  return validateManifestObject(readJson("src/appsscript.json"));
}

export function validateTag(tag, version) {
  if (!tag) return;
  const expected = `v${version}`;
  if (tag !== expected) {
    throw new Error(`Release tag ${tag} does not match project version ${version} (expected ${expected})`);
  }
}

export function validateRelease({ tag = process.env.RELEASE_TAG } = {}) {
  const { version } = validateVersionConsistency();
  validateManifest();
  validateTag(tag, version);
  return version;
}
