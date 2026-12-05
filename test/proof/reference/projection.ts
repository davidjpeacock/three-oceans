export function monthlyRate(annualReturn: number): number {
  return Math.pow(1 + annualReturn, 1 / 12) - 1;
}

/**
 * Closed form for start-of-month contributions:
 * B_n = B0(1+r)^n + C(1+r)((1+r)^n - 1) / r.
 */
export function compoundBalance(
  initialBalance: number,
  monthlyContribution: number,
  annualReturn: number,
  months: number,
): number {
  if (months <= 0) return initialBalance;
  const rate = monthlyRate(annualReturn);
  if (Math.abs(rate) < 1e-15) {
    return initialBalance + monthlyContribution * months;
  }
  const growth = Math.pow(1 + rate, months);
  return (
    initialBalance * growth +
    monthlyContribution * (1 + rate) * ((growth - 1) / rate)
  );
}

export type ReferenceLump = {
  /** One-based month offset from the projection start. */
  readonly month: number;
  readonly amount: number;
};

/**
 * Independent recurrence for a single account. It is used for small exhaustive
 * spaces where the closed form does not apply because a flow can hit the zero
 * floor.
 */
export function referenceProjectionBalance(
  initialBalance: number,
  monthlyContribution: number,
  annualReturn: number,
  months: number,
  lumps: readonly ReferenceLump[] = [],
): number {
  const rate = monthlyRate(annualReturn);
  let balance = initialBalance;
  for (let month = 1; month <= months; month += 1) {
    const lump = lumps
      .filter((entry) => entry.month === month)
      .reduce((sum, entry) => sum + entry.amount, 0);
    const base = Math.max(0, balance + monthlyContribution + lump);
    balance = base + base * rate;
  }
  return balance;
}

export function referenceProjectionSeries(
  initialBalance: number,
  monthlyContribution: number,
  annualReturn: number,
  months: number,
  lumps: readonly ReferenceLump[] = [],
): number[] {
  const rate = monthlyRate(annualReturn);
  let balance = initialBalance;
  const series: number[] = [];
  for (let month = 1; month <= months; month += 1) {
    const lump = lumps
      .filter((entry) => entry.month === month)
      .reduce((sum, entry) => sum + entry.amount, 0);
    const base = Math.max(0, balance + monthlyContribution + lump);
    balance = base + base * rate;
    series.push(balance);
  }
  return series;
}
