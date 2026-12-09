import fc from "fast-check";
import { describe, it } from "vitest";

import { simulateDebtPayoff } from "../../src/model/debt";
import type { Loan } from "../../src/schema/scenario";
import { assertClose, runProperty, sum } from "./property-helpers";

const TODAY = "2026-01-15";

const loanArbitrary = fc
  .array(
    fc.record({
      name: fc.constantFrom("Card", "Loan", "Auto"),
      balance: fc.integer({ min: 1, max: 100000 }),
      minPayment: fc.integer({ min: 0, max: 2000 }),
      rate: fc.integer({ min: 0, max: 3000 }).map((value) => value / 10000),
    }),
    { minLength: 1, maxLength: 4 },
  )
  .map((entries) =>
    entries.map(
      (entry, index): Loan => ({
        id: `l_${index + 1}`,
        ...entry,
      }),
    ),
  );

const strategy = fc.constantFrom("Avalanche", "Snowball");
const topUp = fc.integer({ min: 0, max: 2000 });
const lumps = fc.array(
  fc.record({
    id: fc.string({ minLength: 1, maxLength: 8 }),
    date: fc.constantFrom("2026-02", "2026-06", "2027-01"),
    amount: fc.integer({ min: 0, max: 50000 }),
    target: fc.constant(null),
  }),
  { maxLength: 2 },
);

describe("debt property invariants", () => {
  it("conserves the remaining-balance identity across every row", () => {
    runProperty(
      fc.property(
        loanArbitrary,
        strategy,
        topUp,
        lumps,
        (loans, selectedStrategy, monthlyTopUp, lumpSums) => {
          const result = simulateDebtPayoff(
            loans,
            selectedStrategy,
            monthlyTopUp,
            lumpSums,
            TODAY,
          );
          const initialBalance = sum(loans.map((loan) => loan.balance));
          let previousRemaining = initialBalance;
          let cumulativeInterest = 0;

          if (result.rows.length > 360) {
            throw new Error("more than 360 rows generated");
          }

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
              "remaining debt identity",
            );
            assertClose(
              row.cumulativeInterest,
              cumulativeInterest + row.totalInterest,
              "cumulative interest",
            );
            previousRemaining = row.remainingDebt;
            cumulativeInterest = row.cumulativeInterest;
          }

          assertClose(
            result.totalInterestPaid,
            cumulativeInterest,
            "total interest",
          );
          if (result.monthsToPayoff !== result.rows.length) {
            throw new Error("months to payoff does not match row count");
          }
          return true;
        },
      ),
    );
  });

  it("reconciles per-loan balances and interest with the row totals", () => {
    runProperty(
      fc.property(
        loanArbitrary,
        strategy,
        topUp,
        lumps,
        (loans, selectedStrategy, monthlyTopUp, lumpSums) => {
          const result = simulateDebtPayoff(
            loans,
            selectedStrategy,
            monthlyTopUp,
            lumpSums,
            TODAY,
          );
          const cumulativeByLoan = new Map<string, number>();

          for (const row of result.rows) {
            let balanceTotal = 0;
            let interestTotal = 0;
            for (const payment of row.perLoan) {
              balanceTotal += payment.endBalance;
              const cumulative =
                (cumulativeByLoan.get(payment.loanId) ?? 0) +
                payment.interestPaid;
              cumulativeByLoan.set(payment.loanId, cumulative);
              interestTotal += cumulative;
            }
            assertClose(
              balanceTotal,
              row.remainingDebt,
              "per-loan balance total",
            );
            assertClose(
              interestTotal,
              row.cumulativeInterest,
              "per-loan cumulative interest",
            );
          }
          return true;
        },
      ),
    );
  });

  it("never charges interest when every loan has a 0% APR", () => {
    runProperty(
      fc.property(
        loanArbitrary,
        strategy,
        topUp,
        (loans, selectedStrategy, monthlyTopUp) => {
          const zeroRateLoans = loans.map((loan) => ({ ...loan, rate: 0 }));
          const result = simulateDebtPayoff(
            zeroRateLoans,
            selectedStrategy,
            monthlyTopUp,
            [],
            TODAY,
          );
          return (
            result.totalInterestPaid === 0 &&
            result.rows.every((row) => row.totalInterest === 0)
          );
        },
      ),
    );
  });

  it("does not reduce the balance when payment is below accrued interest", () => {
    runProperty(
      fc.property(
        loanArbitrary,
        strategy,
        topUp,
        (loans, selectedStrategy, monthlyTopUp) => {
          const result = simulateDebtPayoff(
            loans,
            selectedStrategy,
            monthlyTopUp,
            [],
            TODAY,
          );
          let previous = sum(loans.map((loan) => loan.balance));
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
        },
      ),
    );
  });
});
