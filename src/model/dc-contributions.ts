import type { Account } from "../schema/scenario";
import { addMonths, type YearMonth } from "./dates";

export type DcAccount = Extract<Account, { type: "DC" }>;

export type DcContributionFlows = {
  /** Employee contribution in the projection month. */
  readonly employeeMonthly: number;
  /** Employer contribution in the projection month, before the annual cap. */
  readonly employerMonthly: number;
  /** Annual employer cap in dollars, or null when the plan has no cap. */
  readonly employerAnnualCap: number | null;
};

/**
 * Resolve a DC account's contribution basis into monthly dollars. The employee
 * and employer shares share one basis; the cap has its own. The inactive unit is
 * retained in the scenario but is never read here. Salary and the cap are
 * nominal annual figures; percentage contributions are spread evenly over
 * twelve months.
 */
export function dcContributionFlows(
  account: DcAccount,
): DcContributionFlows {
  const earnings = account.pensionableEarnings ?? 0;
  const percentBasis = account.contributionBasis === "Percent";
  const employeeMonthly = percentBasis
    ? (earnings * (account.employeeContributionPercent ?? 0)) / 12
    : account.monthlyContribution;
  const employerMonthly = percentBasis
    ? (earnings * (account.employerContributionPercent ?? 0)) / 12
    : account.employerMonthlyContribution;

  let employerAnnualCap: number | null = null;
  if (account.employerCapBasis === "Percent") {
    if (account.employerAnnualCapPercent !== undefined) {
      employerAnnualCap = earnings * account.employerAnnualCapPercent;
    }
  } else if (account.employerAnnualCap !== undefined) {
    employerAnnualCap = account.employerAnnualCap;
  }

  return { employeeMonthly, employerMonthly, employerAnnualCap };
}

/**
 * The month in which the annual employer cap is reached, or null when it is not
 * reached in the projection's first calendar year. Amounts are flat in nominal
 * terms and the cap resets each January, so a cap not reached in that first
 * calendar year is never reached. A zero cap is reached in the start month.
 */
export function dcCapReachedMonth(
  startMonth: YearMonth,
  annualCap: number,
  employerMonthly: number,
): string | null {
  if (!(employerMonthly > 0)) return null;
  if (annualCap <= 0) return startMonth.ym;
  const monthsNeeded = Math.ceil(annualCap / employerMonthly - 1e-9);
  const monthsLeftInYear = 13 - startMonth.month;
  return monthsNeeded > monthsLeftInYear
    ? null
    : addMonths(startMonth, monthsNeeded - 1).ym;
}
