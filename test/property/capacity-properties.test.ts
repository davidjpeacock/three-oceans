import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  buildCapacityReport,
  CAPACITY_SOLVER,
  type CapacityReport,
} from "../../src/model/capacity";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Scenario } from "../../src/schema/scenario";
import { runProperty } from "./property-helpers";

const TODAY = "2026-01-15";

type CapacityInput = {
  rrspBalance: number;
  tfsaBalance: number;
  contribution: number;
  rrspReturn: number;
  tfsaReturn: number;
  target: number;
  inflation: number;
  years: number;
};

function scenarioFor(input: CapacityInput): Scenario {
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
          planEndAge: 65 + input.years,
        },
      ],
    },
    assumptions: {
      ...base.assumptions,
      horizon: { length: 25, unit: "Years" },
      desiredAfterTaxIncome: input.target,
      inflationRate: input.inflation,
    },
    accounts: [
      {
        id: "a_rrsp",
        owner: "person_1",
        name: "Personal RRSP",
        type: "RRSP",
        startBalance: input.rrspBalance,
        monthlyContribution: input.contribution,
        annualReturn: input.rrspReturn,
      },
      {
        id: "a_tfsa",
        owner: "person_1",
        name: "Retirement TFSA",
        type: "TFSA",
        retirement: true,
        startBalance: input.tfsaBalance,
        monthlyContribution: 0,
        annualReturn: input.tfsaReturn,
      },
    ],
  };
}

const finite = (value: number): boolean => Number.isFinite(value);

function assertReportInvariants(
  report: CapacityReport,
  input: CapacityInput,
): void {
  const values = [
    report.sustainableIncome,
    report.targetGap,
    report.endingBalance,
    report.contributions.currentMonthly,
    report.contributions.requiredMonthly,
    report.contributions.extraMonthly,
    report.returns.requiredDelta,
  ];
  values.forEach((value) => expect(finite(value)).toBe(true));

  expect(report.sustainableIncome).toBeGreaterThanOrEqual(0);
  expect(report.endingBalance).toBeGreaterThanOrEqual(0);
  expect(report.hasTarget).toBe(input.target > 0);
  expect(report.meetsTarget).toBe(report.shortfalls.length === 0);
  expect(report.firstShortfall).toEqual(report.shortfalls[0] ?? null);
  expect(report.contributions.extraMonthly).toBeGreaterThanOrEqual(0);
  expect(report.contributions.requiredMonthly).toBeGreaterThanOrEqual(0);
  expect(report.returns.requiredDelta).toBeGreaterThanOrEqual(0);
  expect(report.returns.requiredDelta).toBeLessThanOrEqual(
    CAPACITY_SOLVER.returnDeltaCap + 1e-12,
  );

  const years = report.shortfalls.map((entry) => entry.year);
  expect([...years].sort((left, right) => left - right)).toEqual(years);

  if (!report.hasTarget) {
    expect(report.shortfalls).toEqual([]);
    expect(report.targetGap).toBe(0);
  }

  if (report.meetsTarget) {
    expect(report.contributions.extraMonthly).toBe(0);
    expect(report.returns.requiredDelta).toBe(0);
  }

  if (report.contributions.reachable && report.shortfalls.length > 0) {
    expect(report.contributions.requiredMonthly).toBeGreaterThanOrEqual(
      report.contributions.currentMonthly,
    );
  }
}

describe("capacity properties", () => {
  const input = fc.record({
    rrspBalance: fc.double({
      min: 0,
      max: 1_500_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    tfsaBalance: fc.double({
      min: 0,
      max: 1_000_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    contribution: fc.double({
      min: 0,
      max: 3_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    rrspReturn: fc.double({
      min: -0.05,
      max: 0.12,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    tfsaReturn: fc.double({
      min: -0.05,
      max: 0.12,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    target: fc.double({
      min: 0,
      max: 150_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    inflation: fc.double({
      min: -0.02,
      max: 0.06,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    years: fc.integer({ min: 5, max: 30 }),
  });

  it("returns finite, consistent figures and is deterministic", () => {
    runProperty(
      fc.property(input, (generated) => {
        const scenario = scenarioFor(generated);
        const report = buildCapacityReport(scenario, TODAY);
        expect(report).not.toBeNull();
        if (!report) throw new Error("missing report");

        assertReportInvariants(report, generated);

        const second = buildCapacityReport(scenario, TODAY);
        expect(second).toEqual(report);
      }),
      { numRuns: 40 },
    );
  });

  it("never loses capacity when contributions rise", () => {
    runProperty(
      fc.property(
        input,
        fc.double({
          min: 0,
          max: 2_000,
          noNaN: true,
          noDefaultInfinity: true,
        }),
        (generated, extra) => {
          const lower = buildCapacityReport(
            scenarioFor(generated),
            TODAY,
          );
          const higher = buildCapacityReport(
            scenarioFor({
              ...generated,
              contribution: generated.contribution + extra,
            }),
            TODAY,
          );
          expect(lower).not.toBeNull();
          expect(higher).not.toBeNull();
          if (!lower || !higher) return;

          expect(higher.sustainableIncome).toBeGreaterThanOrEqual(
            lower.sustainableIncome - CAPACITY_SOLVER.moneyPrecision,
          );
        },
      ),
      { numRuns: 20 },
    );
  });
});
