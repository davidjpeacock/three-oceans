// @vitest-environment node

import { describe, expect, it } from "vitest";

import { buildDebtModel } from "../../src/model/debt";
import type { ModelOutput } from "../../src/model/output";
import { compareCase, formatParityReport, runParity } from "./compare";
import { loadCorpus, loadParityExclusions } from "./corpus";

function debtOutput(
  scenario: Parameters<typeof buildDebtModel>[0],
  today: string,
): ModelOutput {
  const debt = buildDebtModel(scenario, today);
  return {
    projection: { rows: [] },
    drawdown: { rows: [] },
    debt: {
      rows: debt.rows,
      baselineRows: debt.baselineRows,
    },
    scalars: debt.scalars,
  };
}

describe("debt parity", () => {
  const corpus = loadCorpus();
  const exclusions = loadParityExclusions();

  it("matches every debt and baseline row and scalar", () => {
    const report = runParity(debtOutput, corpus, {
      sections: ["debt", "debtBaseline", "scalars"],
      scalarPrefixes: ["debt.", "debtBaseline."],
      excludeCaseIds: exclusions,
    });

    expect(report.failed, formatParityReport(report)).toBe(0);
    expect(report.total).toBe(corpus.allCases.length - exclusions.length);
  });

  it("reports a changed debt payment with its path", () => {
    const corpusCase = corpus.allCases.find(
      (entry) => Number(entry.scalars["debt.monthsToPayoff"] ?? 0) > 0,
    );
    if (!corpusCase) throw new Error("Expected a debt corpus case");
    const output = debtOutput(corpusCase.input, corpusCase.today);
    const rows = output.debt.rows.map((row) => ({
      ym: row.ym,
      values: { ...row.values },
    }));
    const row = rows[0];
    if (!row) throw new Error("Expected a debt row");
    const columnId = Object.keys(row.values)[0];
    if (!columnId) throw new Error("Expected a debt value");
    row.values[columnId] = Number(row.values[columnId]) + 0.01;

    const result = compareCase(corpusCase, { ...output, debt: { ...output.debt, rows } }, {
      sections: ["debt", "debtBaseline", "scalars"],
      scalarPrefixes: ["debt.", "debtBaseline."],
    });
    expect(result.ok).toBe(false);
    expect(result.mismatches[0]).toMatchObject({
      section: "debt",
      columnId,
      kind: "value",
    });
  });
});
