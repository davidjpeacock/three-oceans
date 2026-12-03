// @vitest-environment node

import { describe, expect, it } from "vitest";

import { buildDebtModel } from "../../src/model/debt";
import { buildDrawdown } from "../../src/model/drawdown";
import type { ModelOutput } from "../../src/model/output";
import { buildProjection } from "../../src/model/projection";
import { compareCase, formatParityReport, runParity } from "./compare";
import { loadCorpus, loadParityExclusions } from "./corpus";

function drawdownOutput(
  scenario: Parameters<typeof buildDrawdown>[0],
  today: string,
): ModelOutput {
  const debt = buildDebtModel(scenario, today);
  const projection = buildProjection(
    scenario,
    today,
    debt.rollover.projection,
  );
  const drawdown = buildDrawdown(scenario, today, projection);
  return {
    projection: { rows: [] },
    drawdown: { rows: drawdown.rows },
    debt: { rows: [], baselineRows: [] },
    scalars: drawdown.scalars,
  };
}

describe("drawdown parity", () => {
  const corpus = loadCorpus();
  const exclusions = loadParityExclusions();

  it("matches every drawdown row and scalar", () => {
    const report = runParity(drawdownOutput, corpus, {
      sections: ["drawdown", "scalars"],
      scalarPrefixes: ["drawdown."],
      excludeCaseIds: exclusions,
    });

    expect(report.failed, formatParityReport(report)).toBe(0);
    expect(report.total).toBe(corpus.allCases.length - exclusions.length);
  });

  it("reports a changed drawdown value with its path", () => {
    const corpusCase = corpus.allCases.find(
      (entry) => entry.scalars["drawdown.empty"] === false,
    );
    if (!corpusCase) throw new Error("Expected a drawdown corpus case");
    const output = drawdownOutput(corpusCase.input, corpusCase.today);
    const rows = output.drawdown.rows.map((row) => ({
      year: row.year,
      values: { ...row.values },
    }));
    const row = rows[0];
    if (!row) throw new Error("Expected a drawdown row");
    const columnId = Object.keys(row.values).find(
      (key) => typeof row.values[key] === "number",
    );
    if (!columnId) throw new Error("Expected a numeric drawdown value");
    row.values[columnId] = Number(row.values[columnId]) + 0.01;

    const result = compareCase(corpusCase, { ...output, drawdown: { rows } }, {
      sections: ["drawdown", "scalars"],
      scalarPrefixes: ["drawdown."],
    });
    expect(result.ok).toBe(false);
    expect(result.mismatches[0]).toMatchObject({
      section: "drawdown",
      columnId,
      kind: "value",
    });
  });
});
