/**
 * Home-purchase program parameters. These are data, not scattered constants:
 * the HBP maximum and the temporary repayment relief have changed before, and
 * the FHSA limits are statutory. Change them here with the methodology and the
 * proof suite.
 */
export const HBP_CONFIG = {
  /** Maximum withdrawal per participation for withdrawals after 2024-04-16. */
  maxWithdrawal: 60_000,
  repaymentYears: 15,
  /** First withdrawal before 2022: repayment starts in the second year after. */
  standardStartOffset: 2,
  /** Temporary relief: first withdrawal 2022–2028 starts in the fifth year after. */
  reliefStartOffset: 5,
  reliefFirstYear: 2022,
  reliefLastYear: 2028,
  /** The earliest withdrawal year that no longer needs the pre-2022 offset. */
  firstModernYear: 2022,
  maxRepaymentAge: 71,
  maxWithdrawalAge: 71,
  /** Contributions in the 89 days before a withdrawal may not be deductible. */
  contributionHoldingDays: 90,
} as const;

export const FHSA_CONFIG = {
  annualLimit: 8_000,
  lifetimeLimit: 40_000,
  carryforwardLimit: 8_000,
  /** Maximum participation period: 15 years from the first account opening. */
  maxParticipationYears: 15,
  maxAge: 71,
  /** All FHSAs close by the end of the year after the first qualifying withdrawal. */
  closeYearsAfterFirstWithdrawal: 1,
  firstAvailableMonth: "2023-04",
  minimumOpeningAge: 18,
} as const;

/**
 * The first year an HBP repayment is required. A 2022–2028 first withdrawal
 * gets the temporary three-year deferral; every other year starts in year two.
 */
export function hbpRepaymentStartYear(withdrawalYear: number): number {
  const relief =
    withdrawalYear >= HBP_CONFIG.reliefFirstYear &&
    withdrawalYear <= HBP_CONFIG.reliefLastYear;
  return (
    withdrawalYear +
    (relief ? HBP_CONFIG.reliefStartOffset : HBP_CONFIG.standardStartOffset)
  );
}
