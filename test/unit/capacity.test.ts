import { describe, expect, it } from "vitest";

import { buildCapacityReport } from "../../src/model/capacity";
import { createEmptyScenario } from "../../src/schema/defaults";
import { SAMPLE_SCENARIOS } from "../../src/schema/samples";
import type { Scenario } from "../../src/schema/scenario";

const TODAY = "2026-12-03";

function sample(name: string): Scenario {
  const found = SAMPLE_SCENARIOS.find((entry) => entry.name === name);
  if (!found) throw new Error(`missing sample: ${name}`);
  return found.scenario;
}

function baseScenario(overrides: {
  target?: number;
  accounts?: Scenario["accounts"];
  pensions?: Scenario["pensions"];
}): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T12:00:00-05:00",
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
          planEndAge: 75,
          cpp: { ...base.household.persons[0]!.cpp, baseAt65: 0 },
          oas: { ...base.household.persons[0]!.oas, baseAt65: 0 },
        },
      ],
    },
    assumptions: {
      ...base.assumptions,
      inflationRate: 0.02,
      desiredAfterTaxIncome: overrides.target ?? 0,
      desiredIncomeUnit: "Annual",
    },
    accounts: overrides.accounts ?? [],
    pensions: overrides.pensions ?? [],
  };
}

const tfsa = (
  balance: number,
  contributionAmount: number,
  annualReturn = 0.04,
): Scenario["accounts"][number] => ({
  id: "a_tfsa",
  owner: "person_1",
  name: "Retirement TFSA",
  type: "TFSA",
  retirement: true,
  startBalance: balance,
  contributionAmount,
  contributionFrequency: "Monthly",
  annualReturn,
});

