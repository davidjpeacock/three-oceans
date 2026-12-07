/**
 * Version synchronization for release work.
 *
 * `package.json` is the single source of truth. `npm run version:bump` asks npm
 * to update `package.json` and `package-lock.json`, then rewrites the derived
 * copies in `src/model/version.ts` and `DISCLAIMER.md`. `version:check` is the
 * CI gate for the same files.
 */

import { spawnSync } from "node:child_process";
import {
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";

const VERSION_PATTERN =
  /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const BUMP_TARGETS = new Set(["patch", "minor", "major"]);

type PackageManifest = {
  readonly version?: string;
};

type Lockfile = {
  readonly version?: string;
  readonly packages?: Record<string, { readonly version?: string }>;
};

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

export function readDeclaredVersion(root = process.cwd()): string {
  const manifest = readJson<PackageManifest>(join(root, "package.json"));
  const version = manifest.version;
  if (!version || !VERSION_PATTERN.test(version)) {
    throw new Error(
      `package.json must declare a valid version; found ${JSON.stringify(version)}.`,
    );
  }
  return version;
}

const HARDCODED_ENGINE_VERSION = /engineVersion:\s*["'`]/;

/**
 * Engine version expectations in tests must come from `ENGINE_VERSION`, not a
 * copied release number. Scan the source and test trees for the property with
 * a string literal so the next bump cannot leave a stale assertion behind.
 */
export function findHardcodedEngineVersions(
  root = process.cwd(),
): string[] {
  const problems: string[] = [];

  function scan(directory: string): void {
    let entries;
    try {
      entries = readdirSync(directory, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        scan(path);
        continue;
      }
      if (!/\.(?:ts|tsx)$/.test(entry.name)) continue;

      const lines = readFileSync(path, "utf8").split("\n");
      lines.forEach((line, index) => {
        if (HARDCODED_ENGINE_VERSION.test(line)) {
          problems.push(
            `${relative(root, path)}:${index + 1} hardcodes engineVersion; use ENGINE_VERSION.`,
          );
        }
      });
    }
  }

  scan(join(root, "src"));
  scan(join(root, "test"));
  return problems;
}

export function checkVersion(root = process.cwd()): string[] {
  let version: string;
  try {
    version = readDeclaredVersion(root);
  } catch (error) {
    return [error instanceof Error ? error.message : String(error)];
  }

  const problems: string[] = [];
  const lockfile = readJson<Lockfile>(join(root, "package-lock.json"));
  if (lockfile.version !== version) {
    problems.push(
      `package-lock.json version is ${JSON.stringify(lockfile.version)}; expected ${version}.`,
    );
  }
  const lockRootVersion = lockfile.packages?.[""]?.version;
  if (lockRootVersion !== version) {
    problems.push(
      `package-lock.json root package version is ${JSON.stringify(lockRootVersion)}; expected ${version}.`,
    );
  }

  const versionSource = readFileSync(
    join(root, "src/model/version.ts"),
    "utf8",
  );
  const engineMatch = /export const ENGINE_VERSION = "([^"]+)";/.exec(
    versionSource,
  );
  if (!engineMatch) {
    problems.push(
      "src/model/version.ts must declare ENGINE_VERSION as a string literal.",
    );
  } else if (engineMatch[1] !== version) {
    problems.push(
      `ENGINE_VERSION is ${JSON.stringify(engineMatch[1])}; expected ${version}.`,
    );
  }

  const disclaimer = readFileSync(join(root, "DISCLAIMER.md"), "utf8");
  if (!disclaimer.includes(`\`v${version}\``)) {
    problems.push(`DISCLAIMER.md must contain \`v${version}\`.`);
  }

  problems.push(...findHardcodedEngineVersions(root));
  return problems;
}

export function syncVersionFiles(
  version: string,
  root = process.cwd(),
): void {
  const versionPath = join(root, "src/model/version.ts");
  const versionSource = readFileSync(versionPath, "utf8");
  const nextVersionSource = versionSource.replace(
    /export const ENGINE_VERSION = "[^"]+";/,
    `export const ENGINE_VERSION = "${version}";`,
  );
  if (nextVersionSource === versionSource) {
    throw new Error(
      "src/model/version.ts does not contain an ENGINE_VERSION literal.",
    );
  }
  writeFileSync(versionPath, nextVersionSource);

  const disclaimerPath = join(root, "DISCLAIMER.md");
  const disclaimer = readFileSync(disclaimerPath, "utf8");
  const nextDisclaimer = disclaimer.replace(
    /`v\d+\.\d+\.\d+(?:-[^`]+)?`/,
    `\`v${version}\``,
  );
  if (nextDisclaimer === disclaimer) {
    throw new Error("DISCLAIMER.md does not contain a backticked version.");
  }
  writeFileSync(disclaimerPath, nextDisclaimer);
}

export function bumpVersion(
  target: string,
  root = process.cwd(),
): string {
  if (!BUMP_TARGETS.has(target) && !VERSION_PATTERN.test(target)) {
    throw new Error(
      `Unsupported version target ${JSON.stringify(target)}. Use patch, minor, major, or an exact version.`,
    );
  }

  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const result = spawnSync(
    npm,
    ["version", target, "--no-git-tag-version"],
    {
      cwd: root,
      stdio: "inherit",
    },
  );

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(
      `npm version ${target} exited with status ${result.status ?? "unknown"}. The working tree must be clean.`,
    );
  }

  const version = readDeclaredVersion(root);
  syncVersionFiles(version, root);
  return version;
}

function usage(): never {
  console.error(
    [
      "Usage:",
      "  node scripts/version.ts check",
      "  node scripts/version.ts bump <patch|minor|major|x.y.z>",
    ].join("\n"),
  );
  process.exit(2);
}

function main(): void {
  const [command, target] = process.argv.slice(2);

  if (command === "check") {
    const problems = checkVersion();
    if (problems.length > 0) {
      console.error("Version check failed:");
      for (const problem of problems) console.error(`- ${problem}`);
      process.exit(1);
    }
    console.log(`Version ${readDeclaredVersion()} is synchronized.`);
    return;
  }

  if (command === "bump" && target) {
    const version = bumpVersion(target);
    const problems = checkVersion();
    if (problems.length > 0) {
      console.error("Version bump left files out of step:");
      for (const problem of problems) console.error(`- ${problem}`);
      process.exit(1);
    }
    console.log(`Bumped to ${version}. Review the diff and open a pull request.`);
    return;
  }

  usage();
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main();
}
