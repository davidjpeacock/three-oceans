import { describe, expect, it } from "vitest";

import { simulateDebtPayoff } from "../../src/model/debt";
import { monthlyPaymentEquivalent } from "../../src/model/payments";
import type { Loan, PaymentLoan } from "../../src/schema/scenario";

const TODAY = "2026-01-15";

function loan(id: string, overrides: Partial<PaymentLoan> = {}): Loan {
  return {
    id,
    name: id,
    balance: 10_000,
    paymentMode: "Payment",
    paymentAmount: 1_000,
    paymentFrequency: "Monthly",
    rate: 0,
    recycleFreedPayment: true,
    ...overrides,
  };
}

function simulate(loans: Loan[], topUp = 0) {
  return simulateDebtPayoff(loans, "Avalanche", topUp, [], TODAY);
}

describe("loan payment cadence specification", () => {
  it("converts each cadence to the monthly equivalent", () => {
    expect(monthlyPaymentEquivalent(1_000, "Monthly")).toBe(1_000);
    expect(monthlyPaymentEquivalent(1_000, "SemiMonthly")).toBe(2_000);
    expect(monthlyPaymentEquivalent(1_000, "BiWeekly")).toBeCloseTo(
      2_166.666_666_666_667,
      9,
    );
    expect(monthlyPaymentEquivalent(1_000, "Weekly")).toBeCloseTo(
      4_333.333_333_333_333,
      9,
    );
  });

  it("pays a 0% bi-weekly loan in five months instead of ten", () => {
    const biWeekly = simulate([
      loan("l_1", { paymentAmount: 1_000, paymentFrequency: "BiWeekly" }),
    ]);
    const monthly = simulate([loan("l_2", { paymentAmount: 1_000 })]);

    expect(biWeekly.monthsToPayoff).toBe(5);
    expect(monthly.monthsToPayoff).toBe(10);
    expect(biWeekly.totalInterestPaid).toBe(0);
    expect(monthly.totalInterestPaid).toBe(0);
    expect(
      biWeekly.rows.reduce((sum, row) => sum + row.totalPayment, 0),
    ).toBeCloseTo(10_000, 6);
  });

  it("matches a monthly plan when the semi-monthly equivalent is identical", () => {
    const monthly = simulate([
      loan("l_1", { rate: 0.06, paymentAmount: 1_000 }),
    ]);
    const semiMonthly = simulate([
      loan("l_2", {
        rate: 0.06,
        paymentMode: "Payment",
        paymentAmount: 500,
        paymentFrequency: "SemiMonthly",
      }),
    ]);

    expect(semiMonthly.monthsToPayoff).toBe(monthly.monthsToPayoff);
    expect(semiMonthly.totalMin).toBe(monthly.totalMin);
    expect(semiMonthly.totalInterestPaid).toBeCloseTo(
      monthly.totalInterestPaid,
      9,
    );
    semiMonthly.rows.forEach((row, index) => {
      const expected = monthly.rows[index];
      if (!expected) throw new Error(`missing monthly row ${index}`);
      expect(row.remainingDebt).toBeCloseTo(expected.remainingDebt, 9);
      expect(row.totalPayment).toBeCloseTo(expected.totalPayment, 9);
    });
  });

  it("hand-calculates the bi-weekly payoff at 12%", () => {
    const result = simulate([
      loan("l_1", {
        balance: 3_000,
        paymentMode: "Payment",
        paymentAmount: 550,
        paymentFrequency: "BiWeekly",
        rate: 0.12,
      }),
    ]);

    expect(result.monthsToPayoff).toBe(3);
    expect(result.rows[0]?.remainingDebt).toBeCloseTo(1_838.333_333_333_3, 6);
    expect(result.rows[1]?.remainingDebt).toBeCloseTo(665.05, 6);
    expect(result.rows[2]?.remainingDebt).toBe(0);
    expect(result.totalInterestPaid).toBeCloseTo(55.033_833_333_3, 6);
  });

  it("pays off sooner and costs less than the same per-payment monthly loan", () => {
    const biWeekly = simulate([
      loan("l_1", {
        balance: 3_000,
        paymentMode: "Payment",
        paymentAmount: 550,
        paymentFrequency: "BiWeekly",
        rate: 0.12,
      }),
    ]);
    const monthly = simulate([
      loan("l_2", {
        balance: 3_000,
        paymentMode: "Payment",
        paymentAmount: 550,
        rate: 0.12,
      }),
    ]);

    expect(biWeekly.monthsToPayoff).toBeLessThan(monthly.monthsToPayoff);
    expect(biWeekly.totalInterestPaid).toBeLessThan(monthly.totalInterestPaid);
  });

  it("removes the monthly equivalent, not the per-payment amount, on payoff", () => {
    const result = simulate([
      loan("l_biweekly", {
        balance: 1_000,
        paymentMode: "Payment",
        paymentAmount: 500,
        paymentFrequency: "BiWeekly",
        recycleFreedPayment: false,
      }),
      loan("l_monthly", {
        id: "l_monthly",
        balance: 10_000,
        paymentMode: "Payment",
        paymentAmount: 100,
      }),
    ]);

    expect(result.totalMin).toBeCloseTo(1_183.333_333_333_3, 9);
    expect(result.rows[0]?.budget).toBeCloseTo(1_183.333_333_333_3, 9);
    expect(result.rows[1]?.budget).toBe(100);
    expect(result.finalBudget).toBe(100);
  });

  it("adds 26 payments in a full calendar year", () => {
    const result = simulate([
      loan("l_1", {
        balance: 100_000,
        paymentMode: "Payment",
        paymentAmount: 10,
        paymentFrequency: "BiWeekly",
        rate: 0.12,
      }),
    ]);

    const year = result.rows
      .filter((row) => row.ym.startsWith("2027-"))
      .reduce((sum, row) => sum + row.totalPayment, 0);
    expect(year).toBeCloseTo(260, 6);
  });
});
