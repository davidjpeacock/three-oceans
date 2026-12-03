import type { ModelOutput } from "../../src/model/output";
import type { Scenario } from "../../src/schema/scenario";
import { canonicalValue, hashValues, selectValues } from "./canonical";
import {
  loadCorpus,
  type CorpusCase,
  type DigestAnnualRow,
  type DigestColumns,
  type DigestMonthlyRow,
  type FullAnnualRow,
  type FullMonthlyRow,
  type LoadedCorpus,
} from "./corpus";

export type ParitySection =
  | "projection"
  | "drawdown"
  | "debt"
  | "debtBaseline"
  | "scalars";

export type ParityMismatchKind =
  | "missing-row"
  | "extra-row"
  | "row-key"
  | "missing-value"
  | "value"
  | "hash"
  | "scalar"
  | "error";

export type ParityMismatch = {
  caseId: string;
  section: ParitySection;
  rowKey: string;
  columnId?: string;
  kind: ParityMismatchKind;
  expected?: unknown;
  actual?: unknown;
  message?: string;
};

export type ParityCaseResult = {
  caseId: string;
  ok: boolean;
  mismatches: ParityMismatch[];
};

export type ParityReport = {
  total: number;
  passed: number;
  failed: number;
  results: ParityCaseResult[];
  mismatches: ParityMismatch[];
};

export type ParityEvaluator = (
  scenario: Scenario,
  today: string,
) => ModelOutput;

export type CompareOptions = {
  /** Compare only these sections. Omit to compare every section. */
  sections?: readonly ParitySection[];
  /** Compare only scalars with these prefixes. Omit to compare every scalar. */
  scalarPrefixes?: readonly string[];
  /** Cases recorded in known-deviations.json that parity intentionally skips. */
  excludeCaseIds?: readonly string[];
};

type RowKeyed = {
  ym?: string;
  year?: number;
};

function includesSection(
  options: CompareOptions | undefined,
  section: ParitySection,
): boolean {
  return !options?.sections || options.sections.includes(section);
}

function includesScalar(
  key: string,
  prefixes: readonly string[] | undefined,
): boolean {
  return !prefixes || prefixes.some((prefix) => key.startsWith(prefix));
}

function rowKey(row: RowKeyed): string {
  return row.ym ?? String(row.year);
}

function sameValue(expected: unknown, actual: unknown): boolean {
  return Object.is(canonicalValue(expected), canonicalValue(actual));
}

function compareFullRows(
  caseId: string,
  section: ParitySection,
  expectedRows: ReadonlyArray<FullMonthlyRow | FullAnnualRow>,
  actualRows: ReadonlyArray<FullMonthlyRow | FullAnnualRow>,
): ParityMismatch[] {
  const mismatches: ParityMismatch[] = [];
  const length = Math.max(expectedRows.length, actualRows.length);

  for (let index = 0; index < length; index += 1) {
    const expected = expectedRows[index];
    const actual = actualRows[index];

    if (!expected) {
      mismatches.push({
        caseId,
        section,
        rowKey: rowKey(actual as RowKeyed),
        kind: "extra-row",
        actual: rowKey(actual as RowKeyed),
      });
      continue;
    }
    if (!actual) {
      mismatches.push({
        caseId,
        section,
        rowKey: rowKey(expected),
        kind: "missing-row",
        expected: rowKey(expected),
      });
      continue;
    }

    const expectedKey = rowKey(expected);
    const actualKey = rowKey(actual);
    if (expectedKey !== actualKey) {
      mismatches.push({
        caseId,
        section,
        rowKey: expectedKey,
        kind: "row-key",
        expected: expectedKey,
        actual: actualKey,
      });
      continue;
    }

    Object.keys(expected.values)
      .sort()
      .forEach((columnId) => {
        if (!(columnId in actual.values)) {
          mismatches.push({
            caseId,
            section,
            rowKey: expectedKey,
            columnId,
            kind: "missing-value",
            expected: expected.values[columnId],
          });
          return;
        }
        const expectedValue = expected.values[columnId];
        const actualValue = actual.values[columnId];
        if (!sameValue(expectedValue, actualValue)) {
          mismatches.push({
            caseId,
            section,
            rowKey: expectedKey,
            columnId,
            kind: "value",
            expected: canonicalValue(expectedValue),
            actual: canonicalValue(actualValue),
          });
        }
      });
  }

  return mismatches;
}

