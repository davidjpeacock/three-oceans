import { describe, expect, it } from "vitest";

import {
  annualDebtPayments,
  buildDebtModel,
  simulateDebtPayoff,
} from "../../src/model/debt";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Account, Loan, PaymentLoan, Scenario } from "../../src/schema/scenario";

const TODAY = "2026-01-15";

function loan(id: string, overrides: Partial<PaymentLoan> = {}): Loan {
  return {
    id,
    name: id,
    balance: 1000,
    paymentMode: "Payment",
    paymentAmount: 100,
    paymentFrequency: "Monthly",
    rate: 0,
    recycleFreedPayment: true,
    ...overrides,
  };
}

function simulate(
  loans: Loan[],
  options: {
    topUp?: number;
    strategy?: "Avalanche" | "Snowball";
  } = {},
) {
  return simulateDebtPayoff(
    loans,
    options.strategy ?? "Avalanche",
    options.topUp ?? 0,
    [],
    TODAY,
  );
}

function scenario(
  loans: Loan[],
  options: {
    topUp?: number;
    rollover?: boolean;
    accounts?: Account[];
  } = {},
): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  return {
    ...base,
    accounts: options.accounts ?? [],
    debts: {
      ...base.debts,
      loans,
      topUpAmount: options.topUp ?? 0,
      topUpFrequency: "Monthly",
      rollover: {
        enabled: options.rollover ?? false,
        account: "Proportional",
        vehicle: "Any",
      },
    },
  };
}

function tfsa(): Account {
  return {
    id: "a_tfsa",
    owner: "person_1",
    name: "TFSA",
    type: "TFSA",
    vehicle: "VEQT",
    startBalance: 1000,
    contributionAmount: 0,
    contributionFrequency: "Monthly",
    annualReturn: 0.05,
    retirement: true,
  };
}

