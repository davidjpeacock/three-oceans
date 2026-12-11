import { ZodError } from "zod";

import { ENGINE_VERSION } from "../model/version";
import {
  migrate,
  ScenarioMigrationError,
  type MigrationProblemCode,
} from "../schema/migrate";
import {
  validateScenario,
  zodProblem,
  type Scenario,
  type ValidationProblem,
} from "../schema/scenario";

export type ImportFailureKind = "json" | "migration" | "validation" | "read";

export type ImportMigration = {
  readonly code: MigrationProblemCode | "unreadable";
  readonly params: Readonly<Record<string, string | number>>;
};

export type ImportResult =
  | {
      readonly ok: true;
      readonly scenario: Scenario;
      readonly warnings: ValidationProblem[];
    }
  | {
      readonly ok: false;
      readonly kind: ImportFailureKind;
      readonly message: string;
      readonly migration?: ImportMigration;
      readonly problems: ValidationProblem[];
    };

function zodProblems(error: ZodError): ValidationProblem[] {
  return error.issues.map(zodProblem);
}

/**
 * The engine version is file provenance, not a scenario input. Remove it before
 * migration and validation so an unknown or malformed value can never block an
 * otherwise valid plan.
 */
function withoutProvenance(input: unknown): unknown {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return input;
  }
  const scenario = { ...input } as Record<string, unknown>;
  delete scenario["engineVersion"];
  return scenario;
}

/**
 * Turn a downloaded scenario file back into a canonical scenario. Migration
 * problems and schema problems are reported separately so the UI can explain
 * whether the file is malformed, too new, or simply needs field fixes.
 */
export function parseScenarioText(text: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return {
      ok: false,
      kind: "json",
      message: "This file is not valid JSON.",
      problems: [],
    };
  }

  let scenario: Scenario;
  try {
    scenario = migrate(withoutProvenance(parsed));
  } catch (error) {
    if (error instanceof ScenarioMigrationError) {
      return {
        ok: false,
        kind: "migration",
        message: error.message,
        migration: {
          code: error.code,
          params: error.params,
        },
        problems: [],
      };
    }
    if (error instanceof ZodError) {
      return {
        ok: false,
        kind: "validation",
        message: "This scenario has fields that need attention.",
        problems: zodProblems(error),
      };
    }
    return {
      ok: false,
      kind: "migration",
      message:
        error instanceof Error
          ? error.message
          : "This scenario could not be read.",
      migration: { code: "unreadable", params: {} },
      problems: [],
    };
  }

  const validation = validateScenario(scenario);
  if (!validation.ok) {
    return {
      ok: false,
      kind: "validation",
      message: "This scenario has fields that need attention.",
      problems: validation.errors,
    };
  }

  return { ok: true, scenario, warnings: validation.warnings };
}

export function serializeScenario(scenario: Scenario): string {
  const { schemaVersion, ...inputs } = scenario;
  const file = { schemaVersion, engineVersion: ENGINE_VERSION, ...inputs };
  return `${JSON.stringify(file, null, 2)}\n`;
}

/** Local wall-clock date and minute, with no timezone conversion. */
function localStamp(at: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  const day = [at.getFullYear(), pad(at.getMonth() + 1), pad(at.getDate())].join(
    "-",
  );
  return `${day}-${pad(at.getHours())}${pad(at.getMinutes())}`;
}

/**
 * Download names carry no plan data, only the local moment of the download, so
 * a shared folder or sync client never sees the user's plan name.
 */
export function scenarioFileName(at: Date): string {
  return `three-oceans-plan-${localStamp(at)}.json`;
}

/**
 * Browser-only download helper. The file is the durable save; the JSON carries
 * scenario inputs and the writing engine's version, never derived results.
 */
export function downloadScenarioFile(scenario: Scenario, at: Date): string {
  const fileName = scenarioFileName(at);
  const blob = new Blob([serializeScenario(scenario)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return fileName;
}
