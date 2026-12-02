import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";

function makeDebtSnapshot(to, spreadsheet, rawLoans, overrides = {}) {
  return {
    cfg: {
      projLength: 25,
      projUnit: "Years",
      projMonths: 300,
      provinceCode: "ON",
      provinceName: "Ontario",
      lifJurisdiction: "ON",
      birthDate: to.makeSheetDate_(1970, 6, 15, spreadsheet),
      birthYear: 1970,
      birthMonth: 6,
      birthDay: 15,
      startAge: 65,
      endAge: 95,
      rrspConversionAge: 71,
      liraConversionAge: 71,
      liraUnlockPercent: 0,
      desiredAfterTaxIncome: 0,
      cppBase65: 0,
      cppStartAge: 65,
      oasBase65: 0,
      oasStartAge: 65,
      inflationRate: 0
    },
    accounts: [],
    lumpEvents: [],
    centerLayout: {},
    dbPensions: [],
    rawLoans,
    strategy: "Avalanche",
    monthlyTopUp: 0,
    rolloverEnabled: true,
    rolloverAccount: "Proportional",
    rolloverVehicle: "Any",
    lumpSumSchedule: [],
    ...overrides
  };
}

describe("debt edge-case specification", () => {
  const spreadsheet = new FakeSpreadsheet("America/Toronto");
  const runtime = createRuntime({ spreadsheet });
  const { to } = runtime;

  const simulate = (loans, { strategy = "Avalanche", topUp = 0, lumps = [] } = {}) =>
    to.simulateDebtPayoff_(loans, strategy, topUp, lumps, spreadsheet, runtime.now);

  it("returns an empty simulation when there are no debts", () => {
    const result = simulate([]);

    expect(result.loans).toEqual([]);
    expect(result.rows).toEqual([]);
    expect(result.monthsToPayoff).toBe(0);
    expect(result.payoffDateLabel).toBe("N/A");
    expect(result.totalInterestPaid).toBe(0);
    expect(result.totalMin).toBe(0);
    expect(result.topUp).toBe(0);
  });

  it("pays off a 0% APR loan in exactly balance / minimum months", () => {
    const result = simulate([
      { name: "Zero Interest", balance: 1000, minPayment: 100, rate: 0 }
    ]);

    expect(result.monthsToPayoff).toBe(10);
    expect(result.rows).toHaveLength(10);
    expect(result.totalInterestPaid).toBe(0);
    expect(result.rows.every((row) => row.totalInterest === 0)).toBe(true);
    expect(result.rows[9].remainingDebt).toBe(0);
    expect(result.rows[9].label).toBe("November 2026");
  });

  it("pays off a loan in one month when the minimum exceeds the balance plus interest", () => {
    const result = simulate([
      { name: "One Month", balance: 500, minPayment: 1000, rate: 0.12 }
    ]);

    expect(result.monthsToPayoff).toBe(1);
    expect(result.rows).toHaveLength(1);
    expect(result.payoffDateLabel).toBe("February 2026");
    expect(result.totalInterestPaid).toBeCloseTo(5, 10);
    expect(result.rows[0].totalPayment).toBeCloseTo(505, 10);
    expect(result.rows[0].totalPrincipal).toBeCloseTo(500, 10);
    expect(result.rows[0].totalInterest).toBeCloseTo(5, 10);
    expect(result.rows[0].remainingDebt).toBe(0);
  });

  it("stops at the 360-month cap when minimums do not cover interest", () => {
    const result = simulate([
      { name: "Negative Amortization", balance: 10000, minPayment: 100, rate: 0.24 }
    ]);

    expect(result.monthsToPayoff).toBe(360);
    expect(result.rows).toHaveLength(360);
    expect(result.rows[0].totalInterest).toBeCloseTo(200, 10);
    expect(result.rows[0].remainingDebt).toBeCloseTo(10100, 10);
    expect(result.rows[359].remainingDebt).toBeGreaterThan(10000);
    expect(result.totalInterestPaid).toBeGreaterThan(0);
  });

  it("applies a lump sum that exceeds the remaining balance", () => {
    const result = simulate(
      [{ name: "Lump Sum", balance: 1000, minPayment: 50, rate: 0.12 }],
      {
        lumps: [{ dateVal: "2026-02", amountVal: 2000, targetVal: "" }]
      }
    );

    expect(result.monthsToPayoff).toBe(1);
    expect(result.rows).toHaveLength(1);
    expect(result.totalWindfallScheduled).toBe(2000);
    expect(result.validEntries).toHaveLength(1);
    expect(result.rows[0].totalInterest).toBeCloseTo(10, 10);
    expect(result.rows[0].totalPayment).toBeCloseTo(1010, 10);
    expect(result.rows[0].remainingDebt).toBe(0);
  });

  it("does not double-count interest when a lump-sum overage cascades", () => {
    const result = simulate(
      [
        { name: "A", balance: 4, minPayment: 0, rate: 0.1329 },
        { name: "B", balance: 1, minPayment: 0, rate: 0.133 }
      ],
      {
        lumps: [{ dateVal: "2027-01", amountVal: 2, targetVal: "" }]
      }
    );

    const januaryIndex = result.rows.findIndex((row) => row.label === "January 2027");
    expect(januaryIndex).toBeGreaterThan(0);

    const previous = result.rows[januaryIndex - 1];
    const january = result.rows[januaryIndex];
    expect(january.remainingDebt).toBeCloseTo(
      previous.remainingDebt + january.totalInterest - january.totalPayment,
      10
    );
  });

  it("reports no rollover when debts never pay off inside the cap", () => {
    const snapshot = makeDebtSnapshot(to, spreadsheet, [
      { name: "Negative Amortization", balance: 10000, minPayment: 100, rate: 0.24 }
    ]);
    const model = to.computeDebtModel(snapshot, spreadsheet, runtime.now);

    expect(model.monthsToPayoff).toBe(360);
    expect(model.sim.rows).toHaveLength(360);
    expect(model.baselineSim.monthsToPayoff).toBe(360);
    expect(model.paidOffMonthIdx).toBe(-1);
    expect(model.hasAnyRollover).toBe(false);
    expect(Object.keys(model.rolloverByYm)).toHaveLength(0);
    expect(model.freedMonthlyPool).toBe(100);
    expect(model.interestSaved).toBe(0);
    expect(model.monthsSaved).toBe(0);
  });

  it("reports an empty debt model when there are no loans", () => {
    const snapshot = makeDebtSnapshot(to, spreadsheet, []);
    const model = to.computeDebtModel(snapshot, spreadsheet, runtime.now);

    expect(model.sim.rows).toEqual([]);
    expect(model.monthsToPayoff).toBe(0);
    expect(model.payoffDateLabel).toBe("N/A");
    expect(model.freedMonthlyPool).toBe(0);
    expect(model.paidOffMonthIdx).toBe(-1);
    expect(model.hasAnyRollover).toBe(false);
  });
});
