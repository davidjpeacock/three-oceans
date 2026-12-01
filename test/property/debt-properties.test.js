import fc from "fast-check";
import { describe, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";
import { runProperty, sum } from "./property-helpers.js";

function assertClose(actual, expected, label) {
  // Debt balances are dollar amounts; allow a few cents for floating-point
  // and overpayment rounding while still catching meaningful drift.
  const tolerance = Math.max(0.05, 1e-6 * Math.max(1, Math.abs(actual), Math.abs(expected)));
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

describe("debt property invariants", () => {
  const spreadsheet = new FakeSpreadsheet("America/Toronto");
  const runtime = createRuntime({ spreadsheet });
  const { to } = runtime;

  const loan = fc.record({
    name: fc.constantFrom("Card", "Loan", "Auto"),
    balance: fc.integer({ min: 1, max: 100000 }),
    minPayment: fc.integer({ min: 0, max: 2000 }),
    rate: fc.integer({ min: 0, max: 3000 }).map((value) => value / 10000)
  });

  const loans = fc.array(loan, { minLength: 1, maxLength: 4 });
  const strategy = fc.constantFrom("Avalanche", "Snowball");
  const topUp = fc.integer({ min: 0, max: 2000 });
  const lumps = fc.array(
    fc.record({
      dateVal: fc.constantFrom("2026-02", "2026-06", "2027-01"),
      amountVal: fc.integer({ min: 0, max: 50000 }),
      targetVal: fc.constant("")
    }),
    { maxLength: 2 }
  );

  const simulate = (generatedLoans, generatedStrategy, generatedTopUp, generatedLumps) =>
    to.simulateDebtPayoff_(
      generatedLoans,
      generatedStrategy,
      generatedTopUp,
      generatedLumps,
      spreadsheet,
      runtime.now
    );

  it("conserves the remaining-balance identity across every row", () => {
    runProperty(
      fc.property(loans, strategy, topUp, lumps, (generatedLoans, generatedStrategy, generatedTopUp, generatedLumps) => {
        const result = simulate(generatedLoans, generatedStrategy, generatedTopUp, generatedLumps);
        const initialBalance = sum(generatedLoans.map((entry) => entry.balance));
        let previousRemaining = initialBalance;
        let cumulativeInterest = 0;

        if (result.rows.length > 360) throw new Error("more than 360 rows generated");

        for (const row of result.rows) {
          if (row.remainingDebt < -0.005) {
            throw new Error(`negative remaining debt: ${row.remainingDebt}`);
          }
          if (row.totalPayment < -1e-9 || row.totalPrincipal < -1e-9) {
            throw new Error("negative payment or principal");
          }

          assertClose(
            row.remainingDebt,
            previousRemaining + row.totalInterest - row.totalPayment,
            "remaining debt identity"
          );
          assertClose(
            row.cumulativeInterest,
            cumulativeInterest + row.totalInterest,
            "cumulative interest"
          );

          previousRemaining = row.remainingDebt;
          cumulativeInterest = row.cumulativeInterest;
        }

        assertClose(result.totalInterestPaid, cumulativeInterest, "total interest");
        assertClose(result.monthsToPayoff, result.rows.length, "months to payoff");
        if (result.rows.length > 0 && result.rows[result.rows.length - 1].remainingDebt <= 0.005) {
          if (Math.abs(result.rows[result.rows.length - 1].remainingDebt) > 1e-6) {
            throw new Error("paid-off schedule has a non-zero final balance");
          }
        }
        return true;
      })
    );
  });

  it("never charges interest when every loan has a 0% APR", () => {
    const zeroRateLoans = loans.map((entries) =>
      entries.map((entry) => ({ ...entry, rate: 0 }))
    );

    runProperty(
      fc.property(zeroRateLoans, strategy, topUp, (generatedLoans, generatedStrategy, generatedTopUp) => {
        const result = simulate(generatedLoans, generatedStrategy, generatedTopUp, []);
        return result.totalInterestPaid === 0 && result.rows.every((row) => row.totalInterest === 0);
      })
    );
  });

  it("does not reduce the balance when payment is below accrued interest", () => {
    runProperty(
      fc.property(loans, strategy, topUp, (generatedLoans, generatedStrategy, generatedTopUp) => {
        const result = simulate(generatedLoans, generatedStrategy, generatedTopUp, []);
        let previous = sum(generatedLoans.map((entry) => entry.balance));

        for (const row of result.rows) {
          if (
            row.totalPayment < row.totalInterest - 1e-9 &&
            row.remainingDebt < previous - 0.01
          ) {
            return false;
          }
          previous = row.remainingDebt;
        }
        return true;
      })
    );
  });
});
