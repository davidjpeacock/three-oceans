import type { LifJurisdiction } from "../../../src/schema/scenario";

export type LifFamily = "standard" | "mb-ns" | "federal" | "qc";

/**
 * The documented LIF schedules group jurisdictions into four families. The
 * proof checks the accessor's age floor, index selection, family mapping, and
 * monotonicity; the table values themselves are tax data and are anchored
 * separately at statutory ages.
 */
export function lifFamily(jurisdiction: LifJurisdiction): LifFamily {
  if (jurisdiction === "QC") return "qc";
  if (jurisdiction === "MB" || jurisdiction === "NS") return "mb-ns";
  if (
    jurisdiction === "FED" ||
    jurisdiction === "YT" ||
    jurisdiction === "NT" ||
    jurisdiction === "NU"
  ) {
    return "federal";
  }
  return "standard";
}

export const LIF_ANCHORS: Readonly<
  Record<LifFamily, Readonly<Record<number, number>>>
> = {
  standard: {
    50: 0.0623,
    55: 0.0651,
    65: 0.0738,
    71: 0.0845,
    90: 1,
    100: 1,
  },
  "mb-ns": {
    50: 0.061,
    55: 0.064,
    65: 0.072,
    71: 0.081,
    90: 0.2,
    100: 0.2,
  },
  federal: {
    50: 0.0488,
    55: 0.051,
    65: 0.0591,
    71: 0.0696,
    90: 1,
    100: 1,
  },
  qc: {
    50: 0.06,
    55: 1,
    65: 1,
    71: 1,
    90: 1,
    100: 1,
  },
};

export function referenceCraRate(age: number): number {
  const capped = Math.min(Math.max(50, age), 95);
  if (capped <= 70) return 1 / (90 - capped);
  const table: Readonly<Record<number, number>> = {
    71: 0.0528,
    72: 0.054,
    73: 0.0553,
    74: 0.0567,
    75: 0.0582,
    76: 0.0598,
    77: 0.0617,
    78: 0.0636,
    79: 0.0658,
    80: 0.0682,
    81: 0.0708,
    82: 0.0738,
    83: 0.0771,
    84: 0.0808,
    85: 0.0851,
    86: 0.0899,
    87: 0.0955,
    88: 0.1021,
    89: 0.1099,
    90: 0.1192,
    91: 0.1306,
    92: 0.1449,
    93: 0.1634,
    94: 0.1879,
    95: 0.2,
  };
  return table[capped] ?? Number.NaN;
}

/**
 * The documented LIRA unlock table, restated as a rule rather than as the
 * implementation's switch statement.
 */
export function referenceLiraUnlockCap(
  jurisdiction: LifJurisdiction,
  conversionAge: number,
): number {
  if (["BC", "NL", "PE", "QC"].includes(jurisdiction)) return 0;
  if (jurisdiction === "NB") return 0.25;
  if (jurisdiction === "SK") return conversionAge >= 55 ? 1 : 0;
  if (jurisdiction === "MB") {
    if (conversionAge >= 65) return 1;
    return conversionAge >= 55 ? 0.5 : 0;
  }
  if (jurisdiction === "AB") return conversionAge >= 50 ? 0.5 : 0;
  return conversionAge >= 55 ? 0.5 : 0;
}
