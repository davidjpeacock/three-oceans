import { describe, expect, it } from "vitest";

import { buildDebtModel } from "../../src/model/debt";
import { buildProjection } from "../../src/model/projection";
import type { Scenario } from "../../src/schema/scenario";
import {
  TODAY,
  account,
  baseScenario,
  buildModel,
  loan,
  pension,
} from "../fixtures/scenarios";

function withBenefits(
  unit: "Annual" | "Monthly",
): Scenario {
  const annual = unit === "Annual";
  return baseScenario({
    cpp: { baseAt65: annual ? 12_000 : 1_000, unit, startAge: 65 },
    oas: { baseAt65: annual ? 6_000 : 500, unit, startAge: 65 },
    accounts: [
      account("a_rrsp", "RRSP", {
        startBalance: 400_000,
        contributionAmount: 0,
        annualReturn: 0.05,
      }),
    ],
  });
}

describe("raw input units", () => {
  it("produces the same drawdown from annual and monthly CPP/OAS inputs", () => {
    const annual = buildModel(withBenefits("Annual"), TODAY);
    const monthly = buildModel(withBenefits("Monthly"), TODAY);

    expect(monthly.drawdown.rows).toEqual(annual.drawdown.rows);
    expect(monthly.timeline.rows).toEqual(annual.timeline.rows);
  });

  it("produces the same drawdown from annual and monthly pension inputs", () => {
    const annual = baseScenario({
      accounts: [
        account("a_rrsp", "RRSP", {
          startBalance: 300_000,
          contributionAmount: 0,
          annualReturn: 0.05,
        }),
      ],
      pensions: [
        pension("p_1", {
          benefitAmount: 12_000,
          benefitUnit: "Annual",
          bridgeTo65: 6_000,
        }),
      ],
    });
    const monthly = baseScenario({
      accounts: [
        account("a_rrsp", "RRSP", {
          startBalance: 300_000,
          contributionAmount: 0,
          annualReturn: 0.05,
        }),
      ],
      pensions: [
        pension("p_1", {
          benefitAmount: 1_000,
          benefitUnit: "Monthly",
          bridgeTo65: 500,
        }),
      ],
    });

    expect(buildModel(monthly, TODAY).drawdown.rows).toEqual(
      buildModel(annual, TODAY).drawdown.rows,
    );
  });

  it("produces the same drawdown from annual and monthly targets", () => {
    const annual = baseScenario({
      desiredAfterTaxIncome: 24_000,
      desiredIncomeUnit: "Annual",
      accounts: [
        account("a_rrsp", "RRSP", {
          startBalance: 500_000,
          contributionAmount: 0,
          annualReturn: 0.05,
        }),
      ],
    });
    const monthly = baseScenario({
      desiredAfterTaxIncome: 2_000,
      desiredIncomeUnit: "Monthly",
      accounts: [
        account("a_rrsp", "RRSP", {
          startBalance: 500_000,
          contributionAmount: 0,
          annualReturn: 0.05,
        }),
      ],
    });

    expect(buildModel(monthly, TODAY).drawdown.rows).toEqual(
      buildModel(annual, TODAY).drawdown.rows,
    );
  });

  it("produces the same projection from annual and bi-weekly DC salary", () => {
    const base = {
      contributionBasis: "Percent" as const,
      employeeContributionPercent: 0.06,
      employerContributionPercent: 0.04,
      conversion: "LIF" as const,
      startBalance: 100_000,
      annualReturn: 0.05,
    };
    const annual = baseScenario({
      accounts: [
        account("a_dc", "DC", {
          ...base,
          pensionableEarnings: 52_000,
          salaryFrequency: "Annual",
        }),
      ],
    });
    const biWeekly = baseScenario({
      accounts: [
        account("a_dc", "DC", {
          ...base,
          pensionableEarnings: 2_000,
          salaryFrequency: "BiWeekly",
        }),
      ],
    });

    const annualProjection = buildProjection(annual, TODAY);
    const biWeeklyProjection = buildProjection(biWeekly, TODAY);
    expect(biWeeklyProjection.months).toEqual(annualProjection.months);
  });

  it("uses the monthly equivalent of a bi-weekly debt top-up", () => {
    const biWeekly = baseScenario({
      debts: {
        loans: [loan("l_1", { balance: 10_000, paymentAmount: 100, rate: 0 })],
        topUpAmount: 100,
        topUpFrequency: "BiWeekly",
      },
    });
    const monthly = baseScenario({
      debts: {
        loans: [loan("l_1", { balance: 10_000, paymentAmount: 100, rate: 0 })],
        topUpAmount: 100 * (26 / 12),
        topUpFrequency: "Monthly",
      },
    });

    const biWeeklyModel = buildDebtModel(biWeekly, TODAY);
    const monthlyModel = buildDebtModel(monthly, TODAY);
    expect(biWeeklyModel.effectiveBudget).toBeCloseTo(
      monthlyModel.effectiveBudget,
      9,
    );
    expect(biWeeklyModel.monthsToPayoff).toBe(monthlyModel.monthsToPayoff);
  });
});
