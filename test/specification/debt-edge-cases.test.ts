import { describe, expect, it } from "vitest";

import { buildDebtModel, simulateDebtPayoff } from "../../src/model/debt";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Loan, PaymentLoan, Scenario } from "../../src/schema/scenario";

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

function scenario(loans: Loan[], topUpAmount = 0): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  return {
    ...base,
    debts: {
      ...base.debts,
      loans,
      topUpAmount,
      topUpFrequency: "Monthly",
      rollover: { enabled: true, account: "Proportional", vehicle: "Any" },
    },
  };
}

function simulate(
  loans: Loan[],
  options: {
    strategy?: "Avalanche" | "Snowball";
    topUp?: number;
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

describe("debt edge-case specification", () => {
  it("returns an empty simulation when there are no debts", () => {
    const result = simulate([]);
    expect(result.loans).toEqual([]);
    expect(result.rows).toEqual([]);
    expect(result.monthsToPayoff).toBe(0);
    expect(result.payoffYm).toBeNull();
    expect(result.totalInterestPaid).toBe(0);
    expect(result.totalMin).toBe(0);
    expect(result.topUp).toBe(0);
  });

  it("pays off a 0% APR loan in exactly balance / minimum months", () => {
    const result = simulate([loan("l_1", { balance: 1000, paymentAmount: 100, rate: 0 })]);
    expect(result.monthsToPayoff).toBe(10);
    expect(result.rows).toHaveLength(10);
    expect(result.totalInterestPaid).toBe(0);
    expect(result.rows.every((row) => row.totalInterest === 0)).toBe(true);
    expect(result.rows[9]?.remainingDebt).toBe(0);
    expect(result.rows[9]?.ym).toBe("2026-11");
  });

  it("pays off a loan in one month when the minimum exceeds the balance plus interest", () => {
    const result = simulate([
      loan("l_1", { balance: 500, paymentAmount: 1000, rate: 0.12 }),
    ]);
    expect(result.monthsToPayoff).toBe(1);
    expect(result.rows).toHaveLength(1);
    expect(result.payoffYm).toBe("2026-02");
    expect(result.totalInterestPaid).toBeCloseTo(5, 10);
    expect(result.rows[0]?.totalPayment).toBeCloseTo(505, 10);
    expect(result.rows[0]?.totalPrincipal).toBeCloseTo(500, 10);
    expect(result.rows[0]?.totalInterest).toBeCloseTo(5, 10);
    expect(result.rows[0]?.remainingDebt).toBe(0);
  });

  it("stops at the 360-month cap when minimums do not cover interest", () => {
    const result = simulate([
      loan("l_1", { balance: 10000, paymentAmount: 100, rate: 0.24 }),
    ]);
    expect(result.monthsToPayoff).toBe(360);
    expect(result.rows).toHaveLength(360);
    expect(result.rows[0]?.totalInterest).toBeCloseTo(200, 10);
    expect(result.rows[0]?.remainingDebt).toBeCloseTo(10100, 10);
    expect(result.rows[359]?.remainingDebt).toBeGreaterThan(10000);
    expect(result.totalInterestPaid).toBeGreaterThan(0);
  });

  it("applies a lump sum that exceeds the remaining balance", () => {
    const result = simulateDebtPayoff(
      [loan("l_1", { balance: 1000, paymentAmount: 50, rate: 0.12 })],
      "Avalanche",
      0,
      [{ id: "ls_1", date: "2026-02-01", amount: 2000, target: null }],
      TODAY,
    );
    expect(result.monthsToPayoff).toBe(1);
    expect(result.rows).toHaveLength(1);
    expect(result.totalWindfallScheduled).toBe(2000);
    expect(result.validEntries).toHaveLength(1);
    expect(result.rows[0]?.totalInterest).toBeCloseTo(10, 10);
    expect(result.rows[0]?.totalPayment).toBeCloseTo(1010, 10);
    expect(result.rows[0]?.remainingDebt).toBe(0);
  });

  it("does not double-count interest when a lump-sum overage cascades", () => {
    const result = simulateDebtPayoff(
      [
        loan("l_1", { name: "A", balance: 4, paymentAmount: 0, rate: 0.1329 }),
        loan("l_2", { name: "B", balance: 1, paymentAmount: 0, rate: 0.133 }),
      ],
      "Avalanche",
      0,
      [{ id: "ls_1", date: "2027-01-01", amount: 2, target: null }],
      TODAY,
    );
    const januaryIndex = result.rows.findIndex((row) => row.ym === "2027-01");
    expect(januaryIndex).toBeGreaterThan(0);
    const previous = result.rows[januaryIndex - 1];
    const january = result.rows[januaryIndex];
    expect(january?.remainingDebt).toBeCloseTo(
      (previous?.remainingDebt ?? 0) +
        (january?.totalInterest ?? 0) -
        (january?.totalPayment ?? 0),
      10,
    );
  });

  it("reports no rollover when debts never pay off inside the cap", () => {
    const model = buildDebtModel(
      scenario([
        loan("l_1", { balance: 10000, paymentAmount: 100, rate: 0.24 }),
      ]),
      TODAY,
    );
    expect(model.monthsToPayoff).toBe(360);
    expect(model.sim.rows).toHaveLength(360);
    expect(model.baselineSim.monthsToPayoff).toBe(360);
    expect(model.paidOffMonthIdx).toBe(-1);
    expect(model.rollover.hasAnyRollover).toBe(false);
    expect(Object.keys(model.rollover.rolloverByYm)).toHaveLength(0);
    expect(model.freedMonthlyPool).toBe(100);
    expect(model.interestSaved).toBe(0);
    expect(model.monthsSaved).toBe(0);
  });

  it("reports an empty debt model when there are no loans", () => {
    const model = buildDebtModel(scenario([]), TODAY);
    expect(model.sim.rows).toEqual([]);
    expect(model.monthsToPayoff).toBe(0);
    expect(model.payoffYm).toBeNull();
    expect(model.freedMonthlyPool).toBe(0);
    expect(model.paidOffMonthIdx).toBe(-1);
    expect(model.rollover.hasAnyRollover).toBe(false);
  });
});
