import { scenarioSchema, type Scenario } from "./scenario";

export const SCHEMA_VERSION = 1;

type Migration = (input: Record<string, unknown>) => Record<string, unknown>;

/**
 * One function per version. There is nothing to migrate from yet, but the shape
 * is the contract: an input document is upgraded step by step until it reaches
 * SCHEMA_VERSION, then validated once.
 */
const MIGRATIONS: Readonly<Record<number, Migration>> = {};

export class ScenarioMigrationError extends Error {
  override name = "ScenarioMigrationError";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function migrate(input: unknown): Scenario {
  if (!isRecord(input)) {
    throw new ScenarioMigrationError("A scenario must be a JSON object.");
  }

  const rawVersion = input["schemaVersion"];
  if (typeof rawVersion !== "number" || !Number.isInteger(rawVersion)) {
    throw new ScenarioMigrationError(
      "A scenario must carry an integer schemaVersion.",
    );
  }

  if (rawVersion > SCHEMA_VERSION) {
    throw new ScenarioMigrationError(
      `Scenario schema version ${rawVersion} is newer than this app (${SCHEMA_VERSION}).`,
    );
  }

  let current = input;
  let version = rawVersion;

  while (version < SCHEMA_VERSION) {
    const migration = MIGRATIONS[version];
    if (!migration) {
      throw new ScenarioMigrationError(
        `No migration is available from schema version ${version}.`,
      );
    }
    current = migration(current);
    const nextVersion = current["schemaVersion"];
    if (typeof nextVersion !== "number" || nextVersion <= version) {
      throw new ScenarioMigrationError(
        `Migration from version ${version} did not advance the schema version.`,
      );
    }
    version = nextVersion;
  }

  return scenarioSchema.parse(current);
}
