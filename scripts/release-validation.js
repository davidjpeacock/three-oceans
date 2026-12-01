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

export function normalizeVersion(input) {
  const version = String(input || "").trim().replace(/^v/, "");
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error(`Invalid version "${input}". Use a concrete x.y.z version.`);
  }
  return version;
}

function bumpGsHeader(content, version, file) {
  const pattern = /^(\s*\*\s*Version:\s*)(\d+\.\d+\.\d+)(\s*)$/m;
  if (!pattern.test(content)) {
    throw new Error(`Missing "Version: x.y.z" header in ${file}`);
  }
  return content.replace(pattern, `$1${version}$3`);
}

function bumpDocumentationVersion(content, pattern, version, file) {
  if (!pattern.test(content)) {
    throw new Error(`Missing project version reference in ${file}`);
  }
  return content.replace(pattern, (fullMatch) =>
    fullMatch.replace(/\d+\.\d+\.\d+/, version)
  );
}

export function bumpProjectVersion(input, { dryRun = false } = {}) {
  const version = normalizeVersion(input);
  const { version: currentVersion } = validateVersionConsistency();

  if (version === currentVersion) {
    throw new Error(`Project is already at ${currentVersion}. Use a different version.`);
  }

  const updates = [];

  for (const fileName of fs
    .readdirSync(SRC_DIR)
    .filter((name) => name.endsWith(".gs"))
    .sort()) {
    const file = `src/${fileName}`;
    updates.push({
      file,
      content: bumpGsHeader(read(file), version, file)
    });
  }

  for (const { file, pattern } of VERSION_FILES) {
    updates.push({
      file,
      content: bumpDocumentationVersion(read(file), pattern, version, file)
    });
  }

  const pkg = readJson("package.json");
  pkg.version = version;
  updates.push({
    file: "package.json",
    content: `${JSON.stringify(pkg, null, 2)}\n`
  });

  const lock = readJson("package-lock.json");
  lock.version = version;
  if (lock.packages && lock.packages[""]) {
    lock.packages[""].version = version;
  }
  updates.push({
    file: "package-lock.json",
    content: `${JSON.stringify(lock, null, 2)}\n`
  });

  if (!dryRun) {
    for (const { file, content } of updates) {
      fs.writeFileSync(path.join(ROOT, file), content);
    }
    validateVersionConsistency();
  }

  return {
    version,
    previousVersion: currentVersion,
    files: updates.map((entry) => entry.file)
  };
}
