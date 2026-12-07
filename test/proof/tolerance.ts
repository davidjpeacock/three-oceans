/**
 * Floating-point tolerance policy for the proof suite.
 *
 * The proof checks are deliberately tighter than the generated-input property
 * helper. Each invariant names the tolerance that matches its arithmetic:
 *
 * - `rate`: exact comparisons of rates and percentages.
 * - `identity`: closed-form identities evaluated in double precision.
 * - `money`: iterative money sums over a bounded number of months.
 * - `tax`: tax totals accumulated from bracket intervals.
 * - `bisectionNet`: the net-income target reached by a 40-step bisection.
 * - `solverMoney`: a dollar-precision capacity bisection plus its conservative
 *   floor.
 *
 * Absolute and relative limits are combined so a large balance cannot hide a
 * small relative error and a near-zero cancellation cannot demand impossible
 * absolute precision.
 */
export const PROOF_TOLERANCE = {
  rate: 1e-12,
  identity: 1e-9,
  money: 1e-6,
  tax: 1e-7,
  bisectionNet: 1e-4,
  solverMoney: 2,
} as const;

export type ProofTolerance = keyof typeof PROOF_TOLERANCE;

export function assertProofClose(
  actual: number,
  expected: number,
  label: string,
  tolerance: ProofTolerance = "money",
): void {
  const absolute = PROOF_TOLERANCE[tolerance];
  const scale = Math.max(1, Math.abs(actual), Math.abs(expected));
  const allowed = Math.max(absolute, 1e-12 * scale);
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > allowed) {
    throw new Error(
      `${label}: expected ${expected}, got ${actual} (allowed ${allowed})`,
    );
  }
}

export function assertAtLeast(
  actual: number,
  minimum: number,
  label: string,
): void {
  if (!Number.isFinite(actual) || actual < minimum - PROOF_TOLERANCE.identity) {
    throw new Error(`${label}: expected at least ${minimum}, got ${actual}`);
  }
}

export function assertAtMost(
  actual: number,
  maximum: number,
  label: string,
): void {
  if (!Number.isFinite(actual) || actual > maximum + PROOF_TOLERANCE.identity) {
    throw new Error(`${label}: expected at most ${maximum}, got ${actual}`);
  }
}
