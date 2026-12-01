import { describe, expect, it } from "vitest";

import {
  EXPECTED_SCOPES,
  validateManifest,
  validateManifestObject,
  validateRelease,
  validateVersionConsistency,
  validateTag
} from "../../scripts/release-validation.js";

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
});
