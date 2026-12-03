import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { scenarioSchema } from "../../src/schema/scenario";

const ROOT = resolve(import.meta.dirname, "../..");
const CORPUS = join(ROOT, "corpus");

type CorpusCase = { id: string; input: unknown; today: string };

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

describe("frozen corpus inputs", () => {
  const manifest = readJson(join(CORPUS, "manifest.json")) as {
    counts: { total: number; full: number; digest: number };
  };
  const digests = readJson(join(CORPUS, "digests.json")) as {
    cases: Record<string, CorpusCase>;
  };
  const fullFiles = readdirSync(join(CORPUS, "cases", "full"))
    .filter((file) => file.endsWith(".json"))
    .map((file) => readJson(join(CORPUS, "cases", "full", file)) as CorpusCase);

  it("indexes every committed case", () => {
    expect(manifest.counts.full).toBe(fullFiles.length);
    expect(manifest.counts.digest).toBe(Object.keys(digests.cases).length);
    expect(manifest.counts.total).toBe(
      manifest.counts.full + manifest.counts.digest,
    );
  });

  it("keeps every full and digest input valid under the v1 schema", () => {
    const cases = [...fullFiles, ...Object.values(digests.cases)];
    for (const entry of cases) {
      const result = scenarioSchema.safeParse(entry.input);
      if (!result.success) {
        throw new Error(
          `${entry.id}: ${result.error.issues
            .map((issue) => `${issue.path.join(".")} ${issue.message}`)
            .join("; ")}`,
        );
      }
      expect(entry.today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("uses stable, unique case ids", () => {
    const ids = [...fullFiles, ...Object.values(digests.cases)].map(
      (entry) => entry.id,
    );
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps parity exclusions tied to real cases and recorded deviations", () => {
    const known = readJson(join(CORPUS, "known-deviations.json")) as {
      parityExclusions?: Array<{ caseId: string; deviationId: string }>;
      deviations: Array<{ id: string }>;
    };
    const caseIds = new Set([
      ...fullFiles.map((entry) => entry.id),
      ...Object.keys(digests.cases),
    ]);
    const deviationIds = new Set(known.deviations.map((entry) => entry.id));

    (known.parityExclusions ?? []).forEach((exclusion) => {
      expect(caseIds.has(exclusion.caseId)).toBe(true);
      expect(deviationIds.has(exclusion.deviationId)).toBe(true);
    });
  });
});