function compareDigestRows(
  caseId: string,
  section: ParitySection,
  expectedRows: ReadonlyArray<DigestMonthlyRow | DigestAnnualRow>,
  actualRows: ReadonlyArray<FullMonthlyRow | FullAnnualRow>,
  columns: readonly string[],
): ParityMismatch[] {
  const mismatches: ParityMismatch[] = [];
  const length = Math.max(expectedRows.length, actualRows.length);

  for (let index = 0; index < length; index += 1) {
    const expected = expectedRows[index];
    const actual = actualRows[index];

    if (!expected) {
      mismatches.push({
        caseId,
        section,
        rowKey: rowKey(actual as RowKeyed),
        kind: "extra-row",
        actual: rowKey(actual as RowKeyed),
      });
      continue;
    }
    if (!actual) {
      mismatches.push({
        caseId,
        section,
        rowKey: rowKey(expected),
        kind: "missing-row",
        expected: rowKey(expected),
      });
      continue;
    }

    const expectedKey = rowKey(expected);
    const actualKey = rowKey(actual);
    if (expectedKey !== actualKey) {
      mismatches.push({
        caseId,
        section,
        rowKey: expectedKey,
        kind: "row-key",
        expected: expectedKey,
        actual: actualKey,
      });
      continue;
    }

    const actualHash = hashValues(selectValues(actual.values, columns));
    if (actualHash !== expected.hash) {
      mismatches.push({
        caseId,
        section,
        rowKey: expectedKey,
        kind: "hash",
        expected: expected.hash,
        actual: actualHash,
      });
    }
  }

  return mismatches;
}

function compareScalars(
  caseId: string,
  expected: Readonly<Record<string, unknown>>,
  actual: Readonly<Record<string, unknown>>,
  prefixes?: readonly string[],
): ParityMismatch[] {
  const mismatches: ParityMismatch[] = [];
  Object.keys(expected)
    .filter((columnId) => includesScalar(columnId, prefixes))
    .sort()
    .forEach((columnId) => {
      if (!(columnId in actual)) {
        mismatches.push({
          caseId,
          section: "scalars",
          rowKey: "scalars",
          columnId,
          kind: "scalar",
          expected: canonicalValue(expected[columnId]),
        });
        return;
      }
      if (!sameValue(expected[columnId], actual[columnId])) {
        mismatches.push({
          caseId,
          section: "scalars",
          rowKey: "scalars",
          columnId,
          kind: "scalar",
          expected: canonicalValue(expected[columnId]),
          actual: canonicalValue(actual[columnId]),
        });
      }
    });
  return mismatches;
}

function compareFullCase(
  corpusCase: Extract<CorpusCase, { mode: "full" }>,
  output: ModelOutput,
  options?: CompareOptions,
): ParityMismatch[] {
  return [
    ...(includesSection(options, "projection")
      ? compareFullRows(
          corpusCase.id,
          "projection",
          corpusCase.outputs.projection.rows,
          output.projection.rows,
        )
      : []),
    ...(includesSection(options, "drawdown")
      ? compareFullRows(
          corpusCase.id,
          "drawdown",
          corpusCase.outputs.drawdown.rows,
          output.drawdown.rows,
        )
      : []),
    ...(includesSection(options, "debt")
      ? compareFullRows(
          corpusCase.id,
          "debt",
          corpusCase.outputs.debt.rows,
          output.debt.rows,
        )
      : []),
    ...(includesSection(options, "debtBaseline")
      ? compareFullRows(
          corpusCase.id,
          "debtBaseline",
          corpusCase.outputs.debt.baselineRows,
          output.debt.baselineRows,
        )
      : []),
    ...(includesSection(options, "scalars")
      ? compareScalars(
          corpusCase.id,
          corpusCase.scalars,
          output.scalars,
          options?.scalarPrefixes,
        )
      : []),
  ];
}

function columnsFor(
  columns: DigestColumns,
  section: "projection" | "drawdown" | "debt" | "debtBaseline",
): string[] {
  if (section === "projection") return columns.projection;
  if (section === "drawdown") return columns.drawdown;
  if (section === "debt") return columns.debt.rows;
  return columns.debt.baselineRows;
}

