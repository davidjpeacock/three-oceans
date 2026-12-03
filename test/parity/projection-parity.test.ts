// @vitest-environment node

import { describe, expect, it } from "vitest";

import type { ModelOutput } from "../../src/model/output";
import { buildProjection } from "../../src/model/projection";
import { compareCase, formatParityReport, runParity } from "./compare";
import { loadCorpus, type LoadedCorpus } from "./corpus";

function projectionOutput(
  scenario: Parameters<typeof buildProjection>[0],
  today: string,
): ModelOutput {
  const projection = buildProjection(scenario, today);
  return {
    projection: { rows: projection.rows },
    drawdown: { rows: [] },
    debt: { rows: [], baselineRows: [] },
    scalars: projection.scalars,
  };
}

function projectionOnlyCorpus(corpus: LoadedCorpus): LoadedCorpus {
  const cases = corpus.allCases.filter(
    (entry) => entry.scalars["debt.hasAnyRollover"] !== true,
  );
  return {
    ...corpus,
    allCases: cases,
    fullCases: cases.filter((entry) => entry.mode === "full"),
    digestCases: cases.filter((entry) => entry.mode === "digest"),
  };
}

describe("projection parity", () => {
  const allCorpus = loadCorpus();
  const corpus = projectionOnlyCorpus(allCorpus);

  it("defers rollover-dependent projection cases to the debt step", () => {
    expect(allCorpus.allCases.length - corpus.allCases.length).toBe(66);
  });

  it("matches every case whose projection is independent of debt rollover", () => {
    const report = runParity(
      projectionOutput,
      corpus,
      {
        sections: ["projection", "scalars"],
        scalarPrefixes: ["projection."],
      },
    );

    expect(report.failed, formatParityReport(report)).toBe(0);
    expect(report.total).toBe(259);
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
