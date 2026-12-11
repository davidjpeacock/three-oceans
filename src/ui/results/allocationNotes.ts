import type { DrawdownAccount } from "../../model/drawdown";
import type { Scenario } from "../../schema/scenario";

export type RetirementAllocationNote = {
  readonly key: string;
  readonly name: string;
  readonly entryYear: number;
  readonly share: number;
  readonly movedReturn: number;
  readonly remainingReturn: number;
  readonly movedVehicle?: string;
  readonly remainingVehicle?: string;
  readonly blended: number;
};

/**
 * Derived note lines for the retirement section. One line per source account
 * with an allocation; LIRA and DC split halves share the source key, so the
 * first drawdown entry supplies the entry year and the blended return.
 */
export function retirementAllocationNotes(
  scenario: Scenario,
  accounts: readonly DrawdownAccount[],
): RetirementAllocationNote[] {
  const bySource = new Map<string, DrawdownAccount>();
  for (const account of accounts) {
    if (!bySource.has(account.sourceAccountId)) {
      bySource.set(account.sourceAccountId, account);
    }
  }

  const notes: RetirementAllocationNote[] = [];
  for (const account of scenario.accounts) {
    const allocation =
      "retirementAllocation" in account
        ? account.retirementAllocation
        : undefined;
    if (!allocation || allocation.share <= 0) continue;
    const drawdown = bySource.get(account.id);
    if (!drawdown) continue;
    notes.push({
      key: account.id,
      name: account.name,
      entryYear: drawdown.entryYear,
      share: allocation.share,
      movedReturn: allocation.annualReturn,
      remainingReturn: account.annualReturn,
      ...(allocation.vehicle ? { movedVehicle: allocation.vehicle } : {}),
      ...(account.vehicle ? { remainingVehicle: account.vehicle } : {}),
      blended: drawdown.annualReturn,
    });
  }
  return notes;
}
