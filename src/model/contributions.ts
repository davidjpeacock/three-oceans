import type { Account } from "../schema/scenario";
import { addMonths, type YearMonth } from "./dates";
import { annualDcSalary } from "./income";
import { monthlyPaymentEquivalent } from "./payments";

export type DcAccount = Extract<Account, { type: "DC" }>;

/** Account types that accept regular contributions in the projection. */
export const CONTRIBUTION_ACCOUNT_TYPES = [
  "RRSP",
  "DC",
  "TFSA",
  "FHSA",
  "RDSP",
  "Non-Registered",
] as const;

export type ContributionAccountType =
  (typeof CONTRIBUTION_ACCOUNT_TYPES)[number];

export type ContributionAccount = Extract<
  Account,
  { type: ContributionAccountType }
>;

const CONTRIBUTION_TYPES: ReadonlySet<ContributionAccountType> = new Set(
  CONTRIBUTION_ACCOUNT_TYPES,
);

/** True when the account accepts regular contributions. */
export function isContributionAccount(
  account: Account,
): account is ContributionAccount {
  return CONTRIBUTION_TYPES.has(account.type as ContributionAccountType);
}

export type ContributionFlows = {
  /** Employee contribution in the projection month. */
  readonly employeeMonthly: number;
  /** Employer contribution in the projection month, before the annual cap. */
  readonly employerMonthly: number;
  /** Annual employer cap in dollars, or null when the plan has no cap. */
  readonly employerAnnualCap: number | null;
};

export type DcContributionFlows = ContributionFlows;

/**
 * Resolve a DC account's contribution basis into monthly dollars. The employee
 * and employer shares share one basis; the cap has its own. Dollar amounts are
 * entered per scheduled payment and converted to a monthly equivalent.
 * Percentage contributions are shares of annual salary and are spread evenly
 * over twelve months; the pay frequency is display metadata only.
 */
export function dcContributionFlows(
  account: DcAccount,
): ContributionFlows {
  const earnings = annualDcSalary(account);
  const percentBasis = account.contributionBasis === "Percent";
  const employeeMonthly = percentBasis
    ? (earnings * (account.employeeContributionPercent ?? 0)) / 12
    : monthlyPaymentEquivalent(
        account.contributionAmount,
        account.contributionFrequency,
      );
  const employerMonthly = percentBasis
    ? (earnings * (account.employerContributionPercent ?? 0)) / 12
    : monthlyPaymentEquivalent(
        account.employerContributionAmount,
        account.contributionFrequency,
      );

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
 * Contribution flows for every account type. Non-DC accounts have no employer
 * share or cap; their employee amount is converted from the entered payment
 * frequency. RRIF, LIRA, and LIF accounts do not accept regular contributions.
 */
export function accountContributionFlows(
  account: Account,
): ContributionFlows {
  if (!isContributionAccount(account)) {
    return {
      employeeMonthly: 0,
      employerMonthly: 0,
      employerAnnualCap: null,
    };
  }
  if (account.type === "DC") return dcContributionFlows(account);
  return {
    employeeMonthly: monthlyPaymentEquivalent(
      account.contributionAmount,
      account.contributionFrequency,
    ),
    employerMonthly: 0,
    employerAnnualCap: null,
  };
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
