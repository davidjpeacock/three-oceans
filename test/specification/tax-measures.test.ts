import { describe, expect, it } from "vitest";

import { computeGis } from "../../src/model/gis";
import {
  computeHouseholdTax,
  solveHouseholdGrossNeededForNet,
} from "../../src/model/household-tax";
import {
  computeCanadianTaxAndClawback,
  solveGrossNeededForNet,
} from "../../src/model/tax";
import { GIS_2026 } from "../../src/model/tax-config";

const BASE = {
  oasReceived: 10_000,
  inflationFactor: 1,
  provinceCode: "ON",
  age: 70,
};

function taxAt(netWorldIncome: number, oasNetWorldIncome?: number): number {
  return computeCanadianTaxAndClawback({
    ...BASE,
    netWorldIncome,
    ...(oasNetWorldIncome === undefined ? {} : { oasNetWorldIncome }),
  });
}

describe("tax measures foundation", () => {
  it("uses the OAS measure for the clawback without changing the tax base", () => {
    const belowThreshold = taxAt(120_000, 95_323);
    const atThreshold = taxAt(120_000, 90_000);
    const overThreshold = taxAt(120_000, 120_000);
    expect(atThreshold).toBe(belowThreshold);
    expect(overThreshold).toBeGreaterThan(belowThreshold);
  });

  it("uses the GIS measure before removing OAS", () => {
    const excluded = computeGis(
      [
        {
          id: "p1",
          age: 70,
          oasReceived: 10_000,
          netWorldIncome: 120_000,
          gisNetWorldIncome: 0,
        },
      ],
      1,
    );
    const included = computeGis(
      [
        {
          id: "p1",
          age: 70,
          oasReceived: 10_000,
          netWorldIncome: 120_000,
          gisNetWorldIncome: 120_000,
        },
      ],
      1,
    );
    expect(excluded.total).toBe(GIS_2026.single.maxMonthly * 12);
    expect(included.total).toBe(0);
  });

  it("counts non-taxable income in household net income but not tax", () => {
    const person = {
      id: "p1",
      age: 70,
      netWorldIncome: 20_000,
      oasReceived: 0,
      eligiblePensionIncome: 0,
    };
    const without = computeHouseholdTax({
      persons: [person],
      inflationFactor: 1,
      provinceCode: "ON",
    });
    const withSupport = computeHouseholdTax({
      persons: [{ ...person, nonTaxableIncome: 5_000 }],
      inflationFactor: 1,
      provinceCode: "ON",
    });
    expect(withSupport.totalTax).toBe(without.totalTax);
    expect(withSupport.totalNetIncome).toBe(without.totalNetIncome + 5_000);
  });

  it("passes separate OAS and GIS measures through household tax", () => {
    const result = computeHouseholdTax({
      persons: [
        {
          id: "p1",
          age: 70,
          netWorldIncome: 120_000,
          oasNetWorldIncome: 90_000,
          gisNetWorldIncome: 0,
          oasReceived: 10_000,
          eligiblePensionIncome: 0,
        },
      ],
      inflationFactor: 1,
      provinceCode: "ON",
      includeGis: true,
    });
    expect(result.totalTax).toBe(taxAt(120_000, 90_000));
    expect(result.totalGis).toBe(GIS_2026.single.maxMonthly * 12);
  });

  it("solves a withdrawal with a taxable share and non-taxable baseline", () => {
    const baseTax = taxAt(120_000, 120_000);
    const currentNet = 120_000 - baseTax;
    const target = currentNet + 10_000;
    const full = solveGrossNeededForNet(
      120_000,
      BASE.oasReceived,
      target,
      0,
      1,
      "ON",
      70,
    );
    const exempt = solveGrossNeededForNet(
      120_000,
      BASE.oasReceived,
      target,
      0,
      1,
      "ON",
      70,
      0,
      undefined,
      { taxableShare: 0, oasShare: 0, gisShare: 0 },
    );
    const withNonTaxable = solveGrossNeededForNet(
      120_000,
      BASE.oasReceived,
      target,
      0,
      1,
      "ON",
      70,
      0,
      undefined,
      { nonTaxableIncome: 5_000 },
    );
    expect(full).toBeGreaterThan(10_000);
    expect(exempt).toBeCloseTo(10_000, 4);
    expect(withNonTaxable).toBeLessThan(full);
    expect(withNonTaxable).toBeGreaterThan(5_000);
  });

  it("solves a household withdrawal with shares and non-taxable income", () => {
    const person = {
      id: "p1",
      age: 70,
      netWorldIncome: 120_000,
      oasReceived: 0,
      eligiblePensionIncome: 0,
    };
    const current = computeHouseholdTax({
      persons: [person],
      inflationFactor: 1,
      provinceCode: "ON",
    });
    const target = current.totalNetIncome + 10_000;
    const full = solveHouseholdGrossNeededForNet({
      persons: [person],
      targetNet: target,
      taxFreeNet: 0,
      ownerId: "p1",
      availableRoom: 100_000,
      inflationFactor: 1,
      provinceCode: "ON",
      eligibleWithdrawal: false,
    });
    const exempt = solveHouseholdGrossNeededForNet({
      persons: [person],
      targetNet: target,
      taxFreeNet: 0,
      ownerId: "p1",
      availableRoom: 100_000,
      inflationFactor: 1,
      provinceCode: "ON",
      eligibleWithdrawal: false,
      withdrawalShares: {
        taxableShare: 0,
        oasShare: 0,
        gisShare: 0,
      },
    });
    const withSupport = solveHouseholdGrossNeededForNet({
      persons: [{ ...person, nonTaxableIncome: 5_000 }],
      targetNet: target,
      taxFreeNet: 0,
      ownerId: "p1",
      availableRoom: 100_000,
      inflationFactor: 1,
      provinceCode: "ON",
      eligibleWithdrawal: false,
    });
    expect(full).toBeGreaterThan(10_000);
    expect(exempt).toBeCloseTo(10_000, 4);
    expect(withSupport).toBeLessThan(full);
  });
});
