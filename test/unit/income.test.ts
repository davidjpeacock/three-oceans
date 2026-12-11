import { describe, expect, it } from "vitest";

import {
  annualCpp,
  annualDcSalary,
  annualDesiredIncome,
  annualOas,
  annualPensionBenefit,
  annualPensionBridge,
  monthlyDebtTopUp,
} from "../../src/model/income";
import {
  account,
  baseScenario,
  pension,
} from "../fixtures/scenarios";

describe("derived annual inputs", () => {
  it("annualizes monthly CPP and OAS inputs", () => {
    const person = {
      cpp: { baseAt65: 1_000, unit: "Monthly" as const, startAge: 65 },
      oas: { baseAt65: 500, unit: "Monthly" as const, startAge: 65 },
    };
    expect(annualCpp(person)).toBe(12_000);
    expect(annualOas(person)).toBe(6_000);
  });

  it("keeps annual CPP and OAS inputs unchanged", () => {
    const person = {
      cpp: { baseAt65: 12_000, unit: "Annual" as const, startAge: 65 },
      oas: { baseAt65: 6_000, unit: "Annual" as const, startAge: 65 },
    };
    expect(annualCpp(person)).toBe(12_000);
    expect(annualOas(person)).toBe(6_000);
  });

  it("annualizes monthly pension benefits and bridges", () => {
    const entry = pension("p_1", {
      benefitAmount: 1_000,
      benefitUnit: "Monthly",
      bridgeTo65: 500,
    });
    expect(annualPensionBenefit(entry)).toBe(12_000);
    expect(annualPensionBridge(entry)).toBe(6_000);
  });

  it("annualizes the desired after-tax income", () => {
    const scenario = baseScenario({
      desiredAfterTaxIncome: 2_000,
      desiredIncomeUnit: "Monthly",
    });
    expect(annualDesiredIncome(scenario.assumptions)).toBe(24_000);
  });

  it("annualizes a per-pay-period DC salary", () => {
    const entry = account("a_dc", "DC", {
      pensionableEarnings: 2_000,
      salaryFrequency: "BiWeekly",
    });
    if (entry.type !== "DC") throw new Error("missing DC account");
    expect(annualDcSalary(entry)).toBe(52_000);
  });

  it("converts a per-payment debt top-up to its monthly equivalent", () => {
    const scenario = baseScenario({
      debts: { topUpAmount: 100, topUpFrequency: "BiWeekly" },
    });
    expect(monthlyDebtTopUp(scenario.debts)).toBeCloseTo(
      216.666_666_666_7,
      9,
    );
  });
});