function compareDigestCase(
  corpusCase: Extract<CorpusCase, { mode: "digest" }>,
  output: ModelOutput,
  options?: CompareOptions,
): ParityMismatch[] {
  return [
    ...(includesSection(options, "projection")
      ? compareDigestRows(
          corpusCase.id,
          "projection",
          corpusCase.digests.projection,
          output.projection.rows,
          columnsFor(corpusCase.columns, "projection"),
        )
      : []),
    ...(includesSection(options, "drawdown")
      ? compareDigestRows(
          corpusCase.id,
          "drawdown",
          corpusCase.digests.drawdown,
          output.drawdown.rows,
          columnsFor(corpusCase.columns, "drawdown"),
        )
      : []),
    ...(includesSection(options, "debt")
      ? compareDigestRows(
          corpusCase.id,
          "debt",
          corpusCase.digests.debt.rows,
          output.debt.rows,
          columnsFor(corpusCase.columns, "debt"),
        )
      : []),
    ...(includesSection(options, "debtBaseline")
      ? compareDigestRows(
          corpusCase.id,
          "debtBaseline",
          corpusCase.digests.debt.baselineRows,
          output.debt.baselineRows,
          columnsFor(corpusCase.columns, "debtBaseline"),
        )
      : []),
    ...(includesSection(options, "scalars")
      ? compareScalars(
          corpusCase.id,
          corpusCase.scalars,
          output.scalars,
          options?.scalarPrefixes,
        )
      : []),
  ];
}

export function compareCase(
  corpusCase: CorpusCase,
  output: ModelOutput,
  options?: CompareOptions,
): ParityCaseResult {
  try {
    const mismatches =
      corpusCase.mode === "full"
        ? compareFullCase(corpusCase, output, options)
        : compareDigestCase(corpusCase, output, options);
    return {
      caseId: corpusCase.id,
      ok: mismatches.length === 0,
      mismatches,
    };
  } catch (error) {
    return {
      caseId: corpusCase.id,
      ok: false,
      mismatches: [
        {
          caseId: corpusCase.id,
          section: "scalars",
          rowKey: "comparison",
          kind: "error",
          message: error instanceof Error ? error.message : String(error),
        },
      ],
    };
  }
}

export function runParity(
  evaluator: ParityEvaluator,
  corpus: LoadedCorpus = loadCorpus(),
  options?: CompareOptions,
): ParityReport {
  const excluded = new Set(options?.excludeCaseIds ?? []);
  const cases = corpus.allCases.filter((entry) => !excluded.has(entry.id));
  const results = cases.map((corpusCase) => {
    try {
      const output = evaluator(corpusCase.input, corpusCase.today);
      return compareCase(corpusCase, output, options);
    } catch (error) {
      return {
        caseId: corpusCase.id,
        ok: false,
        mismatches: [
          {
            caseId: corpusCase.id,
            section: "scalars" as const,
            rowKey: "evaluation",
            kind: "error" as const,
            message: error instanceof Error ? error.message : String(error),
          },
        ],
      };
    }
  });

  const mismatches = results.flatMap((result) => result.mismatches);
  const passed = results.filter((result) => result.ok).length;

  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    results,
    mismatches,
  };
}

export function formatParityReport(
  report: ParityReport,
  limit = 20,
): string {
  if (report.failed === 0) {
    return `Parity green: ${report.passed}/${report.total} cases match the frozen corpus.`;
  }

  const lines = [
    `Parity failed: ${report.failed}/${report.total} cases, ${report.mismatches.length} mismatches.`,
  ];
  report.mismatches.slice(0, limit).forEach((mismatch) => {
    const location = [
      mismatch.caseId,
      mismatch.section,
      mismatch.rowKey,
      mismatch.columnId,
    ]
      .filter((part) => part !== undefined && part !== "")
      .join(" / ");
    if (mismatch.kind === "error") {
      lines.push(`  - ${location}: ${mismatch.message ?? "comparison error"}`);
    } else {
      lines.push(
        `  - ${location}: ${mismatch.kind} (expected ${JSON.stringify(mismatch.expected)}, got ${JSON.stringify(mismatch.actual)})`,
      );
    }
  });
  if (report.mismatches.length > limit) {
    lines.push(`  … ${report.mismatches.length - limit} more`);
  }
  return lines.join("\n");
}
