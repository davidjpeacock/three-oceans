import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  buildCapacityReport,
  CAPACITY_SOLVER,
  type CapacityReport,
} from "../../src/model/capacity";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Scenario } from "../../src/schema/scenario";
import { account, householdScenario } from "../fixtures/scenarios";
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
      desiredIncomeUnit: "Annual",
      inflationRate: input.inflation,
    },
    accounts: [
      {
        id: "a_rrsp",
        owner: "person_1",
        name: "Personal RRSP",
        type: "RRSP",
        startBalance: input.rrspBalance,
        contributionAmount: input.contribution,
        contributionFrequency: "Monthly",
        annualReturn: input.rrspReturn,
      },
      {
        id: "a_tfsa",
        owner: "person_1",
        name: "Retirement TFSA",
        type: "TFSA",
        retirement: true,
        startBalance: input.tfsaBalance,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: input.tfsaReturn,
      },
    ],
  };
}

type HouseholdCapacityInput = {
  primaryRrsp: number;
  primaryTfsa: number;
  partnerRrsp: number;
  partnerTfsa: number;
  primaryOas: number;
  partnerOas: number;
  target: number;
  inflation: number;
  years: number;
};

function householdScenarioFor(input: HouseholdCapacityInput): Scenario {
  const endAge = 65 + input.years;
  return householdScenario({
    birthDate: "1970-06-15",
    planStartAge: 65,
    planEndAge: endAge,
    desiredAfterTaxIncome: input.target,
    desiredIncomeUnit: "Annual",
    inflationRate: input.inflation,
    oas: { baseAt65: input.primaryOas, startAge: 65 },
    accounts: [
      account("a_primary_rrsp", "RRSP", {
        owner: "person_1",
        startBalance: input.primaryRrsp,
        annualReturn: 0.04,
      }),
      account("a_primary_tfsa", "TFSA", {
        owner: "person_1",
        startBalance: input.primaryTfsa,
        annualReturn: 0.04,
      }),
      account("a_partner_rrsp", "RRSP", {
        owner: "person_2",
        startBalance: input.partnerRrsp,
        annualReturn: 0.04,
      }),
      account("a_partner_tfsa", "TFSA", {
        owner: "person_2",
        startBalance: input.partnerTfsa,
        annualReturn: 0.04,
      }),
    ],
    partner: {
      planStartAge: 65,
      planEndAge: endAge - 1,
      oas: { baseAt65: input.partnerOas, unit: "Annual", startAge: 65 },
    },
    survivor: { spendingPercent: 0.7, cppSurvivorPercent: 0.6 },
    pensionSplit: null,
  });
}

const finite = (value: number): boolean => Number.isFinite(value);

function assertReportInvariants(
  report: CapacityReport,
  target: number,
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
  expect(report.hasTarget).toBe(target > 0);
  expect(report.meetsTarget).toBe(report.shortfalls.length === 0);
  expect(report.firstShortfall).toEqual(report.shortfalls[0] ?? null);
  expect(report.targetGap).toBeCloseTo(
    report.hasTarget ? target - report.sustainableIncome : 0,
    6,
  );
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

        assertReportInvariants(report, generated.target);

        const second = buildCapacityReport(scenario, TODAY);
        expect(second).toEqual(report);
      }),
      { numRuns: 40 },
    );
  });

  const householdInput = fc.record({
    primaryRrsp: fc.double({
      min: 0,
      max: 1_500_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    primaryTfsa: fc.double({
      min: 0,
      max: 800_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    partnerRrsp: fc.double({
      min: 0,
      max: 1_000_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    partnerTfsa: fc.double({
      min: 0,
      max: 600_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    primaryOas: fc.double({
      min: 0,
      max: 12_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    partnerOas: fc.double({
      min: 0,
      max: 12_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    target: fc.double({
      min: 10_000,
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
    years: fc.integer({ min: 10, max: 30 }),
  });

  it("keeps the household sustainable income feasible with GIS", () => {
    runProperty(
      fc.property(householdInput, (generated) => {
        const scenario = householdScenarioFor(generated);
        const report = buildCapacityReport(scenario, TODAY);
        expect(report).not.toBeNull();
        if (!report) throw new Error("missing household report");
        assertReportInvariants(report, generated.target);
        if (report.sustainableIncome <= 0) return;

        const boundary = buildCapacityReport(
          {
            ...scenario,
            assumptions: {
              ...scenario.assumptions,
              desiredAfterTaxIncome: report.sustainableIncome,
              desiredIncomeUnit: "Annual",
            },
          },
          TODAY,
        );
        expect(boundary).not.toBeNull();
        if (!boundary) throw new Error("missing boundary report");
        assertReportInvariants(boundary, report.sustainableIncome);
        expect(boundary.meetsTarget).toBe(true);
      }),
      { numRuns: 20 },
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
