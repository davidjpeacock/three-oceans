import { describe, expect, it } from "vitest";

import { annualDebtPayments } from "../../src/model/debt";
import { buildDrawdown } from "../../src/model/drawdown";
import { buildProjection } from "../../src/model/projection";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Account, Loan, PaymentLoan, Scenario } from "../../src/schema/scenario";

const TODAY = "2026-01-15";

function tfsa(balance: number): Account {
  return {
    id: "a_tfsa",
    owner: "person_1",
    name: "Retirement TFSA",
    vehicle: "VEQT",
    type: "TFSA",
    retirement: true,
    startBalance: balance,
    contributionAmount: 0,
    contributionFrequency: "Monthly",
    annualReturn: 0,
  };
}

function loan(overrides: Partial<PaymentLoan> = {}): Loan {
  return {
    id: "l_1",
    name: "Loan",
    balance: 36_000,
    paymentMode: "Payment",
    paymentAmount: 1_000,
    paymentFrequency: "Monthly",
    rate: 0,
    recycleFreedPayment: true,
    ...overrides,
  };
}

function scenario(loans: Loan[], target = 60_000): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1961-06-15",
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
          planEndAge: 68,
          cpp: { ...base.household.persons[0]!.cpp, baseAt65: 0 },
          oas: { ...base.household.persons[0]!.oas, baseAt65: 0 },
        },
      ],
    },
    assumptions: {
      ...base.assumptions,
      inflationRate: 0,
      desiredAfterTaxIncome: target,
      desiredIncomeUnit: "Annual",
    },
    accounts: [tfsa(400_000)],
    debts: {
      ...base.debts,
      loans,
      topUpAmount: 0,
      topUpFrequency: "Monthly",
    },
  };
}

function drawdown(input: Scenario) {
  const projection = buildProjection(input, TODAY);
  return buildDrawdown(input, TODAY, projection);
}

function targetValues(input: Scenario): readonly number[] {
  return drawdown(input).rows.map((row) =>
    Number(row.values["series.targetNet"] ?? 0),
  );
}

describe("debt-funded target phase specification", () => {
  it("adds actual calendar-year payments and steps down after payoff", () => {
    const input = scenario([loan()]);
    const payments = annualDebtPayments(input, TODAY, 2060);

    expect(payments.get(2026)).toBe(11_000);
    expect(payments.get(2027)).toBe(12_000);
    expect(payments.get(2028)).toBe(12_000);
    expect(payments.get(2029)).toBe(1_000);
    expect(payments.get(2030) ?? 0).toBe(0);

    const result = drawdown(input);
    expect(result.rows).toHaveLength(4);
    expect(
      result.rows.map((row) => Number(row.values["series.targetNet"] ?? 0)),
    ).toEqual([72_000, 72_000, 61_000, 60_000]);

    // A TFSA-only plan is tax-free, so net income equals the withdrawal.
    expect(
      result.rows.map((row) => Number(row.values["summary.netIncome"] ?? 0)),
    ).toEqual([72_000, 72_000, 61_000, 60_000]);
    expect(
      result.rows.map((row) =>
        Number(row.values["account.a_tfsa.withdrawal"] ?? 0),
      ),
    ).toEqual([72_000, 72_000, 61_000, 60_000]);
    expect(
      result.rows.map((row) =>
        Number(row.values["account.a_tfsa.endBalance"] ?? 0),
      ),
    ).toEqual([328_000, 256_000, 195_000, 135_000]);
  });

  it("leaves the target level when debt clears before drawdown", () => {
    const input = scenario([
      loan({ balance: 1_000, paymentAmount: 1_000 }),
    ]);
    expect(targetValues(input)).toEqual([60_000, 60_000, 60_000, 60_000]);
  });

  it("leaves the target level with no debt", () => {
    const input = scenario([]);
    expect(targetValues(input)).toEqual([60_000, 60_000, 60_000, 60_000]);
  });

  it("does not add debt payments when no lifestyle target is set", () => {
    const input = scenario([loan()], 0);
    expect(targetValues(input)).toEqual([0, 0, 0, 0]);
    expect(
      drawdown(input).rows.map((row) =>
        Number(row.values["account.a_tfsa.withdrawal"] ?? 0),
      ),
    ).toEqual([0, 0, 0, 0]);
  });
});
