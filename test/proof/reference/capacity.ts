/**
 * Independent reference for the income-capacity solve.
 *
 * A constant withdrawal at the start of each year, followed by growth at
 * `annualRate`, exhausts `opening` after `years` when its present value equals
 * the opening balance. That is the annuity-due identity:
 *
 *   W · Σₖ₌₀ⁿ⁻¹ (1 + r)⁻ᵏ = opening
 *
 * This applies only where tax, government benefits, DB pensions, and mandatory
 * minimums are all zero, which is why the proof pairs it with a single TFSA.
 */
export function referenceSustainableIncome(
  opening: number,
  annualRate: number,
  years: number,
): number {
  if (years <= 0) return 0;
  if (annualRate === 0) return opening / years;
  const discount = 1 / (1 + annualRate);
  return (opening * (1 - discount)) / (1 - Math.pow(discount, years));
}
