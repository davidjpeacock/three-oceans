// @vitest-environment node

import { describe, expect, it } from "vitest";

import { buildDebtModel } from "../../src/model/debt";
import type { ModelOutput } from "../../src/model/output";
import { buildProjection } from "../../src/model/projection";
import { compareCase, formatParityReport, runParity } from "./compare";
import { loadCorpus, loadParityExclusions } from "./corpus";

function projectionOutput(
  scenario: Parameters<typeof buildProjection>[0],
  today: string,
): ModelOutput {
  const debt = buildDebtModel(scenario, today);
  const projection = buildProjection(
    scenario,
    today,
    debt.rollover.projection,
  );
  return {
    projection: { rows: projection.rows },
    drawdown: { rows: [] },
    debt: { rows: [], baselineRows: [] },
    scalars: projection.scalars,
  };
}

describe("projection parity", () => {
  const corpus = loadCorpus();
  const exclusions = loadParityExclusions();

  it("matches every corpus case including debt rollovers", () => {
    const report = runParity(projectionOutput, corpus, {
      sections: ["projection", "scalars"],
      scalarPrefixes: ["projection."],
      excludeCaseIds: exclusions,
    });

    expect(report.failed, formatParityReport(report)).toBe(0);
    expect(report.total).toBe(corpus.allCases.length - exclusions.length);
  });

  it("reports a changed projection row with its path", () => {
    const corpusCase = corpus.allCases[0];
    if (!corpusCase) throw new Error("Expected a corpus case");
    const output = projectionOutput(corpusCase.input, corpusCase.today);
    const rows = output.projection.rows.map((row) => ({
      ym: row.ym,
      values: { ...row.values },
    }));
    const row = rows[0];
    if (!row) throw new Error("Expected a projection row");
    const columnId = Object.keys(row.values)[0];
    if (!columnId) throw new Error("Expected a projection value");
    row.values[columnId] = Number(row.values[columnId]) + 0.01;

    const result = compareCase(corpusCase, { ...output, projection: { rows } }, {
      sections: ["projection", "scalars"],
      scalarPrefixes: ["projection."],
    });
    expect(result.ok).toBe(false);
    expect(result.mismatches[0]).toMatchObject({
      section: "projection",
      columnId,
      kind: "value",
    });
  });
});
