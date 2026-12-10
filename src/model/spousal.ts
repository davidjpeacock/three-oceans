import type { Account } from "../schema/scenario";

/**
 * The spousal RRSP rule in ITA 146(8.3), not the general attribution regime.
 * Contributions are tracked by calendar year and consumed oldest first. The
 * statute sets the window and the cap; the consumption order is the documented
 * modelling convention from doc/METHODOLOGY.md.
 */
export type ContributionHistory = ReadonlyMap<number, number>;

/** The contributor named by an RRSP, or null when the account has none. */
export function spousalContributor(account: Account): string | null {
  if (account.type !== "RRSP") return null;
  return account.contributor ?? account.owner;
}

/** The withdrawal year and the two preceding calendar years. */
export function attributionWindow(withdrawalYear: number): readonly number[] {
  return [withdrawalYear - 2, withdrawalYear - 1, withdrawalYear];
}

/** Un-attributed contributions inside a withdrawal year's window. */
export function contributionRoom(
  history: ContributionHistory | undefined,
  withdrawalYear: number,
): number {
  if (!history) return 0;
  return attributionWindow(withdrawalYear).reduce(
    (sum, year) => sum + (history.get(year) ?? 0),
    0,
  );
}

export function addContribution(
  history: Map<number, number>,
  year: number,
  amount: number,
): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
  history.set(year, (history.get(year) ?? 0) + amount);
}

/**
 * Consume up to `amount` from the window, oldest year first. Returns the
 * attributed amount and leaves any remainder outside the window untouched.
 */
export function consumeContribution(
  history: Map<number, number>,
  withdrawalYear: number,
  amount: number,
): number {
  let remaining = Math.max(0, amount);
  let attributed = 0;
  for (const year of attributionWindow(withdrawalYear)) {
    if (remaining <= 0) break;
    const available = history.get(year) ?? 0;
    if (available <= 0) continue;
    const used = Math.min(available, remaining);
    history.set(year, available - used);
    attributed += used;
    remaining -= used;
  }
  return attributed;
}
