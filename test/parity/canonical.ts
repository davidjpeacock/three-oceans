import { createHash } from "node:crypto";

export const CANONICAL_DECIMALS = 6;

export type CanonicalValue = number | string | boolean;

/**
 * Match the extractor's canonical form exactly: fixed six decimal places, not
 * significant digits. Near-zero cancellation noise (e.g. 6.6e-8 vs 6.7e-8) is
 * financially irrelevant but can be a large relative difference, so relative
 * rounding is unsafe across V8 versions.
 */
export function canonicalNumber(value: number): number {
  if (!Number.isFinite(value)) {
    throw new Error(`Cannot canonicalise non-finite number: ${value}`);
  }
  return Number(value.toFixed(CANONICAL_DECIMALS));
}

export function canonicalValue(value: unknown): CanonicalValue | undefined {
  if (value === "" || value === undefined || value === null) return undefined;
  return typeof value === "number" ? canonicalNumber(value) : (value as CanonicalValue);
}

export function canonicalValues(
  values: Readonly<Record<string, unknown>>,
): Record<string, CanonicalValue> {
  const result: Record<string, CanonicalValue> = {};
  Object.keys(values)
    .sort()
    .forEach((key) => {
      const value = canonicalValue(values[key]);
      if (value !== undefined) result[key] = value;
    });
  return result;
}

export function hashValues(
  values: Readonly<Record<string, unknown>>,
): string {
  return createHash("sha256")
    .update(JSON.stringify(canonicalValues(values)))
    .digest("hex")
    .slice(0, 16);
}

export function selectValues(
  values: Readonly<Record<string, unknown>>,
  columns: readonly string[],
): Record<string, unknown> {
  const selected: Record<string, unknown> = {};
  columns.forEach((column) => {
    if (column in values) selected[column] = values[column];
  });
  return selected;
}
