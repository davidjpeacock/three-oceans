import fc from "fast-check";

export const PROPERTY_SEED = Number(process.env.PROPERTY_SEED ?? 20261130);
export const PROPERTY_RUNS = Number(process.env.PROPERTY_RUNS ?? 100);

export function runProperty<Ts>(
  property: fc.IProperty<Ts>,
  options: fc.Parameters<Ts> = {},
): void {
  fc.assert(
    property,
    Object.assign(
      {
        seed: PROPERTY_SEED,
        numRuns: PROPERTY_RUNS,
      },
      options,
    ),
  );
}

export function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

export function assertClose(
  actual: number,
  expected: number,
  label: string,
  absoluteTolerance = 0.05,
): void {
  const tolerance = Math.max(
    absoluteTolerance,
    1e-9 * Math.max(1, Math.abs(actual), Math.abs(expected)),
  );
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}
