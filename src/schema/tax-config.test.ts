import { describe, expect, it } from "vitest";

import { liraUnlockCapFor } from "./tax-config";

describe("LIRA unlock caps", () => {
  it("mirrors the jurisdiction age gates", () => {
    expect(liraUnlockCapFor("ON", 54)).toBe(0);
    expect(liraUnlockCapFor("ON", 55)).toBe(0.5);
    expect(liraUnlockCapFor("AB", 49)).toBe(0);
    expect(liraUnlockCapFor("AB", 50)).toBe(0.5);
    expect(liraUnlockCapFor("MB", 54)).toBe(0);
    expect(liraUnlockCapFor("MB", 55)).toBe(0.5);
    expect(liraUnlockCapFor("MB", 65)).toBe(1);
    expect(liraUnlockCapFor("SK", 54)).toBe(0);
    expect(liraUnlockCapFor("SK", 55)).toBe(1);
    expect(liraUnlockCapFor("NB", 50)).toBe(0.25);
  });

  it("returns zero where the modelled unlock is unavailable", () => {
    for (const jurisdiction of ["BC", "NL", "PE", "QC"] as const) {
      expect(liraUnlockCapFor(jurisdiction, 65)).toBe(0);
    }
  });
});
