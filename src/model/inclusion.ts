import type { Account, AccountType } from "../schema/scenario";

const ALWAYS_IN_DRAWDOWN: ReadonlySet<AccountType> = new Set([
  "RRSP",
  "RRIF",
  "LIRA",
  "LIF",
  "DC",
]);

/**
 * The single membership rule (D13). `type` is legal fact; `retirement` is
 * intent and exists only for a TFSA. Non-Registered accounts and FHSAs are
 * projection-only: the FHSA must be transferred or withdrawn before drawdown.
 */
export function entersDrawdown(account: Account): boolean {
  switch (account.type) {
    case "RRSP":
    case "RRIF":
    case "LIRA":
    case "LIF":
    case "DC":
      return ALWAYS_IN_DRAWDOWN.has(account.type);
    case "TFSA":
      return account.retirement;
    case "FHSA":
    case "Non-Registered":
      return false;
  }
}
