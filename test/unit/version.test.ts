// @vitest-environment node

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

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
});
