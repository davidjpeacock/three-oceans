import { describe, expect, it } from "vitest";

import {
  OAS_CLAWBACK_2026,
  TAX_CONFIG_2026,
  getProvinceTaxConfig,
  liraUnlockCapFor,
} from "./tax-config";

describe("tax configuration", () => {
  it("covers every province and territory", () => {
    expect(Object.keys(TAX_CONFIG_2026.PROVINCES)).toHaveLength(13);
    expect(getProvinceTaxConfig("ON")).toBe(
      TAX_CONFIG_2026.PROVINCES.ON,
    );
  });

  it("has one home for the 2026 OAS clawback threshold", () => {
    expect(OAS_CLAWBACK_2026).toEqual({
      year: 2026,
      threshold: 95323,
      rate: 0.15,
    });
  });

  it("owns the 2026 federal age amount and rule version", () => {
    expect(TAX_CONFIG_2026.ruleVersion).toBe("2026.1");
    expect(TAX_CONFIG_2026.FEDERAL).toMatchObject({
      ageAmount: 9208,
      ageAmountThreshold: 46432,
      ageAmountReductionRate: 0.15,
      creditRate: 0.14,
    });
  });
});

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
