// @vitest-environment node

import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  checkVersion,
  findHardcodedEngineVersions,
  syncVersionFiles,
} from "../../scripts/version";
import { ENGINE_VERSION } from "../../src/model/version";

const root = process.cwd();

function readText(path: string): string {
  return readFileSync(join(root, path), "utf8");
}

describe("project version", () => {
  it("keeps package.json, the lockfile, and the engine version in step", () => {
    const manifest = JSON.parse(readText("package.json")) as {
      version: string;
    };
    const lockfile = JSON.parse(readText("package-lock.json")) as {
      version: string;
      packages: Record<string, { version?: string; license?: string }>;
    };

    expect(manifest.version).toBe(ENGINE_VERSION);
    expect(lockfile.version).toBe(ENGINE_VERSION);
    expect(lockfile.packages[""]?.version).toBe(ENGINE_VERSION);
    expect(lockfile.packages[""]?.license).toBe("GPL-3.0-only");
  });

  it("stamps the release version in the disclaimer", () => {
    expect(readText("DISCLAIMER.md")).toContain(`\`v${ENGINE_VERSION}\``);
  });

  it("reports no drift between package.json and the derived files", () => {
    expect(checkVersion()).toEqual([]);
    expect(findHardcodedEngineVersions()).toEqual([]);
  });

  it("flags hardcoded engineVersion literals", () => {
    const root = mkdtempSync(join(tmpdir(), "three-oceans-version-"));
    try {
      mkdirSync(join(root, "test"));
      const key = "engineVersion";
      const value = "0.9.0";
      writeFileSync(
        join(root, "test/example.test.ts"),
        `const result = { ${key}: ${JSON.stringify(value)} };\n` +
          `const constant = { ${key}: ENGINE_VERSION };\n`,
      );

      expect(findHardcodedEngineVersions(root)).toEqual([
        "test/example.test.ts:1 hardcodes engineVersion; use ENGINE_VERSION.",
      ]);
    } finally {
      rmSync(root, { force: true, recursive: true });
    }
  });

  it("rewrites the version constant and the disclaimer", () => {
    const root = mkdtempSync(join(tmpdir(), "three-oceans-version-"));
    try {
      mkdirSync(join(root, "src/model"), { recursive: true });
      writeFileSync(
        join(root, "src/model/version.ts"),
        'export const ENGINE_VERSION = "9.9.9";\n',
      );
      writeFileSync(join(root, "DISCLAIMER.md"), "(`v9.9.9`)\n");

      syncVersionFiles("1.2.3", root);

      expect(
        readFileSync(join(root, "src/model/version.ts"), "utf8"),
      ).toContain('export const ENGINE_VERSION = "1.2.3";');
      expect(readFileSync(join(root, "DISCLAIMER.md"), "utf8")).toContain(
        "`v1.2.3`",
      );
    } finally {
      rmSync(root, { force: true, recursive: true });
    }
  });
});
