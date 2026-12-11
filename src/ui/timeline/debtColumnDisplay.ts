import type { Column, CoreColumnKey } from "../../model/columns";
import type { OutputValue } from "../../model/output";
import type { Formatters } from "../format";

/** Amounts at or below half a cent are display zero, matching the debt engine. */
export const ZERO_TOLERANCE = 0.005;

export type DebtColumnKind = "flow" | "balance" | "cumulative";

export type DisplayRow = {
  readonly key: string;
  readonly values: Readonly<Record<string, OutputValue>>;
};

export type ColumnCellDisplay = {
  readonly text: string;
  /** Visible text is decorative; this is what assistive technology reads. */
  readonly accessibleText?: string;
  readonly zeroKind?: "dash" | "milestone";
};

const BALANCE_CORE_KEYS: ReadonlySet<CoreColumnKey> = new Set([
  "debt.total.remainingDebt",
  "debtBaseline.total.remainingDebt",
]);

const CUMULATIVE_CORE_KEYS: ReadonlySet<CoreColumnKey> = new Set([
  "debt.total.cumulativeInterest",
  "debtBaseline.total.cumulativeInterest",
]);

const NO_MILESTONES: ReadonlySet<string> = new Set();

/**
 * Debt flow columns are activity; balance columns carry the payoff point; the
 * cumulative-interest column is a running total and never becomes a dash.
 */
export function debtColumnKind(column: Column): DebtColumnKind | null {
  if (column.group.kind !== "core") return null;
  if (column.group.key !== "debt" && column.group.key !== "debtBaseline") {
    return null;
  }
  if (column.label.kind === "loan" || column.label.kind === "loanBaseline") {
    return column.label.field === "endBalance" ? "balance" : "flow";
  }
  if (column.label.kind !== "core") return null;
  if (CUMULATIVE_CORE_KEYS.has(column.label.key)) return "cumulative";
  if (BALANCE_CORE_KEYS.has(column.label.key)) return "balance";
  return "flow";
}

function numeric(value: OutputValue | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function milestoneKey(rowKey: string, columnId: string): string {
  return `${rowKey}\u0000${columnId}`;
}

/**
 * A balance keeps the first zero after a nonzero value as the payoff
 * milestone. Later zeros are quiet. Leading zeros have no milestone because
 * there is no payoff to mark yet.
 */
export function buildDebtMilestones(
  columns: readonly Column[],
  rows: readonly DisplayRow[],
): ReadonlySet<string> {
  const milestones = new Set<string>();
  columns.forEach((column) => {
    if (debtColumnKind(column) !== "balance") return;
    let seenNonzero = false;
    let milestoneShown = false;
    rows.forEach((row) => {
      const amount = numeric(row.values[column.id]);
      if (amount === null) return;
      if (Math.abs(amount) > ZERO_TOLERANCE) {
        seenNonzero = true;
        milestoneShown = false;
        return;
      }
      if (seenNonzero && !milestoneShown) {
        milestones.add(milestoneKey(row.key, column.id));
        milestoneShown = true;
      }
    });
  });
  return milestones;
}

/**
 * Render a timeline cell. Only numeric debt zeros are quieted; a missing value
 * keeps the existing em-dash fallback so it never reads as a zero.
 */
export function displayColumnValue(
  column: Column,
  value: OutputValue | undefined,
  format: Formatters,
  milestones: ReadonlySet<string> = NO_MILESTONES,
  rowKey?: string,
): ColumnCellDisplay {
  const kind = debtColumnKind(column);
  if (kind === null || kind === "cumulative") {
    return { text: format.value(value, column.format) };
  }

  const amount = numeric(value);
  if (amount === null) {
    return { text: format.value(value, column.format) };
  }
  if (Math.abs(amount) > ZERO_TOLERANCE) {
    return { text: format.value(value, column.format) };
  }

  if (
    kind === "balance" &&
    rowKey !== undefined &&
    milestones.has(milestoneKey(rowKey, column.id))
  ) {
    return { text: format.money(0), zeroKind: "milestone" };
  }

  return {
    text: "—",
    accessibleText: format.money(0),
    zeroKind: "dash",
  };
}
