import type { AccountType } from "../schema/scenario";

const ALWAYS_IN_DRAWDOWN: ReadonlySet<AccountType> = new Set([
  "RRSP",
  "RRIF",
  "LIRA",
  "LIF",
  "DC",
  "RDSP",
]);

/**
 * The fields the membership rule reads. A scenario `Account` and a form
 * `AccountDraft` both provide them, so the rule stays in one place.
 */
export type DrawdownMembership = {
  readonly type: AccountType;
  readonly retirement?: boolean;
};

/**
 * The single membership rule (D13). `type` is legal fact; `retirement` is
 * intent and exists only for a TFSA. Non-Registered accounts and FHSAs are
 * projection-only: the FHSA must be transferred or withdrawn before drawdown.
 */
export function entersDrawdown(account: DrawdownMembership): boolean {
  switch (account.type) {
    case "RRSP":
    case "RRIF":
    case "LIRA":
    case "LIF":
    case "DC":
    case "RDSP":
      return ALWAYS_IN_DRAWDOWN.has(account.type);
    case "TFSA":
      return account.retirement === true;
    case "FHSA":
    case "Non-Registered":
      return false;
  }
}
