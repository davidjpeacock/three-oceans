// @vitest-environment node

import { describe, expect, it } from "vitest";

import { buildDebtModel } from "../../src/model/debt";
import { buildDrawdown } from "../../src/model/drawdown";
import { buildProjection } from "../../src/model/projection";
import { buildTimeline } from "../../src/model/timeline";
import { loadCorpus } from "./corpus";

describe("column registry label space", () => {
  it("covers every labelled value in a representative full corpus case", () => {
    const corpus = loadCorpus();
    const corpusCase = corpus.fullCases.find(
      (entry) => entry.id === "full-ontario-accumulator",
    );
    if (!corpusCase) throw new Error("Expected full-ontario-accumulator");

    const debt = buildDebtModel(corpusCase.input, corpusCase.today);
    const projection = buildProjection(
      corpusCase.input,
      corpusCase.today,
      debt.rollover.projection,
    );
    const drawdown = buildDrawdown(
      corpusCase.input,
      corpusCase.today,
      projection,
    );
    const timeline = buildTimeline({
      scenario: corpusCase.input,
      projection,
      drawdown,
      debt,
    });

    const columnIds = new Set(timeline.columns.map((column) => column.id));
    const expected = new Set<string>();
    const collect = (rows: ReadonlyArray<{ values: Record<string, unknown> }>) => {
      rows.forEach((row) => {
        Object.keys(row.values).forEach((key) => expected.add(key));
      });
    };
    collect(corpusCase.outputs.projection.rows);
    collect(corpusCase.outputs.drawdown.rows);
    collect(corpusCase.outputs.debt.rows);
    collect(corpusCase.outputs.debt.baselineRows);

    const missing = [...expected].filter((id) => !columnIds.has(id));
    expect(missing).toEqual([]);
    expect(new Set(timeline.columns.map((column) => column.id)).size).toBe(
      timeline.columns.length,
    );
  });
});
