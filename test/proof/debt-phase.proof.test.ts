import { describe, expect, it } from "vitest";

import { annualDebtPayments } from "../../src/model/debt";
import { inflationFactorForYear } from "../../src/model/dates";
import { monthlyDebtTopUp } from "../../src/model/income";
import { referenceDebt } from "./reference/debt";
import {
  TODAY,
  account,
  baseScenario,
  buildModel,
  loan,
} from "../fixtures/scenarios";
import { assertProofClose } from "./tolerance";

function numeric(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function drawdownTargets(
  scenario: ReturnType<typeof baseScenario>,
): readonly { year: number; target: number }[] {
  const model = buildModel(scenario);
  return model.drawdown.rows.map((row) => ({
    year: numeric(row.values["timeline.year"]),
    target: numeric(row.values["series.targetNet"]),
  }));
}

function referencePaymentsByYear(
  scenario: ReturnType<typeof baseScenario>,
): ReadonlyMap<number, number> {
  const reference = referenceDebt(
    scenario.debts.loans,
    scenario.debts.strategy,
    monthlyDebtTopUp(scenario.debts),
    scenario.debts.lumpSums,
    TODAY,
  );
  const byYear = new Map<number, number>();
  reference.rows.forEach((row) => {
    const year = Number(row.ym.slice(0, 4));
    byYear.set(year, (byYear.get(year) ?? 0) + row.totalPayment);
  });
  return byYear;
}

function expectedTarget(
  scenario: ReturnType<typeof baseScenario>,
  year: number,
  baseCalendarYear: number,
  payments: ReadonlyMap<number, number>,
): number {
  const factor = inflationFactorForYear(
    scenario.assumptions.inflationRate,
    year,
    baseCalendarYear,
  );
  return (
    scenario.assumptions.desiredAfterTaxIncome * factor +
    (payments.get(year) ?? 0)
  );
}

describe("debt-phase proof: stepped drawdown target", () => {
  it("adds the independent reference payments to the indexed lifestyle target", () => {
    const scenario = baseScenario({
      planStartAge: 65,
      planEndAge: 80,
      desiredAfterTaxIncome: 58_000,
      desiredIncomeUnit: "Annual",
      inflationRate: 0.021,
      accounts: [
        account("a_tfsa", "TFSA", {
          startBalance: 1_000_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0.04,
        }),
      ],
      debts: {
        strategy: "Avalanche",
        topUpAmount: 350,
        topUpFrequency: "Monthly",
        loans: [
          loan("l_mortgage", {
            balance: 180_000,
            paymentMode: "Payment",
            paymentAmount: 1_050,
            paymentFrequency: "Monthly",
            rate: 0.045,
          }),
        ],
      },
    });

    const model = buildModel(scenario);
    const payments = referencePaymentsByYear(scenario);
    const baseCalendarYear = model.drawdown.baseCalendarYear;

    model.drawdown.rows.forEach((row) => {
      const year = numeric(row.values["timeline.year"]);
      assertProofClose(
        numeric(row.values["series.targetNet"]),
        expectedTarget(scenario, year, baseCalendarYear, payments),
        `targetNet ${year}`,
      );
      assertProofClose(
        model.drawdown.debtPaymentsByYear.get(year) ?? 0,
        payments.get(year) ?? 0,
        `debt payment ${year}`,
      );
    });

    const lastDebtYear = Math.max(...payments.keys());
    const ongoingYear = lastDebtYear + 1;
    const ongoing = model.drawdown.rows.find(
      (row) => numeric(row.values["timeline.year"]) === ongoingYear,
    );
    if (!ongoing) throw new Error("missing ongoing year");
    assertProofClose(
      numeric(ongoing.values["series.targetNet"]),
      expectedTarget(scenario, ongoingYear, baseCalendarYear, new Map()),
      "ongoing target after payoff",
    );
  });

  it("carries only the payments made in a mid-year payoff", () => {
    const scenario = baseScenario({
      birthDate: "1961-06-15",
      planStartAge: 65,
      planEndAge: 68,
      desiredAfterTaxIncome: 60_000,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      accounts: [
        account("a_tfsa", "TFSA", {
          startBalance: 400_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0,
        }),
      ],
      debts: {
        strategy: "Avalanche",
        topUpAmount: 0,
        topUpFrequency: "Monthly",
        loans: [
          loan("l_zero", {
            balance: 36_000,
            paymentMode: "Payment",
            paymentAmount: 1_000,
            paymentFrequency: "Monthly",
            rate: 0,
          }),
        ],
      },
    });

    const payments = annualDebtPayments(scenario, TODAY, 2060);
    expect(payments.get(2026)).toBe(11_000);
    expect(payments.get(2027)).toBe(12_000);
    expect(payments.get(2028)).toBe(12_000);
    expect(payments.get(2029)).toBe(1_000);
    expect(payments.get(2030) ?? 0).toBe(0);

    const targets = drawdownTargets(scenario);
    expect(targets.map((entry) => entry.target)).toEqual([
      72_000, 72_000, 61_000, 60_000,
    ]);
  });

  it("leaves a no-debt plan and a pre-drawdown payoff unchanged", () => {
    const noDebt = baseScenario({
      planStartAge: 65,
      planEndAge: 70,
      desiredAfterTaxIncome: 60_000,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      accounts: [
        account("a_tfsa", "TFSA", {
          startBalance: 400_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0,
        }),
      ],
    });
    expect(drawdownTargets(noDebt).map((entry) => entry.target)).toEqual([
      60_000, 60_000, 60_000, 60_000, 60_000, 60_000,
    ]);

    const earlyDebt = {
      ...noDebt,
      debts: {
        ...noDebt.debts,
        loans: [
          loan("l_small", {
            balance: 1_000,
            paymentMode: "Payment",
            paymentAmount: 1_000,
            paymentFrequency: "Monthly",
            rate: 0,
          }),
        ],
      },
    };
    expect(drawdownTargets(earlyDebt).map((entry) => entry.target)).toEqual([
      60_000, 60_000, 60_000, 60_000, 60_000, 60_000,
    ]);
  });

  it("keeps the higher phase when debt outlives the plan", () => {
    const scenario = baseScenario({
      planStartAge: 65,
      planEndAge: 70,
      desiredAfterTaxIncome: 60_000,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      accounts: [
        account("a_tfsa", "TFSA", {
          startBalance: 2_000_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0,
        }),
      ],
      debts: {
        strategy: "Avalanche",
        topUpAmount: 500,
        topUpFrequency: "Monthly",
        loans: [
          loan("l_long", {
            balance: 2_000_000,
            paymentMode: "Payment",
            paymentAmount: 2_000,
            paymentFrequency: "Monthly",
            rate: 0.08,
          }),
        ],
      },
    });

    const targets = drawdownTargets(scenario);
    expect(targets.every((entry) => entry.target > 60_000)).toBe(true);
    expect(new Set(targets.map((entry) => entry.target)).size).toBe(1);
  });

  it("carries the configured budget after the 360-month simulation cap", () => {
    const scenario = baseScenario({
      debts: {
        strategy: "Avalanche",
        topUpAmount: 0,
        topUpFrequency: "Monthly",
        loans: [
          loan("l_never", {
            balance: 10_000_000,
            paymentMode: "Payment",
            paymentAmount: 1_000,
            paymentFrequency: "Monthly",
            rate: 0.2,
          }),
        ],
      },
    });

    const payments = annualDebtPayments(scenario, TODAY, 2066);
    expect(payments.get(2060)).toBe(12_000);
    expect(payments.get(2066)).toBe(12_000);
  });
});
