/**
 * Independent reference for the spousal RRSP rule in doc/METHODOLOGY.md. It
 * deliberately does not import src/model/spousal.ts. Contributions are kept by
 * calendar year and consumed oldest first.
 */
export type ReferenceContribution = {
  readonly year: number;
  readonly amount: number;
};

export class SpousalReferenceLedger {
  private readonly remaining = new Map<number, number>();

  constructor(contributions: readonly ReferenceContribution[]) {
    contributions.forEach(({ year, amount }) => {
      if (amount <= 0) return;
      this.remaining.set(year, (this.remaining.get(year) ?? 0) + amount);
    });
  }

  room(withdrawalYear: number): number {
    let total = 0;
    for (const year of this.window(withdrawalYear)) {
      total += this.remaining.get(year) ?? 0;
    }
    return total;
  }

  withdraw(
    withdrawalYear: number,
    amount: number,
  ): { readonly attributed: number; readonly own: number } {
    let left = Math.max(0, amount);
    let attributed = 0;
    for (const year of this.window(withdrawalYear)) {
      if (left <= 0) break;
      const available = this.remaining.get(year) ?? 0;
      const used = Math.min(available, left);
      this.remaining.set(year, available - used);
      attributed += used;
      left -= used;
    }
    return { attributed, own: amount - attributed };
  }

  private window(withdrawalYear: number): readonly number[] {
    return [withdrawalYear - 2, withdrawalYear - 1, withdrawalYear];
  }
}