describe("debt recycling specification", () => {
  it("keeps the fixed minimums budget when recycling is on", () => {
    const result = simulate([
      loan("l_a", { balance: 100, paymentAmount: 100 }),
      loan("l_b", { balance: 500, paymentAmount: 100 }),
    ]);

    expect(result.rows.map((row) => row.budget)).toEqual([200, 200, 200]);
    expect(result.monthsToPayoff).toBe(3);
    expect(result.finalBudget).toBe(200);
  });

  it("steps the budget down when every loan is exempt", () => {
    const result = simulate([
      loan("l_a", {
        balance: 100,
        paymentMode: "Payment",
        paymentAmount: 100,
        paymentFrequency: "Monthly",
        recycleFreedPayment: false,
      }),
      loan("l_b", {
        balance: 500,
        paymentMode: "Payment",
        paymentAmount: 100,
        paymentFrequency: "Monthly",
        recycleFreedPayment: false,
      }),
    ]);

    expect(result.rows.map((row) => row.budget)).toEqual([
      200, 100, 100, 100, 100,
    ]);
    expect(result.monthsToPayoff).toBe(5);
    expect(result.finalBudget).toBe(0);
  });

  it("keeps a recyclable loan's minimum and drops an exempt one", () => {
    const recyclable = simulate([
      loan("l_a", { balance: 100, paymentAmount: 100 }),
      loan("l_b", { balance: 300, paymentAmount: 100 }),
    ]);
    const exempt = simulate([
      loan("l_a", {
        balance: 100,
        paymentMode: "Payment",
        paymentAmount: 100,
        paymentFrequency: "Monthly",
        recycleFreedPayment: false,
      }),
      loan("l_b", { balance: 300, paymentAmount: 100 }),
    ]);

    expect(recyclable.rows.map((row) => row.budget)).toEqual([200, 200]);
    expect(recyclable.monthsToPayoff).toBe(2);
    expect(exempt.rows.map((row) => row.budget)).toEqual([200, 100, 100]);
    expect(exempt.monthsToPayoff).toBe(3);
  });

  it("cascades the payoff-month overage before the exemption applies", () => {
    const result = simulate([
      loan("l_a", {
        balance: 50,
        paymentMode: "Payment",
        paymentAmount: 100,
        paymentFrequency: "Monthly",
        recycleFreedPayment: false,
      }),
      loan("l_b", { balance: 500, paymentAmount: 100 }),
    ]);

    const first = result.rows[0];
    const second = result.rows[1];
    expect(
      first?.perLoan.find((entry) => entry.loanId === "l_a")?.paid,
    ).toBe(50);
    expect(
      first?.perLoan.find((entry) => entry.loanId === "l_b")?.paid,
    ).toBe(150);
    expect(first?.budget).toBe(200);
    expect(second?.budget).toBe(100);
  });

  it("reproduces the fixed-budget schedule with default settings", () => {
    const loans = [
      loan("l_a", { balance: 1000, paymentAmount: 100 }),
      loan("l_b", { balance: 2000, paymentAmount: 100 }),
    ];
    const result = simulate(loans, { topUp: 300 });

    expect(result.effectiveBudget).toBe(500);
    expect(result.rows.map((row) => row.budget)).toEqual([
      500, 500, 500, 500, 500, 500,
    ]);
    expect(result.monthsToPayoff).toBe(6);
    expect(result.finalBudget).toBe(500);
    expect(result.totalInterestPaid).toBe(0);
    expect(
      result.rows.reduce((sum, row) => sum + row.totalPayment, 0),
    ).toBe(3000);
  });

  it("still applies the top-up to the active loan when every loan is exempt", () => {
    const result = simulate(
      [
        loan("l_a", {
          balance: 1000,
          paymentMode: "Payment",
          paymentAmount: 100,
          paymentFrequency: "Monthly",
          recycleFreedPayment: false,
        }),
        loan("l_b", {
          balance: 2000,
          paymentMode: "Payment",
          paymentAmount: 100,
          paymentFrequency: "Monthly",
          recycleFreedPayment: false,
        }),
      ],
      { topUp: 300 },
    );

    expect(result.rows.map((row) => row.budget)).toEqual([
      500, 500, 500, 400, 400, 400, 400,
    ]);
    expect(result.monthsToPayoff).toBe(7);
    expect(result.finalBudget).toBe(300);
  });

  it("follows the per-loan settings in the baseline comparison", () => {
    const loans = [
      loan("l_a", { balance: 1000, paymentAmount: 100 }),
      loan("l_b", { balance: 2000, paymentAmount: 100 }),
    ];
    const exempt = loans.map((entry) => ({
      ...entry,
      recycleFreedPayment: false,
    }));
    const on = buildDebtModel(scenario(loans, { topUp: 300 }), TODAY);
    const off = buildDebtModel(scenario(exempt, { topUp: 300 }), TODAY);

    expect(on.baselineSim.monthsToPayoff).toBe(15);
    expect(on.monthsSaved).toBe(9);
    expect(off.baselineSim.monthsToPayoff).toBe(20);
    expect(off.monthsSaved).toBe(13);
    expect(off.interestSaved).toBe(0);
    expect(off.baselineSim.rows.map((row) => row.budget)).toEqual([
      ...new Array<number>(10).fill(200),
      ...new Array<number>(10).fill(100),
    ]);
  });

  it("sends only the top-up to the rollover when every loan is exempt", () => {
    const model = buildDebtModel(
      scenario(
        [
          loan("l_a", {
            balance: 100,
            paymentMode: "Payment",
            paymentAmount: 100,
            paymentFrequency: "Monthly",
            recycleFreedPayment: false,
          }),
          loan("l_b", {
            balance: 100,
            paymentMode: "Payment",
            paymentAmount: 100,
            paymentFrequency: "Monthly",
            recycleFreedPayment: false,
          }),
        ],
        { topUp: 50, rollover: true, accounts: [tfsa()] },
      ),
      TODAY,
    );

    expect(model.freedMonthlyPool).toBe(50);
    expect(model.rollover.hasAnyRollover).toBe(true);
    expect(Object.values(model.rollover.rolloverByYm)[0]).toBe(50);
  });

  it("has no rollover pool when every loan is exempt and the top-up is zero", () => {
    const model = buildDebtModel(
      scenario(
        [
          loan("l_a", {
            balance: 100,
            paymentMode: "Payment",
            paymentAmount: 100,
            paymentFrequency: "Monthly",
            recycleFreedPayment: false,
          }),
          loan("l_b", {
            balance: 100,
            paymentMode: "Payment",
            paymentAmount: 100,
            paymentFrequency: "Monthly",
            recycleFreedPayment: false,
          }),
        ],
        { rollover: true, accounts: [tfsa()] },
      ),
      TODAY,
    );

    expect(model.freedMonthlyPool).toBe(0);
    expect(model.rollover.hasAnyRollover).toBe(false);
    expect(model.rollover.rolloverByYm).toEqual({});
  });

  it("uses the stepped-down budget in the 360-month payment tail", () => {
    const loans = [
      loan("l_a", { balance: 100, paymentAmount: 50 }),
      loan("l_b", { balance: 100_000, paymentAmount: 100, rate: 0.24 }),
    ];
    const exempt = loans.map((entry, index) =>
      index === 0 ? { ...entry, recycleFreedPayment: false } : entry,
    );
    const recyclingOn = scenario(loans, { topUp: 50 });
    const recyclingOff = scenario(exempt, { topUp: 50 });

    const on = annualDebtPayments(recyclingOn, TODAY, 2060);
    const off = annualDebtPayments(recyclingOff, TODAY, 2060);

    expect(on.get(2057)).toBe(200 * 12);
    expect(off.get(2057)).toBe(150 * 12);
  });
});
