import { describe, expect, it } from "vitest";

import { accountContributionFlows } from "../../src/model/contributions";
import { buildProjection } from "../../src/model/projection";
import {
  PAYMENT_FREQUENCIES,
  monthlyPaymentEquivalent,
} from "../../src/model/payments";
import type { Account, Scenario } from "../../src/schema/scenario";
import { TODAY, account, baseScenario } from "../fixtures/scenarios";

function withAccount(
  entry: Account,
  horizon = { length: 12, unit: "Months" as const },
): Scenario {
  return baseScenario({ accounts: [entry], horizon });
}

function totalNetFlow(scenario: Scenario, accountId: string): number {
  return buildProjection(scenario, TODAY)
    .months.slice(0, 12)
    .reduce((sum, month) => sum + (month.netFlows[accountId] ?? 0), 0);
}

describe("contribution cadence specification", () => {
  it("converts a bi-weekly contribution to its monthly equivalent", () => {
    const flows = accountContributionFlows(
      account("a_1", "TFSA", {
        contributionAmount: 500,
        contributionFrequency: "BiWeekly",
      }),
    );

    expect(flows.employeeMonthly).toBeCloseTo(1_083.333_333_333_3, 9);
    expect(flows.employerMonthly).toBe(0);
  });

  it("adds 13,000 over twelve months for a $500 bi-weekly contribution", () => {
    const scenario = withAccount(
      account("a_1", "TFSA", {
        startBalance: 0,
        annualReturn: 0,
        contributionAmount: 500,
        contributionFrequency: "BiWeekly",
      }),
    );

    expect(totalNetFlow(scenario, "a_1")).toBeCloseTo(13_000, 6);
  });

  it("matches a monthly plan when the semi-monthly amount is the same", () => {
    const monthly = withAccount(
      account("a_1", "TFSA", {
        startBalance: 0,
        annualReturn: 0,
        contributionAmount: 1_000,
        contributionFrequency: "Monthly",
      }),
    );
    const semiMonthly = withAccount(
      account("a_2", "TFSA", {
        startBalance: 0,
        annualReturn: 0,
        contributionAmount: 500,
        contributionFrequency: "SemiMonthly",
      }),
    );

    expect(totalNetFlow(semiMonthly, "a_2")).toBeCloseTo(
      totalNetFlow(monthly, "a_1"),
      6,
    );
  });

  it("uses one cadence for the DC employee and employer dollar shares", () => {
    const entry = account("a_dc", "DC", {
      startBalance: 0,
      annualReturn: 0,
      contributionBasis: "Dollars",
      contributionAmount: 500,
      employerContributionAmount: 250,
      contributionFrequency: "BiWeekly",
    });
    const flows = accountContributionFlows(entry);

    expect(flows.employeeMonthly).toBeCloseTo(1_083.333_333_333_3, 9);
    expect(flows.employerMonthly).toBeCloseTo(541.666_666_666_7, 9);
    expect(totalNetFlow(withAccount(entry), "a_dc")).toBeCloseTo(
      19_500,
      6,
    );
  });

  it("caps the DC employer share at the annual cap", () => {
    const entry = account("a_dc", "DC", {
      startBalance: 0,
      annualReturn: 0,
      contributionBasis: "Dollars",
      contributionAmount: 500,
      employerContributionAmount: 250,
      contributionFrequency: "BiWeekly",
      employerAnnualCap: 3_000,
    });

    const projection = buildProjection(withAccount(entry), TODAY);
    const total2027 = projection.months
      .filter((month) => month.ym.startsWith("2027-"))
      .reduce((sum, month) => sum + (month.netFlows["a_dc"] ?? 0), 0);
    expect(total2027).toBeCloseTo(16_000, 6);
  });

  it("keeps percentage-based DC flows independent of cadence", () => {
    const entries = PAYMENT_FREQUENCIES.map((frequency) =>
      account("a_dc", "DC", {
        startBalance: 0,
        annualReturn: 0,
        contributionBasis: "Percent",
        pensionableEarnings: 120_000,
        employeeContributionPercent: 0.05,
        employerContributionPercent: 0.04,
        contributionFrequency: frequency,
      }),
    );

    for (const entry of entries) {
      const flows = accountContributionFlows(entry);
      expect(flows.employeeMonthly).toBe(500);
      expect(flows.employerMonthly).toBe(400);
      expect(totalNetFlow(withAccount(entry), "a_dc")).toBeCloseTo(
        10_800,
        6,
      );
    }
  });

  it("records the monthly equivalent in the RRSP attribution ledger", () => {
    const scenario = withAccount(
      account("a_rrsp", "RRSP", {
        startBalance: 0,
        annualReturn: 0,
        contributionAmount: 500,
        contributionFrequency: "BiWeekly",
      }),
    );
    const projection = buildProjection(scenario, TODAY);
    const ledger = projection.contributionsByAccountYear.get("a_rrsp");

    expect(ledger?.get(2026)).toBeCloseTo(
      11 * monthlyPaymentEquivalent(500, "BiWeekly"),
      6,
    );
    expect(ledger?.get(2027)).toBeCloseTo(
      12 * monthlyPaymentEquivalent(500, "BiWeekly"),
      6,
    );
  });
});
