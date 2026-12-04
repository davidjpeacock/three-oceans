import { ZodError } from "zod";

import { migrate, ScenarioMigrationError } from "../schema/migrate";
import {
  validateScenario,
  type Scenario,
  type ValidationProblem,
} from "../schema/scenario";

export type ImportFailureKind = "json" | "migration" | "validation" | "read";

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
      readonly problems: ValidationProblem[];
    };

function zodProblems(error: ZodError): ValidationProblem[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join("."),
    message: issue.message,
  }));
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
    scenario = migrate(parsed);
  } catch (error) {
    if (error instanceof ScenarioMigrationError) {
      return {
        ok: false,
        kind: "migration",
        message: error.message,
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
  return `${JSON.stringify(scenario, null, 2)}\n`;
}

export function scenarioFileName(scenario: Scenario): string {
  const day = scenario.updatedAt.slice(0, 10);
  return `three-oceans-plan-${day}.json`;
}

/**
 * Browser-only download helper. The file is the durable save; the JSON is
 * inputs only and never carries derived results.
 */
export function downloadScenarioFile(scenario: Scenario): string {
  const fileName = scenarioFileName(scenario);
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
