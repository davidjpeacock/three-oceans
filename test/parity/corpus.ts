import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { scenarioSchema, type Scenario } from "../../src/schema/scenario";
import type { OutputValue } from "../../src/model/output";

export const CORPUS_ROOT = fileURLToPath(new URL("../../corpus", import.meta.url));

export type KnownDeviationFile = {
  parityExclusions?: Array<{
    caseId: string;
    deviationId: string;
  }>;
};

export function loadParityExclusions(): string[] {
  const known = readJson(join(CORPUS_ROOT, "known-deviations.json")) as KnownDeviationFile;
  return (known.parityExclusions ?? []).map((entry) => entry.caseId);
}

export type CorpusManifest = {
  formatVersion: number;
  generatedFrom: {
    tag: string;
    version: string;
    commit: string;
    timezone: string;
    extractor: string;
  };
  counts: {
    total: number;
    full: number;
    digest: number;
  };
  cases: Array<{
    id: string;
    mode: "full" | "digest";
    description: string;
  }>;
};

export type FullMonthlyRow = {
  ym: string;
  values: Record<string, OutputValue>;
};

export type FullAnnualRow = {
  year: number;
  values: Record<string, OutputValue>;
};

export type DigestMonthlyRow = {
  ym: string;
  hash: string;
};

export type DigestAnnualRow = {
  year: number;
  hash: string;
};

export type DigestColumns = {
  projection: string[];
  drawdown: string[];
  debt: {
    rows: string[];
    baselineRows: string[];
  };
};

type BaseCase = {
  id: string;
  description: string;
  today: string;
  input: Scenario;
  scalars: Record<string, OutputValue>;
};

export type FullCorpusCase = BaseCase & {
  mode: "full";
  outputs: {
    projection: {
      rows: FullMonthlyRow[];
    };
    drawdown: {
      rows: FullAnnualRow[];
    };
    debt: {
      rows: FullMonthlyRow[];
      baselineRows: FullMonthlyRow[];
    };
  };
};

export type DigestCorpusCase = BaseCase & {
  mode: "digest";
  digests: {
    projection: DigestMonthlyRow[];
    drawdown: DigestAnnualRow[];
    debt: {
      rows: DigestMonthlyRow[];
      baselineRows: DigestMonthlyRow[];
    };
  };
  columns: DigestColumns;
};

export type CorpusCase = FullCorpusCase | DigestCorpusCase;

export type LoadedCorpus = {
  manifest: CorpusManifest;
  fullCases: FullCorpusCase[];
  digestCases: DigestCorpusCase[];
  allCases: CorpusCase[];
};

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8"));
}

function parseInput(value: unknown, caseId: string): Scenario {
  try {
    return scenarioSchema.parse(value);
  } catch (error) {
    throw new Error(
      `Corpus case ${caseId} has an invalid scenario input: ${String(error)}`,
    );
  }
}

function parseFullCase(value: unknown): FullCorpusCase {
  const raw = value as Omit<FullCorpusCase, "input"> & { input: unknown };
  return {
    ...raw,
    input: parseInput(raw.input, raw.id),
  };
}

function parseDigestCase(value: unknown): DigestCorpusCase {
  const raw = value as Omit<DigestCorpusCase, "input" | "mode"> & {
    input: unknown;
  };
  return {
    ...raw,
    mode: "digest",
    input: parseInput(raw.input, raw.id),
  };
}

export function loadCorpus(): LoadedCorpus {
  const manifest = readJson(join(CORPUS_ROOT, "manifest.json")) as CorpusManifest;

  const fullDir = join(CORPUS_ROOT, "cases", "full");
  const fullCases = readdirSync(fullDir)
    .filter((file) => file.endsWith(".json"))
    .sort()
    .map((file) => parseFullCase(readJson(join(fullDir, file))));

  const digestFile = readJson(join(CORPUS_ROOT, "digests.json")) as {
    cases: Record<string, unknown>;
  };
  const digestCases = Object.keys(digestFile.cases)
    .sort()
    .map((id) => parseDigestCase(digestFile.cases[id]));

  if (manifest.counts.full !== fullCases.length) {
    throw new Error(
      `Manifest says ${manifest.counts.full} full cases, found ${fullCases.length}.`,
    );
  }
  if (manifest.counts.digest !== digestCases.length) {
    throw new Error(
      `Manifest says ${manifest.counts.digest} digest cases, found ${digestCases.length}.`,
    );
  }

  const allCases = [...fullCases, ...digestCases];
  const ids = new Set(allCases.map((entry) => entry.id));
  if (ids.size !== allCases.length) {
    throw new Error("Corpus case ids are not unique.");
  }
  if (manifest.counts.total !== allCases.length) {
    throw new Error(
      `Manifest says ${manifest.counts.total} total cases, found ${allCases.length}.`,
    );
  }

  return { manifest, fullCases, digestCases, allCases };
}
