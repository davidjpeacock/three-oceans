import { describe, expect, it } from "vitest";

import { getCraMinimumRate, getLifMaxRateByJurisdiction } from "../../src/model/tax";
import { CRA_MINIMUM_TABLE_2026 } from "../../src/model/tax-config";

function expectedCraMinimumRate(age: number): number {
  const capped = Math.min(Math.max(50, age), 95);
  if (capped <= 70) return 1 / (90 - capped);
  return CRA_MINIMUM_TABLE_2026[capped] ?? Number.NaN;
}

describe("LIF rate specification", () => {
  it("returns zero below the LIF age floor", () => {
    const jurisdictions = [
      "FED",
      "AB",
      "BC",
      "MB",
      "NB",
      "NL",
      "NS",
      "NT",
      "NU",
      "ON",
      "PE",
      "QC",
      "SK",
      "YT",
    ];
    for (const jurisdiction of jurisdictions) {
      expect(getLifMaxRateByJurisdiction(49, jurisdiction)).toBe(0);
    }
  });

  it("applies jurisdiction-specific LIF tables at boundary ages", () => {
    const cases: Array<[string, number, number]> = [
      ["QC", 50, 0.06],
      ["QC", 54, 0.06],
      ["QC", 55, 1],
      ["QC", 100, 1],
      ["qc", 55, 1],
      ["ON", 50, 0.0623],
      ["ON", 65, 0.0738],
      ["ON", 70, 0.0822],
      ["ON", 71, 0.0845],
      ["ON", 90, 1],
      ["ON", 100, 1],
      ["MB", 50, 0.061],
      ["MB", 65, 0.072],
      ["MB", 71, 0.081],
      ["MB", 90, 0.2],
      ["MB", 100, 0.2],
      ["NS", 50, 0.061],
      ["NS", 65, 0.072],
      ["NS", 90, 0.2],
      ["FED", 50, 0.0488],
      ["FED", 65, 0.0591],
      ["FED", 71, 0.0696],
      ["FED", 90, 1],
      ["YT", 50, 0.0488],
      ["NT", 65, 0.0591],
      ["NU", 90, 1],
      ["XX", 65, 0.0738],
      ["XX", 90, 1],
    ];

    for (const [jurisdiction, age, expected] of cases) {
      expect(getLifMaxRateByJurisdiction(age, jurisdiction)).toBe(expected);
    }
  });
});

describe("CRA minimum specification", () => {
  it("exposes the CRA minimum rate at every age", () => {
    for (let age = 50; age <= 100; age += 1) {
      expect(getCraMinimumRate(age)).toBeCloseTo(
        expectedCraMinimumRate(age),
        10,
      );
    }
  });

  it("caps the CRA factor at age 95", () => {
    expect(getCraMinimumRate(96)).toBe(0.2);
    expect(getCraMinimumRate(100)).toBe(0.2);
  });
});
