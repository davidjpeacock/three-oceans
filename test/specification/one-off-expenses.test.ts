import { describe, expect, it } from "vitest";

import { buildCapacityReport } from "../../src/model/capacity";
import { validateDatedFlows } from "../../src/model/dated-flows";
import { buildDrawdown } from "../../src/model/drawdown";
import { inflationFactorForYear } from "../../src/model/dates";
import { buildProjection } from "../../src/model/projection";
import { createEmptyScenario } from "../../src/schema/defaults";
import type {
  Account,
  OneOffExpense,
  Scenario,
} from "../../src/schema/scenario";

const TODAY = "2026-01-15";
const INFLATION = 0.02;

function account(): Account {
  return {
    id: "a_1",
    owner: "person_1",
    name: "Portfolio",
    vehicle: "VEQT",
    type: "RRSP",
    startBalance: 1_000_000,
    contributionAmount: 0,
    contributionFrequency: "Monthly",
    annualReturn: 0.04,
  };
}

function scenario(expenses: OneOffExpense[] = []): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  return {
    ...base,
    household: {
      ...base.household,
      persons: [
        {
          ...base.household.persons[0]!,
          planStartAge: 65,
          planEndAge: 95,
          rrspConversionAge: 71,
        },
      ],
    },
    assumptions: {
      ...base.assumptions,
      inflationRate: INFLATION,
      horizon: { length: 10, unit: "Years" },
      desiredAfterTaxIncome: 40_000,
      desiredIncomeUnit: "Annual",
    },
    accounts: [account()],
    oneOffExpenses: expenses,
  };
}

function drawdown(input: Scenario) {
  const projection = buildProjection(input, TODAY);
  return buildDrawdown(input, TODAY, projection);
}

function targetFor(input: Scenario, year: number): number {
  const row = drawdown(input).rows.find(
    (entry) => entry.values["timeline.year"] === year,
  );
  return Number(row?.values["series.targetNet"] ?? 0);
}

function expense(id: string, date: string, amount: number): OneOffExpense {
  return { id, date, amount };
}

describe("one-off retirement expenses", () => {
  it("adds the indexed amount to its containing drawdown year only", () => {
    const base = scenario();
    const withExpense = scenario([expense("x_1", "2040-06-15", 10_000)]);
    const factor = inflationFactorForYear(INFLATION, 2040, 2026);

    expect(targetFor(withExpense, 2040) - targetFor(base, 2040)).toBeCloseTo(
      10_000 * factor,
      6,
    );
    expect(targetFor(withExpense, 2039)).toBeCloseTo(
      targetFor(base, 2039),
      6,
    );
    expect(targetFor(withExpense, 2041)).toBeCloseTo(
      targetFor(base, 2041),
      6,
    );
  });

  it("applies a year-boundary expense to the year that contains its date", () => {
    const december = scenario([expense("x_1", "2040-12-31", 10_000)]);
    const january = scenario([expense("x_1", "2041-01-01", 10_000)]);
    const base = scenario();

    expect(targetFor(december, 2040)).toBeGreaterThan(
      targetFor(base, 2040),
    );
    expect(targetFor(december, 2041)).toBeCloseTo(targetFor(base, 2041), 6);
    expect(targetFor(january, 2040)).toBeCloseTo(targetFor(base, 2040), 6);
    expect(targetFor(january, 2041)).toBeGreaterThan(
      targetFor(base, 2041),
    );
  });

  it("warns and ignores an expense outside the drawdown years", () => {
    const before = scenario([expense("x_1", "2030-06-15", 10_000)]);
    const problems = validateDatedFlows(before, TODAY);
    expect(problems.map((problem) => problem.code)).toContain(
      "expenseOutsideDrawdown",
    );
    expect(targetFor(before, 2040)).toBeCloseTo(
      targetFor(scenario(), 2040),
      6,
    );
  });

  it("ignores a zero amount without warning", () => {
    const zero = scenario([expense("x_1", "2040-06-15", 0)]);
    expect(validateDatedFlows(zero, TODAY)).toEqual([]);
    expect(targetFor(zero, 2040)).toBeCloseTo(
      targetFor(scenario(), 2040),
      6,
    );
  });

  it("exposes the one-off expense as the cause of a capacity shortfall", () => {
    const input = {
      ...scenario([expense("x_1", "2040-06-15", 250_000)]),
      accounts: [{ ...account(), startBalance: 300_000 }],
    };
    const report = buildCapacityReport(input, TODAY);
    const shortfall = report?.shortfalls.find(
      (entry) => entry.year === 2040,
    );
    expect(shortfall?.oneOffExpense).toBe(250_000);
    expect(report?.targetGap).toBeGreaterThan(0);
  });
});
