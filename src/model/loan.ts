import type { Loan } from "../schema/scenario";
import { paymentsPerYear, type PaymentFrequency } from "./payments";

/** Convert a loan term to months. */
export function loanTermMonths(
  term: number,
  unit: "Years" | "Months",
): number {
  return unit === "Years" ? term * 12 : term;
}

/**
 * The per-payment amount that amortizes `balance` over `months` at the annual
 * rate. The engine compounds monthly; the per-payment amount is the monthly
 * payment converted to the selected cadence.
 */
export function amortizedPaymentAmount(
  balance: number,
  annualRate: number,
  months: number,
  frequency: PaymentFrequency,
): number {
  if (balance <= 0 || months <= 0) return 0;
  const monthlyRate = annualRate / 12;
  const monthlyPayment =
    monthlyRate === 0
      ? balance / months
      : (balance * monthlyRate) /
        (1 - Math.pow(1 + monthlyRate, -months));
  return monthlyPayment / (paymentsPerYear(frequency) / 12);
}

/** The scheduled per-payment amount for either loan input mode. */
export function loanPaymentAmount(loan: Loan): number {
  if (loan.paymentMode === "Payment") return loan.paymentAmount;
  return amortizedPaymentAmount(
    loan.balance,
    loan.rate,
    loanTermMonths(loan.amortizationTerm, loan.termUnit),
    loan.paymentFrequency,
  );
}

/**
 * The number of months a per-payment amount needs to amortize `balance` at the
 * annual rate. Returns null when the payment does not cover the interest.
 */
export function amortizationMonths(
  balance: number,
  annualRate: number,
  paymentAmount: number,
  frequency: PaymentFrequency,
): number | null {
  if (balance <= 0 || paymentAmount <= 0) return null;
  const monthlyPayment =
    paymentAmount * (paymentsPerYear(frequency) / 12);
  const monthlyRate = annualRate / 12;
  if (monthlyRate === 0) return balance / monthlyPayment;
  const monthlyInterest = balance * monthlyRate;
  if (monthlyPayment <= monthlyInterest) return null;
  const months =
    -Math.log(1 - monthlyInterest / monthlyPayment) /
    Math.log(1 + monthlyRate);
  return Number.isFinite(months) && months > 0 ? months : null;
}
