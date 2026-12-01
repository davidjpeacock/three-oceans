import fc from "fast-check";

// Deterministic by default so CI failures are reproducible. Set
// PROPERTY_SEED (and optionally PROPERTY_RUNS) locally to explore more cases.
export const PROPERTY_SEED = Number(process.env.PROPERTY_SEED || 20261130);
export const PROPERTY_RUNS = Number(process.env.PROPERTY_RUNS || 200);

export function runProperty(property, options = {}) {
  fc.assert(
    property,
    Object.assign(
      {
        seed: PROPERTY_SEED,
        numRuns: PROPERTY_RUNS
      },
      options
    )
  );
}

export function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}
