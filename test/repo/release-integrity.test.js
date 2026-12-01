import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  EXPECTED_SCOPES,
  bumpProjectVersion,
  normalizeVersion,
  validateManifest,
  validateManifestObject,
  validateRelease,
  validateVersionConsistency,
  validateTag
} from "../../scripts/release-validation.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

describe("repository integrity", () => {
  it("keeps every declared project version consistent", () => {
    const { version, sources } = validateVersionConsistency();

    expect(version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(sources.length).toBeGreaterThanOrEqual(13);
    expect(new Set(sources.map((entry) => entry.version))).toEqual(new Set([version]));
  });

  it("validates the Apps Script manifest and scopes", () => {
    const manifest = validateManifest();

    expect(manifest.runtimeVersion).toBe("V8");
    expect(manifest.timeZone).toBe("America/Toronto");
    expect(manifest.oauthScopes).toEqual(EXPECTED_SCOPES);
  });

  it("rejects unknown manifest fields such as _meta", () => {
    expect(() =>
      validateManifestObject({
        timeZone: "America/Toronto",
        dependencies: {},
        exceptionLogging: "STACKDRIVER",
        runtimeVersion: "V8",
        oauthScopes: EXPECTED_SCOPES,
        _meta: { version: "0.8.0" }
      })
    ).toThrow(/Unknown appsscript.json field: _meta/);
  });

  it("rejects a tag that does not match the project version", () => {
    const { version } = validateVersionConsistency();
    expect(() => validateTag("v9.9.9", version)).toThrow(/does not match project version/);
  });

  it("passes full release validation without a tag", () => {
    expect(() => validateRelease({ tag: null })).not.toThrow();
  });

  it("normalizes and validates release versions", () => {
    expect(normalizeVersion("v0.9.0")).toBe("0.9.0");
    expect(normalizeVersion("0.9.0")).toBe("0.9.0");
    expect(() => normalizeVersion("0.9")).toThrow(/Invalid version/);
    expect(() => normalizeVersion("X.Y.Z")).toThrow(/Invalid version/);
  });

  it("rejects a same-version bump", () => {
    const { version } = validateVersionConsistency();
    expect(() => bumpProjectVersion(version, { dryRun: true })).toThrow(/already at/);
  });

  it("can plan a version bump without writing", () => {
    const result = bumpProjectVersion("9.9.9", { dryRun: true });

    expect(result.previousVersion).not.toBe(result.version);
    expect(result.files).toEqual(
      expect.arrayContaining([
        "package.json",
        "package-lock.json",
        "README.md",
        "DISCLAIMER.md",
        "AGENTS.md",
        "doc/METHODOLOGY.md",
        "src/Main.gs",
        "src/AppConfig.gs",
        "src/SheetSupport.gs",
        "src/SetupSheet.gs",
        "src/ProjectionEngine.gs",
        "src/RetirementDrawdown.gs",
        "src/DebtPayoff.gs"
      ])
    );
  });

  it("keeps the in-Spreadsheet smoke harness syntactically valid", () => {
    const source = fs.readFileSync(path.join(ROOT, "test/gas/SelfTests.gs"), "utf8");
    expect(() => new vm.Script(source, { filename: "test/gas/SelfTests.gs" })).not.toThrow();
  });
});
