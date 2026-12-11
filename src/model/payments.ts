/**
 * Payment and input-frequency rules shared by every scenario amount that is
 * entered per period. The model stays monthly; a finite number of payments per
 * year is converted to a monthly equivalent rather than scheduled on a
 * calendar. CPP and OAS are monthly payments, so they use the income unit
 * toggle only.
 */
export const PAYMENT_FREQUENCIES = [
  "Monthly",
  "SemiMonthly",
  "BiWeekly",
  "Weekly",
] as const;

export type PaymentFrequency = (typeof PAYMENT_FREQUENCIES)[number];

export const SALARY_FREQUENCIES = [
  "Annual",
  ...PAYMENT_FREQUENCIES,
] as const;

export type SalaryFrequency = (typeof SALARY_FREQUENCIES)[number];

export const INCOME_UNITS = ["Monthly", "Annual"] as const;

export type IncomeUnit = (typeof INCOME_UNITS)[number];

const PAYMENTS_PER_YEAR: Readonly<
  Record<PaymentFrequency | "Annual", number>
> = {
  Annual: 1,
  Monthly: 12,
  SemiMonthly: 24,
  BiWeekly: 26,
  Weekly: 52,
};

export function paymentsPerYear(frequency: SalaryFrequency): number {
  return PAYMENTS_PER_YEAR[frequency];
}

/** Monthly equivalent of an amount entered per scheduled payment. */
export function monthlyPaymentEquivalent(
  amount: number,
  frequency: PaymentFrequency,
): number {
  return amount * (PAYMENTS_PER_YEAR[frequency] / 12);
}

/** Annual value of an amount entered per scheduled payment. */
export function annualPaymentTotal(
  amount: number,
  frequency: PaymentFrequency,
): number {
  return amount * PAYMENTS_PER_YEAR[frequency];
}

/** Per-period value of an annual salary, for display and entry. */
export function salaryPerPeriod(
  annualSalary: number,
  frequency: SalaryFrequency,
): number {
  return annualSalary / PAYMENTS_PER_YEAR[frequency];
}

/** Annual salary from an amount entered per pay period. */
export function annualSalaryFromPeriod(
  amount: number,
  frequency: SalaryFrequency,
): number {
  return amount * PAYMENTS_PER_YEAR[frequency];
}

/** Annual value of an income amount entered in a display unit. */
export function annualIncomeAmount(
  amount: number,
  unit: IncomeUnit,
): number {
  return unit === "Monthly" ? amount * 12 : amount;
}

/** Display value of an annual income amount in the chosen unit. */
export function incomeAmountInUnit(
  annualAmount: number,
  unit: IncomeUnit,
): number {
  return unit === "Monthly" ? annualAmount / 12 : annualAmount;
}
