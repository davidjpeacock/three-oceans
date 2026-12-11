import fc from "fast-check";
import { describe, it } from "vitest";

import { simulateDebtPayoff } from "../../src/model/debt";
import {
  amortizationMonths,
  amortizedPaymentAmount,
  loanPaymentAmount,
} from "../../src/model/loan";
import {
  PAYMENT_FREQUENCIES,
  monthlyPaymentEquivalent,
} from "../../src/model/payments";
import type { Loan } from "../../src/schema/scenario";
import { loan } from "../fixtures/scenarios";
import { assertClose, runProperty, sum } from "./property-helpers";

const TODAY = "2026-01-15";

const loanArbitrary = fc
  .array(
    fc.record({
      name: fc.constantFrom("Card", "Loan", "Auto"),
      balance: fc.integer({ min: 1, max: 100000 }),
      paymentMode: fc.constant("Payment" as const),
      paymentAmount: fc.integer({ min: 0, max: 2000 }),
      paymentFrequency: fc.constantFrom(...PAYMENT_FREQUENCIES),
      rate: fc.integer({ min: 0, max: 3000 }).map((value) => value / 10000),
      recycleFreedPayment: fc.boolean(),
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

  it("never increases the monthly budget", () => {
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
          let previous = result.rows[0]?.budget ?? 0;
          for (const row of result.rows) {
            if (row.budget > previous + 1e-9) return false;
            previous = row.budget;
          }
          return result.finalBudget <= previous + 1e-9;
        },
      ),
    );
  });

  it("never pays more than the month's budget and general lump sums", () => {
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
          const windfallsByYm = new Map<string, number>();
          for (const entry of lumpSums) {
            const ym = entry.date.slice(0, 7);
            windfallsByYm.set(
              ym,
              (windfallsByYm.get(ym) ?? 0) + Math.max(0, entry.amount),
            );
          }
          return result.rows.every(
            (row) =>
              row.totalPayment <=
              row.budget + (windfallsByYm.get(row.ym) ?? 0) + 1e-6,
          );
        },
      ),
    );
  });

  it("pays every active loan at least its capped minimum", () => {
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
          const balances = new Map(loans.map((loan) => [loan.id, loan.balance]));
          const minimums = new Map(
            loans.map((loan) => [
              loan.id,
              monthlyPaymentEquivalent(
                loanPaymentAmount(loan),
                loan.paymentFrequency,
              ),
            ]),
          );

          for (const row of result.rows) {
            for (const payment of row.perLoan) {
              const start = balances.get(payment.loanId) ?? 0;
              if (start <= 0.005) continue;
              const minimum = minimums.get(payment.loanId) ?? 0;
              const due = Math.min(
                start + payment.interestPaid,
                minimum,
              );
              if (payment.paid < due - 1e-6) return false;
            }
            for (const payment of row.perLoan) {
              balances.set(payment.loanId, payment.endBalance);
            }
          }
          return true;
        },
      ),
    );
  });

  it("round-trips a derived payment back to the term", () => {
    runProperty(
      fc.property(
        fc.integer({ min: 1, max: 500_000 }),
        fc.integer({ min: 0, max: 3_000 }).map((value) => value / 10_000),
        fc.integer({ min: 1, max: 360 }),
        fc.constantFrom(...PAYMENT_FREQUENCIES),
        (balance, rate, months, frequency) => {
          const payment = amortizedPaymentAmount(
            balance,
            rate,
            months,
            frequency,
          );
          const solved = amortizationMonths(
            balance,
            rate,
            payment,
            frequency,
          );
          if (solved === null) return false;
          return Math.abs(solved - months) < 0.01;
        },
      ),
    );
  });

  it("sums the monthly equivalents into the budget", () => {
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
          const expected = sum(
            loans
              .filter((loan) => loan.balance > 0.005)
              .map((loan) =>
                monthlyPaymentEquivalent(
                  loanPaymentAmount(loan),
                  loan.paymentFrequency,
                ),
              ),
          );
          return Math.abs(result.totalMin - expected) < 1e-9;
        },
      ),
    );
  });

  it("never pays off later or costs more with a faster cadence", () => {
    runProperty(
      fc.property(
        fc.integer({ min: 1, max: 50_000 }),
        fc.integer({ min: 0, max: 2_000 }),
        fc.integer({ min: 0, max: 3_000 }),
        (balance, paymentAmount, rateBits) => {
          const rate = rateBits / 10_000;
          const run = (frequency: Loan["paymentFrequency"]) =>
            simulateDebtPayoff(
              [
                loan("l_1", {
                  balance,
                  paymentAmount,
                  paymentFrequency: frequency,
                  rate,
                }),
              ],
              "Avalanche",
              0,
              [],
              TODAY,
            );
          const monthly = run("Monthly");
          for (const frequency of PAYMENT_FREQUENCIES) {
            if (frequency === "Monthly") continue;
            const faster = run(frequency);
            if (faster.monthsToPayoff > monthly.monthsToPayoff) {
              return false;
            }
            if (
              faster.totalInterestPaid >
              monthly.totalInterestPaid + 1e-9
            ) {
              return false;
            }
          }
          return true;
        },
      ),
    );
  });
});
