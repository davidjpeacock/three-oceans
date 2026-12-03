import type { Account, AccountType } from "../schema/scenario";

const ALWAYS_IN_DRAWDOWN: ReadonlySet<AccountType> = new Set([
  "RRSP",
  "RRIF",
  "LIRA",
  "LIF",
]);

/**
 * The single membership rule (D13). `type` is legal fact; `retirement` is
 * intent and exists only for a TFSA. Non-Registered accounts are projection-only
 * in v1 because the drawdown engine has no taxable-account model.
 */
export function entersDrawdown(account: Account): boolean {
  switch (account.type) {
    case "RRSP":
    case "RRIF":
    case "LIRA":
    case "LIF":
      return ALWAYS_IN_DRAWDOWN.has(account.type);
    case "TFSA":
      return account.retirement;
    case "Non-Registered":
      return false;
  }
}
