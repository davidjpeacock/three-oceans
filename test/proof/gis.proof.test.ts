import { describe, expect, it } from "vitest";

import type { Scenario } from "../../src/schema/scenario";
import { buildCapacityReport } from "../../src/model/capacity";
import { inflationFactorForYear } from "../../src/model/dates";
import { GIS_2026 } from "../../src/model/tax-config";
import { account, baseScenario, buildModel } from "../fixtures/scenarios";

function singleGisScenario(): Scenario {
  return baseScenario({
    birthDate: "1960-06-15",
    planStartAge: 65,
    planEndAge: 90,
    desiredAfterTaxIncome: 25_000,
    desiredIncomeUnit: "Annual",
    inflationRate: 0.02,
    cpp: { baseAt65: 6_000, unit: "Annual" as const, startAge: 65 },
    oas: { baseAt65: 8_000, unit: "Annual" as const, startAge: 65 },
    accounts: [
      account("a_tfsa", "TFSA", {
        startBalance: 250_000,
        annualReturn: 0.03,
      }),
    ],
  });
}

function coupleGisScenario(): Scenario {
  const base = baseScenario({
    birthDate: "1956-06-15",
    planStartAge: 65,
    planEndAge: 90,
    desiredAfterTaxIncome: 40_000,
    desiredIncomeUnit: "Annual",
    inflationRate: 0.02,
    cpp: { baseAt65: 6_000, unit: "Annual" as const, startAge: 65 },
    oas: { baseAt65: 8_000, unit: "Annual" as const, startAge: 65 },
    accounts: [
      account("a_tfsa_1", "TFSA", {
        startBalance: 300_000,
        annualReturn: 0.03,
      }),
    ],
  });
  const first = base.household.persons[0]!;
  const second = {
    ...first,
    id: "person_2",
    cpp: { baseAt65: 5_000, unit: "Annual" as const, startAge: 65 },
    oas: { baseAt65: 7_000, unit: "Annual" as const, startAge: 65 },
  };
  return {
    ...base,
    household: {
      ...base.household,
      survivor: {
        spendingPercent: 0.7,
        cppSurvivorPercent: 0,
      },
      persons: [first, second],
    },
    accounts: [
      ...base.accounts,
      account("a_tfsa_2", "TFSA", {
        owner: "person_2",
        startBalance: 200_000,
        annualReturn: 0.03,
      }),
    ],
  };
}

function survivorResetScenario(): Scenario {
  const base = baseScenario({
    birthDate: "1956-06-15",
    planStartAge: 65,
    planEndAge: 80,
    desiredAfterTaxIncome: 30_000,
    desiredIncomeUnit: "Annual",
    inflationRate: 0.02,
    cpp: { baseAt65: 0, unit: "Annual" as const, startAge: 65 },
    oas: { baseAt65: 8_000, unit: "Annual" as const, startAge: 65 },
    accounts: [
      account("a_tfsa_1", "TFSA", {
        startBalance: 300_000,
        annualReturn: 0.03,
      }),
    ],
  });
  const first = base.household.persons[0]!;
  const second = {
    ...first,
    id: "person_2",
    planEndAge: 95,
    cpp: { baseAt65: 0, unit: "Annual" as const, startAge: 65 },
    oas: { baseAt65: 8_000, unit: "Annual" as const, startAge: 65 },
  };
  return {
    ...base,
    household: {
      ...base.household,
      survivor: {
        spendingPercent: 0.7,
        cppSurvivorPercent: 0,
      },
      persons: [first, second],
    },
    accounts: [
      ...base.accounts,
      account("a_tfsa_2", "TFSA", {
        owner: "person_2",
        startBalance: 300_000,
        annualReturn: 0.03,
      }),
    ],
  };
}

function targetMet(scenario: Scenario): boolean {
  const model = buildModel(scenario);
  return model.drawdown.rows.every((row) => {
    const net = row.values["series.netIncome"] as number;
    const target = row.values["series.targetNet"] as number;
    return net >= target - 0.5;
  });
}

describe("GIS proof", () => {
  it("pays non-taxable GIS to a single person and keeps the target met", () => {
    const model = buildModel(singleGisScenario());
    const first = model.drawdown.rows[0];
    expect(first).toBeDefined();
    if (!first) return;

    const gis = first.values["gov.gis"] as number;
    const cpp = first.values["gov.cpp"] as number;
    const oas = first.values["gov.oas"] as number;
    expect(gis).toBeGreaterThan(0);
    expect(first.values["series.government"]).toBeCloseTo(
      cpp + oas + gis,
      6,
    );
    expect(first.values["gov.total"]).toBeCloseTo(cpp + oas + gis, 6);
    expect(first.values["summary.netIncome"]).toBeCloseTo(
      (first.values["summary.totalGross"] as number) -
        (first.values["summary.tax"] as number),
      6,
    );
    expect(first.values["series.tfsaDraw"]).toBeGreaterThan(0);
    expect(targetMet(singleGisScenario())).toBe(true);
  });

  it("pays a couple both-OAS benefit and sums per-person net income", () => {
    const model = buildModel(coupleGisScenario());
    const row = model.drawdown.rows[0];
    expect(row).toBeDefined();
    if (!row) return;

    expect(row.values["gov.gis"]).toBeGreaterThan(0);
    expect(
      (row.values["person.1.netIncome"] as number) +
        (row.values["person.2.netIncome"] as number),
    ).toBeCloseTo(row.values["series.netIncome"] as number, 6);
    expect(targetMet(coupleGisScenario())).toBe(true);
  });

  it("resets GIS to the single rate after the first death", () => {
    const scenario = survivorResetScenario();
    const model = buildModel(scenario);
    const death = model.drawdown.survivorStartCalendarYear;
    expect(death).not.toBeNull();
    if (death === null) return;

    const first = model.drawdown.rows[0];
    const survivor = model.drawdown.rows.find(
      (row) => row.values["timeline.year"] === death,
    );
    expect(first).toBeDefined();
    expect(survivor).toBeDefined();
    if (!first || !survivor) return;

    const firstFactor = inflationFactorForYear(
      scenario.assumptions.inflationRate,
      first.values["timeline.year"] as number,
      2026,
    );
    const survivorFactor = inflationFactorForYear(
      scenario.assumptions.inflationRate,
      survivor.values["timeline.year"] as number,
      2026,
    );
    expect(first.values["gov.gis"]).toBeCloseTo(
      GIS_2026.coupleBothOas.maxMonthlyEach * 12 * firstFactor * 2,
      6,
    );
    expect(survivor.values["gov.gis"]).toBeCloseTo(
      GIS_2026.single.maxMonthly * 12 * survivorFactor,
      6,
    );
    expect(survivor.values["person.1.netIncome"]).toBe(0);
    expect(targetMet(survivorResetScenario())).toBe(true);
  });

  it("keeps a low-income capacity report solvable with GIS", () => {
    const report = buildCapacityReport(singleGisScenario(), "2026-01-15");
    expect(report).not.toBeNull();
    if (!report) return;
    expect(report.meetsTarget).toBe(true);
    expect(report.shortfalls).toEqual([]);
    expect(report.sustainableIncome).toBeGreaterThanOrEqual(
      report.targetIncome,
    );
  });
});
