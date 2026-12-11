import { describe, expect, it } from "vitest";

import { simulateDebtPayoff } from "../../src/model/debt";
import {
  amortizationMonths,
  amortizedPaymentAmount,
  loanPaymentAmount,
} from "../../src/model/loan";
import type { Loan, PaymentLoan, TermLoan } from "../../src/schema/scenario";

const TODAY = "2026-01-15";

function termLoan(overrides: Partial<TermLoan> = {}): TermLoan {
  return {
    id: "l_1",
    name: "Mortgage",
    balance: 500_000,
    paymentMode: "Term",
    paymentFrequency: "Monthly",
    amortizationTerm: 25,
    termUnit: "Years",
    rate: 0.05,
    recycleFreedPayment: true,
    ...overrides,
  };
}

function paymentLoan(
  paymentAmount: number,
  overrides: Partial<PaymentLoan> = {},
): PaymentLoan {
  return {
    id: "l_1",
    name: "Mortgage",
    balance: 500_000,
    paymentMode: "Payment",
    paymentFrequency: "Monthly",
    paymentAmount,
    rate: 0.05,
    recycleFreedPayment: true,
    ...overrides,
  };
}

function simulate(loan: Loan) {
  return simulateDebtPayoff([loan], "Avalanche", 0, [], TODAY);
}

describe("loan term mode", () => {
  it("derives the monthly payment for a 25-year mortgage", () => {
    expect(loanPaymentAmount(termLoan())).toBeCloseTo(2_922.950_207_5, 6);
  });

  it("converts the derived monthly payment to the selected frequency", () => {
    const monthly = loanPaymentAmount(termLoan());
    expect(
      loanPaymentAmount(termLoan({ paymentFrequency: "BiWeekly" })),
    ).toBeCloseTo((monthly * 12) / 26, 9);
    expect(
      loanPaymentAmount(termLoan({ paymentFrequency: "SemiMonthly" })),
    ).toBeCloseTo((monthly * 12) / 24, 9);
    expect(
      loanPaymentAmount(termLoan({ paymentFrequency: "Weekly" })),
    ).toBeCloseTo((monthly * 12) / 52, 9);
  });

  it("handles a zero rate as balance divided by the number of payments", () => {
    expect(
      loanPaymentAmount(
        termLoan({
          balance: 120_000,
          rate: 0,
          amortizationTerm: 25,
          termUnit: "Years",
        }),
      ),
    ).toBeCloseTo(400, 9);
    expect(
      loanPaymentAmount(
        termLoan({
          balance: 120_000,
          rate: 0,
          amortizationTerm: 300,
          termUnit: "Months",
          paymentFrequency: "BiWeekly",
        }),
      ),
    ).toBeCloseTo((400 * 12) / 26, 9);
  });

  it("treats a months term as months, not years", () => {
    expect(
      loanPaymentAmount(
        termLoan({ balance: 12_000, rate: 0, amortizationTerm: 24, termUnit: "Months" }),
      ),
    ).toBeCloseTo(500, 9);
  });

  it("pays off exactly at the end of the term", () => {
    const result = simulate(termLoan());
    expect(result.monthsToPayoff).toBe(300);
    expect(result.rows.at(-1)?.remainingDebt).toBeCloseTo(0, 6);
  });

  it("matches a payment-mode loan with the same derived payment", () => {
    const term = termLoan();
    const payment = paymentLoan(loanPaymentAmount(term));
    const termResult = simulate(term);
    const paymentResult = simulate(payment);
    expect(paymentResult.monthsToPayoff).toBe(termResult.monthsToPayoff);
    expect(paymentResult.rows.length).toBe(termResult.rows.length);
    expect(paymentResult.totalMin).toBeCloseTo(termResult.totalMin, 9);
    expect(paymentResult.rows.at(-1)?.cumulativeInterest).toBeCloseTo(
      termResult.rows.at(-1)?.cumulativeInterest ?? 0,
      6,
    );
  });

  it("solves for the term from a known payment", () => {
    const payment = loanPaymentAmount(termLoan());
    expect(
      amortizationMonths(500_000, 0.05, payment, "Monthly"),
    ).toBeCloseTo(300, 6);
    expect(amortizationMonths(120_000, 0, 400, "Monthly")).toBeCloseTo(
      300,
      9,
    );
    expect(amortizationMonths(500_000, 0.05, 1_000, "Monthly")).toBeNull();
  });

  it("keeps the monthly payment equivalent aligned with the derived amount", () => {
    const term = termLoan({ paymentFrequency: "BiWeekly" });
    const result = simulate(term);
    expect(result.totalMin).toBeCloseTo(
      amortizedPaymentAmount(500_000, 0.05, 300, "Monthly"),
      9,
    );
  });
});
