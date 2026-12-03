// @vitest-environment node

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import type { ModelOutput } from "../../src/model/output";
import { canonicalNumber, canonicalValues, hashValues, selectValues } from "./canonical";
import { compareCase, formatParityReport, runParity } from "./compare";
import {
  loadCorpus,
  type DigestCorpusCase,
  type FullCorpusCase,
  type LoadedCorpus,
} from "./corpus";

type DigestRowFixture = {
  caseId: string;
  section: "drawdown";
  rowIndex: number;
  columns: string[];
  values: Record<string, number | string | boolean>;
  hash: string;
};

const fixture = JSON.parse(
  readFileSync(new URL("./fixtures/digest-row.json", import.meta.url), "utf8"),
) as DigestRowFixture;

function replayFullCase(corpusCase: FullCorpusCase): ModelOutput {
  return {
    projection: { rows: corpusCase.outputs.projection.rows },
    drawdown: { rows: corpusCase.outputs.drawdown.rows },
    debt: {
      rows: corpusCase.outputs.debt.rows,
      baselineRows: corpusCase.outputs.debt.baselineRows,
    },
    scalars: corpusCase.scalars,
  };
}

function oneCaseCorpus(corpusCase: FullCorpusCase): LoadedCorpus {
  return {
    manifest: {
      formatVersion: 1,
      generatedFrom: {
        tag: "test",
        version: "test",
        commit: "test",
        timezone: "America/Toronto",
        extractor: "test",
      },
      counts: { total: 1, full: 1, digest: 0 },
      cases: [{ id: corpusCase.id, mode: "full", description: corpusCase.description }],
    },
    fullCases: [corpusCase],
    digestCases: [],
    allCases: [corpusCase],
  };
}

describe("parity corpus loader", () => {
  const corpus = loadCorpus();

  it("loads the manifest counts and unique case ids", () => {
    expect(corpus.manifest.counts.total).toBe(325);
    expect(corpus.manifest.counts.full).toBe(7);
    expect(corpus.manifest.counts.digest).toBe(318);
    expect(new Set(corpus.allCases.map((entry) => entry.id)).size).toBe(325);
  });

  it("stores digest column sets for shape-stable hashing", () => {
    for (const corpusCase of corpus.digestCases) {
      expect(Array.isArray(corpusCase.columns.projection)).toBe(true);
      expect(Array.isArray(corpusCase.columns.drawdown)).toBe(true);
      expect(Array.isArray(corpusCase.columns.debt.rows)).toBe(true);
      expect(Array.isArray(corpusCase.columns.debt.baselineRows)).toBe(true);
    }
  });
});

describe("corpus canonicalisation", () => {
  it("collapses near-zero cancellation noise", () => {
    expect(canonicalNumber(6.608024705201387e-8)).toBe(0);
    expect(canonicalNumber(6.609479896724224e-8)).toBe(0);
    expect(canonicalNumber(123.4567894)).toBe(123.456789);
  });

  it("sorts keys, skips blanks, and preserves false and zero", () => {
    expect(
      canonicalValues({ b: 1.0000004, a: "", c: false, d: 0 }),
    ).toEqual({ b: 1, c: false, d: 0 });
  });

  it("matches a row hash produced by the frozen extractor", () => {
    expect(hashValues(selectValues(fixture.values, fixture.columns))).toBe(
      fixture.hash,
    );

    const corpus = loadCorpus();
    const corpusCase = corpus.digestCases.find(
      (entry) => entry.id === fixture.caseId,
    );
    expect(corpusCase).toBeDefined();
    expect(corpusCase?.digests[fixture.section][fixture.rowIndex]?.hash).toBe(
      fixture.hash,
    );
  });
});

describe("full-case comparison", () => {
  const corpus = loadCorpus();

  it("replays every full golden without a mismatch", () => {
    for (const corpusCase of corpus.fullCases) {
      const result = compareCase(corpusCase, replayFullCase(corpusCase));
      expect(result.ok, formatParityReport({
        total: 1,
        passed: result.ok ? 1 : 0,
        failed: result.ok ? 0 : 1,
        results: [result],
        mismatches: result.mismatches,
      })).toBe(true);
    }
  });

  it("reports the section, row, and column for a changed value", () => {
    const corpusCase = corpus.fullCases[0];
    if (!corpusCase) throw new Error("Expected a full corpus case");

    const output = replayFullCase(corpusCase);
    const rows = output.projection.rows.map((row) => ({
      ym: row.ym,
      values: { ...row.values },
    }));
    const row = rows[0];
    if (!row) throw new Error("Expected a projection row");
    const columnId = Object.keys(row.values)[0];
    if (!columnId) throw new Error("Expected a projection value");
    row.values[columnId] = Number(row.values[columnId]) + 0.01;

    const result = compareCase(corpusCase, { ...output, projection: { rows } });
    expect(result.ok).toBe(false);
    expect(result.mismatches[0]).toMatchObject({
      section: "projection",
      rowKey: row.ym,
      columnId,
      kind: "value",
    });
  });

  it("aggregates a green evaluator into a parity report", () => {
    const corpusCase = corpus.fullCases[0];
    if (!corpusCase) throw new Error("Expected a full corpus case");

    const report = runParity(
      () => replayFullCase(corpusCase),
      oneCaseCorpus(corpusCase),
    );
    expect(report.failed).toBe(0);
    expect(formatParityReport(report)).toContain("Parity green");
  });
});

describe("digest-case comparison", () => {
  function syntheticCase(columns: string[], expectedHash: string): DigestCorpusCase {
    return {
      id: "synthetic-digest",
      mode: "digest",
      description: "Synthetic digest comparison test.",
      today: "2026-01-15",
      input: loadCorpus().fullCases[0]!.input,
      scalars: {},
      digests: {
        projection: [{ ym: "2026-01", hash: expectedHash }],
        drawdown: [],
        debt: { rows: [], baselineRows: [] },
      },
      columns: {
        projection: columns,
        drawdown: [],
        debt: { rows: [], baselineRows: [] },
      },
    };
  }

  function outputWithProjectionValues(
    values: Record<string, number | string | boolean>,
  ): ModelOutput {
    return {
      projection: { rows: [{ ym: "2026-01", values }] },
      drawdown: { rows: [] },
      debt: { rows: [], baselineRows: [] },
      scalars: {},
    };
  }

  it("detects a changed digest row", () => {
    const expectedHash = hashValues({ a: 1 });
    const result = compareCase(
      syntheticCase(["a"], expectedHash),
      outputWithProjectionValues({ a: 2 }),
    );
    expect(result.ok).toBe(false);
    expect(result.mismatches[0]).toMatchObject({
      section: "projection",
      rowKey: "2026-01",
      kind: "hash",
    });
  });

  it("ignores columns added after the corpus was frozen", () => {
    const expectedHash = hashValues({ a: 1 });
    const result = compareCase(
      syntheticCase(["a"], expectedHash),
      outputWithProjectionValues({ a: 1, futureColumn: 99 }),
    );
    expect(result.ok).toBe(true);
  });
});
