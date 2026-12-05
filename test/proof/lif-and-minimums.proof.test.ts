import { describe, expect, it } from "vitest";

import {
  getCraMinimumRate,
  getLifMaxRateByJurisdiction,
} from "../../src/model/tax";
import { CRA_MINIMUM_TABLE_VERSION, liraUnlockCapFor } from "../../src/model/tax-config";
import { LIF_JURISDICTIONS } from "../../src/schema/scenario";
import {
  LIF_ANCHORS,
  lifFamily,
  referenceCraRate,
  referenceLiraUnlockCap,
} from "./reference/lif";
import { assertProofClose } from "./tolerance";

const AGES = Array.from({ length: 121 }, (_, age) => age);

describe("LIF proof: full age and jurisdiction domains", () => {
  it("returns zero below the LIF age floor in every jurisdiction", () => {
    for (const jurisdiction of LIF_JURISDICTIONS) {
      for (let age = 0; age < 50; age += 1) {
        expect(getLifMaxRateByJurisdiction(age, jurisdiction)).toBe(0);
      }
    }
  });

  it("stays inside [0, 1] for every age and jurisdiction", () => {
    for (const jurisdiction of LIF_JURISDICTIONS) {
      for (const age of AGES) {
        const rate = getLifMaxRateByJurisdiction(age, jurisdiction);
        expect(Number.isFinite(rate)).toBe(true);
        expect(rate).toBeGreaterThanOrEqual(0);
        expect(rate).toBeLessThanOrEqual(1);
      }
    }
  });

  it("is non-decreasing across the full age domain", () => {
    for (const jurisdiction of LIF_JURISDICTIONS) {
      let previous = 0;
      for (const age of AGES) {
        const rate = getLifMaxRateByJurisdiction(age, jurisdiction);
        expect(rate).toBeGreaterThanOrEqual(previous - 1e-12);
        previous = rate;
      }
    }
  });

  it("maps each jurisdiction to exactly one documented schedule family", () => {
    for (const age of AGES) {
      const byFamily = new Map<string, number>();
      for (const jurisdiction of LIF_JURISDICTIONS) {
        const family = lifFamily(jurisdiction);
        const rate = getLifMaxRateByJurisdiction(age, jurisdiction);
        if (byFamily.has(family)) {
          expect(rate).toBe(byFamily.get(family));
        } else {
          byFamily.set(family, rate);
        }
      }
    }
  });

  it("applies the Quebec step and the MB/NS ceiling", () => {
    for (const age of [50, 54]) {
      expect(getLifMaxRateByJurisdiction(age, "QC")).toBe(0.06);
    }
    for (const age of [55, 60, 70, 90, 100]) {
      expect(getLifMaxRateByJurisdiction(age, "QC")).toBe(1);
    }
    for (const jurisdiction of ["MB", "NS"] as const) {
      for (const age of [50, 65, 89, 90, 100, 120]) {
        expect(getLifMaxRateByJurisdiction(age, jurisdiction)).toBeLessThanOrEqual(
          0.2,
        );
      }
    }
  });

  it("matches the statutory anchors at representative ages", () => {
    for (const jurisdiction of LIF_JURISDICTIONS) {
      const family = lifFamily(jurisdiction);
      const anchors = LIF_ANCHORS[family];
      for (const [ageText, expected] of Object.entries(anchors)) {
        const age = Number(ageText);
        expect(getLifMaxRateByJurisdiction(age, jurisdiction)).toBe(expected);
      }
    }
  });

  it("treats an unknown jurisdiction like Ontario", () => {
    for (const age of AGES) {
      expect(getLifMaxRateByJurisdiction(age, "XX")).toBe(
        getLifMaxRateByJurisdiction(age, "ON"),
      );
    }
    expect(getLifMaxRateByJurisdiction(65, "on")).toBe(
      getLifMaxRateByJurisdiction(65, "ON"),
    );
  });
});

describe("CRA minimum proof: full age domain", () => {
  it("matches the reciprocal rule through age 70 and the table from 71", () => {
    for (const age of AGES) {
      assertProofClose(
        getCraMinimumRate(age),
        referenceCraRate(age),
        `CRA minimum at ${age}`,
        "rate",
      );
    }
  });

  it("is non-decreasing and finite across the full age domain", () => {
    let previous = 0;
    for (const age of AGES) {
      const rate = getCraMinimumRate(age);
      expect(Number.isFinite(rate)).toBe(true);
      expect(rate).toBeGreaterThanOrEqual(previous - 1e-12);
      previous = rate;
    }
  });

  it("matches the statutory anchors and the age-95 cap", () => {
    const anchors: Array<[number, number]> = [
      [71, 0.0528],
      [75, 0.0582],
      [80, 0.0682],
      [85, 0.0851],
      [90, 0.1192],
      [95, 0.2],
    ];
    for (const [age, expected] of anchors) {
      expect(getCraMinimumRate(age)).toBe(expected);
    }
    expect(getCraMinimumRate(100)).toBe(0.2);
    expect(getCraMinimumRate(120)).toBe(0.2);
    expect(CRA_MINIMUM_TABLE_VERSION).toBe("2026");
  });
});

describe("LIRA unlock proof: full jurisdiction and conversion-age domain", () => {
  it("matches the documented cap at every age and jurisdiction", () => {
    const ages = [0, 49, 50, 54, 55, 64, 65, 71, 100];
    for (const jurisdiction of LIF_JURISDICTIONS) {
      for (const age of ages) {
        expect(liraUnlockCapFor(jurisdiction, age)).toBe(
          referenceLiraUnlockCap(jurisdiction, age),
        );
      }
    }
  });

  it("never exceeds the jurisdiction cap and never goes below zero", () => {
    for (const jurisdiction of LIF_JURISDICTIONS) {
      for (const age of AGES) {
        const cap = liraUnlockCapFor(jurisdiction, age);
        expect(cap).toBeGreaterThanOrEqual(0);
        expect(cap).toBeLessThanOrEqual(1);
      }
    }
  });
});