describe("capacity report", () => {
  it("returns null when the plan has no drawdown", () => {
    expect(buildCapacityReport(sample("Debt payoff only"), TODAY)).toBe(null);

    const projectionOnly = baseScenario({
      accounts: [
        {
          id: "a_nonreg",
          owner: "person_1",
          name: "Taxable",
          type: "Non-Registered",
          startBalance: 250_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0.05,
        },
      ],
    });
    expect(buildCapacityReport(projectionOnly, TODAY)).toBeNull();
  });

  it("excludes employer DC contributions from the user's contribution total", () => {
    const report = buildCapacityReport(
      baseScenario({
        target: 60_000,
        accounts: [
          {
            id: "a_dc",
            owner: "person_1",
            name: "Workplace DC",
            type: "DC",
            salaryFrequency: "Annual",
            conversion: "LIF",
            startBalance: 100_000,
            contributionAmount: 100,
            contributionFrequency: "Monthly",
            employerContributionAmount: 1_000,
            annualReturn: 0.05,
          },
        ],
      }),
      TODAY,
    );
    expect(report).not.toBeNull();
    expect(report?.contributions.currentMonthly).toBe(100);
  });

  it("counts only eligible accounts in the contribution total", () => {
    const report = buildCapacityReport(
      baseScenario({
        target: 60_000,
        accounts: [
          tfsa(100_000, 100),
          {
            id: "a_lira",
            owner: "person_1",
            name: "Locked pension",
            type: "LIRA",
            startBalance: 200_000,
            annualReturn: 0.04,
          },
        ],
      }),
      TODAY,
    );
    expect(report).not.toBeNull();
    expect(report?.contributions.currentMonthly).toBe(100);
  });

  it("applies the return delta to the post-retirement leg", () => {
    const base = baseScenario({
      target: 30_000,
      accounts: [
        {
          id: "a_rrsp",
          owner: "person_1",
          name: "RRSP",
          type: "RRSP",
          startBalance: 500_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0.05,
          retirementAllocation: {
            share: 1,
            annualReturn: 0,
            vehicle: "Bond",
          },
        },
      ],
    });
    const scenario: Scenario = {
      ...base,
      household: {
        ...base.household,
        persons: [
          {
            ...base.household.persons[0]!,
            planStartAge: 55,
            planEndAge: 80,
          },
        ],
      },
    };

    const report = buildCapacityReport(scenario, TODAY);
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");
    expect(report.returns.reachable).toBe(true);
    expect(report.returns.requiredDelta).toBeGreaterThan(0);
    expect(report.returns.requiredDelta).toBeLessThanOrEqual(0.1);
  });

  it("uses the monthly equivalent of a non-monthly contribution", () => {
    const report = buildCapacityReport(
      baseScenario({
        target: 60_000,
        accounts: [
          {
            id: "a_tfsa",
            owner: "person_1",
            name: "TFSA",
            type: "TFSA",
            retirement: true,
            startBalance: 100_000,
            contributionAmount: 500,
            contributionFrequency: "BiWeekly",
            annualReturn: 0.05,
          },
        ],
      }),
      TODAY,
    );
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");

    expect(report.contributions.currentMonthly).toBeCloseTo(
      1_083.333_333_333_3,
      9,
    );
    expect(report.contributions.requiredMonthly).toBeGreaterThanOrEqual(
      report.contributions.currentMonthly,
    );
    expect(report.contributions.extraMonthly).toBeGreaterThan(0);
  });

  it("uses derived employee dollars and scales the percentage basis", () => {
    const report = buildCapacityReport(
      baseScenario({
        target: 60_000,
        accounts: [
          {
            id: "a_dc",
            owner: "person_1",
            name: "Workplace DC",
            type: "DC",
            salaryFrequency: "Annual",
            conversion: "LIF",
            startBalance: 150_000,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            employerContributionAmount: 0,
            pensionableEarnings: 100_000,
            contributionBasis: "Percent",
            employeeContributionPercent: 0.05,
            employerContributionPercent: 0.04,
            annualReturn: 0.05,
          },
        ],
      }),
      TODAY,
    );
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");

    expect(report.contributions.currentMonthly).toBeCloseTo(5_000 / 12, 9);
    expect(report.contributions.hasContributions).toBe(true);
    expect(report.meetsTarget).toBe(false);
    expect(report.contributions.reachable).toBe(true);
    expect(report.contributions.extraMonthly).toBeGreaterThan(0);
  });

  it("reports a met target with no solves needed", () => {
    const report = buildCapacityReport(sample("Public-sector pension"), TODAY);
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");

    expect(report.hasTarget).toBe(true);
    expect(report.meetsTarget).toBe(true);
    expect(report.shortfalls).toEqual([]);
    expect(report.firstShortfall).toBeNull();
    expect(report.sustainableIncome).toBeGreaterThan(report.targetIncome);
    expect(report.targetGap).toBeLessThan(0);
    expect(report.contributions.extraMonthly).toBe(0);
    expect(report.returns.requiredDelta).toBe(0);
    expect(report.endingBalance).toBeGreaterThan(0);
  });

  it("reports the debt-funded phase for a mortgage that outlives retirement", () => {
    const report = buildCapacityReport(
      sample("Retiring with a mortgage"),
      TODAY,
    );
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");

    expect(report.hasTarget).toBe(true);
    expect(report.hasDebtTarget).toBe(true);
    expect(report.debtTargetEndYear).not.toBeNull();
    expect(report.debtTargetEndsAtPlanEnd).toBe(false);
    expect(report.sustainableIncome).toBeGreaterThan(0);
  });

  it("reports no debt phase for a plan without a drawdown debt", () => {
    const report = buildCapacityReport(sample("Public-sector pension"), TODAY);
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");

    expect(report.hasDebtTarget).toBe(false);
    expect(report.debtTargetEndYear).toBeNull();
    expect(report.debtTargetEndsAtPlanEnd).toBe(false);
  });

  it("reports capacity for an already-retired plan", () => {
    const report = buildCapacityReport(sample("Already retired"), TODAY);
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");

    expect(report.hasTarget).toBe(true);
    expect(report.targetIncome).toBeGreaterThan(0);
    expect(report.sustainableIncome).toBeGreaterThanOrEqual(0);
    expect(report.endingBalance).toBeGreaterThanOrEqual(0);
  });

  it("reports every shortfall year for a plan that runs short", () => {
    const report = buildCapacityReport(
      sample("LIRA across a job change"),
      TODAY,
    );
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");

    expect(report.meetsTarget).toBe(false);
    expect(report.shortfalls.length).toBeGreaterThan(0);
    expect(report.firstShortfall).toEqual(report.shortfalls[0]);
    expect(report.firstShortfall?.age).toBeGreaterThanOrEqual(65);
    expect(report.sustainableIncome).toBeLessThan(report.targetIncome);
    expect(report.targetGap).toBeGreaterThan(0);
    expect(report.contributions.reachable).toBe(true);
    expect(report.contributions.extraMonthly).toBeGreaterThan(0);
    expect(report.returns.reachable).toBe(true);
    expect(report.returns.requiredDelta).toBeGreaterThan(0);
    expect(report.returns.requiredDelta).toBeLessThanOrEqual(0.1);
  });

  it("still reports capacity when no target is set", () => {
    const report = buildCapacityReport(
      baseScenario({ accounts: [tfsa(600_000, 0)] }),
      TODAY,
    );
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");

    expect(report.hasTarget).toBe(false);
    expect(report.targetIncome).toBe(0);
    expect(report.shortfalls).toEqual([]);
    expect(report.meetsTarget).toBe(true);
    expect(report.sustainableIncome).toBeGreaterThan(0);
  });

  it("falls back when contributions cannot be scaled", () => {
    const report = buildCapacityReport(
      baseScenario({
        target: 400_000,
        accounts: [tfsa(50_000, 0)],
      }),
      TODAY,
    );
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");

    expect(report.meetsTarget).toBe(false);
    expect(report.contributions.hasContributions).toBe(false);
    expect(report.contributions.reachable).toBe(false);
  });

  it("falls back when contributions and returns reach their limits", () => {
    const report = buildCapacityReport(
      baseScenario({
        target: 400_000,
        accounts: [tfsa(50_000, 100)],
      }),
      TODAY,
    );
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");

    expect(report.meetsTarget).toBe(false);
    expect(report.contributions.hasContributions).toBe(true);
    expect(report.contributions.reachable).toBe(false);
    expect(report.returns.hasReturns).toBe(true);
    expect(report.returns.reachable).toBe(false);
  });

  it("reports a DB-only plan without contribution or return solves", () => {
    const report = buildCapacityReport(
      baseScenario({
        target: 30_000,
        pensions: [
          {
            id: "p_db",
            owner: "person_1",
            name: "DB pension",
            startAge: 65,
            benefitAmount: 24_000,
            benefitUnit: "Annual",
            bridgeTo65: 0,
            indexingShare: 1,
            survivorPercent: 1,
          },
        ],
      }),
      TODAY,
    );
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");

    expect(report.contributions.hasContributions).toBe(false);
    expect(report.contributions.reachable).toBe(false);
    expect(report.returns.hasReturns).toBe(false);
    expect(report.returns.reachable).toBe(false);
    expect(report.sustainableIncome).toBeGreaterThan(0);
  });
});
