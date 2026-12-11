import { scenarioSchema, type Scenario } from "./scenario";

export const SCHEMA_VERSION = 7;

type Migration = (input: Record<string, unknown>) => Record<string, unknown>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** v4 dated one-off flows stored a month; v5 stores the first day of it. */
function withFirstOfMonth(value: unknown): unknown {
  if (typeof value !== "string") return value;
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? `${value}-01` : value;
}

function mapDatedItems(value: unknown): unknown {
  if (!Array.isArray(value)) return value;
  return value.map((item) =>
    isRecord(item) ? { ...item, date: withFirstOfMonth(item["date"]) } : item,
  );
}

/**
 * Version 7 was unreleased when the amount fields were renamed from the
 * monthly-sounding names to per-payment names. Normalize both released v6
 * documents and pre-release v7 documents in place. The cadence defaults keep
 * every monthly plan numerically unchanged.
 */
function withAmountDefaults(
  input: Record<string, unknown>,
): Record<string, unknown> {
  const accounts = Array.isArray(input["accounts"])
    ? input["accounts"].map((item) => {
        if (!isRecord(item)) return item;
        const next = { ...item };
        if (
          next["contributionAmount"] === undefined &&
          next["monthlyContribution"] !== undefined
        ) {
          next["contributionAmount"] = next["monthlyContribution"];
        }
        delete next["monthlyContribution"];
        if (
          next["employerContributionAmount"] === undefined &&
          next["employerMonthlyContribution"] !== undefined
        ) {
          next["employerContributionAmount"] =
            next["employerMonthlyContribution"];
        }
        delete next["employerMonthlyContribution"];
        if (next["contributionFrequency"] === undefined) {
          next["contributionFrequency"] = "Monthly";
        }
        if (next["type"] === "DC" && next["salaryFrequency"] === undefined) {
          next["salaryFrequency"] = "Annual";
        }
        return next;
      })
    : input["accounts"];

  const debts = isRecord(input["debts"])
    ? {
        ...input["debts"],
        loans: Array.isArray(input["debts"]["loans"])
          ? input["debts"]["loans"].map((item) => {
              if (!isRecord(item)) return item;
              const next = { ...item };
              if (
                next["paymentAmount"] === undefined &&
                next["minPayment"] !== undefined
              ) {
                next["paymentAmount"] = next["minPayment"];
              }
              delete next["minPayment"];
              if (next["paymentFrequency"] === undefined) {
                next["paymentFrequency"] = "Monthly";
              }
              return next;
            })
          : input["debts"]["loans"],
      }
    : input["debts"];

  return { ...input, accounts, debts };
}

/**
 * One function per version. An input document is upgraded step by step until it
 * reaches SCHEMA_VERSION, then validated once.
 */
const MIGRATIONS: Readonly<Record<number, Migration>> = {
  1: (input) => {
    const next: Record<string, unknown> = { ...input, schemaVersion: 2 };
    const settings = next["settings"];
    if (isRecord(settings)) {
      const cleaned = { ...settings };
      delete cleaned["locale"];
      next["settings"] = cleaned;
    }
    return next;
  },
  2: (input) => ({
    ...input,
    schemaVersion: 3,
    transfers: input["transfers"] ?? [],
    homePurchases: input["homePurchases"] ?? [],
  }),
  3: (input) => ({
    ...input,
    schemaVersion: 4,
  }),
  4: (input) => {
    const debts = isRecord(input["debts"])
      ? {
          ...input["debts"],
          lumpSums: mapDatedItems(input["debts"]["lumpSums"]),
        }
      : input["debts"];

    return {
      ...input,
      schemaVersion: 5,
      events: mapDatedItems(input["events"]),
      oneOffExpenses: input["oneOffExpenses"] ?? [],
      transfers: mapDatedItems(input["transfers"]),
      homePurchases: mapDatedItems(input["homePurchases"]),
      debts,
    };
  },
  // Version 6 adds optional plan display text; the shape needs no rewriting.
  5: (input) => ({
    ...input,
    schemaVersion: 6,
  }),
  // Version 7 makes the scenario a household. Existing data becomes person
  // one and owns every account and pension. Survivor settings stay empty until
  // a partner is added.
  6: (input) => {
    const you = isRecord(input["you"]) ? input["you"] : {};
    const assumptions = isRecord(input["assumptions"])
      ? input["assumptions"]
      : {};
    const cpp = assumptions["cpp"];
    const oas = assumptions["oas"];
    const cleanedAssumptions = { ...assumptions };
    delete cleanedAssumptions["cpp"];
    delete cleanedAssumptions["oas"];

    const withOwner = (value: unknown): unknown => {
      if (!Array.isArray(value)) return value;
      return value.map((item) => {
        if (!isRecord(item)) return item;
        const owner =
          item["owner"] === undefined ? "person_1" : item["owner"];
        return {
          ...item,
          ...(item["owner"] === undefined ? { owner } : {}),
          ...(item["type"] === "RRSP" &&
          item["contributor"] === undefined &&
          typeof owner === "string"
            ? { contributor: owner }
            : {}),
        };
      });
    };

    const withLoanRecycling = (value: unknown): unknown => {
      if (!isRecord(value) || !Array.isArray(value["loans"])) return value;
      return {
        ...value,
        loans: value["loans"].map((loan) =>
          isRecord(loan) && loan["recycleFreedPayment"] === undefined
            ? { ...loan, recycleFreedPayment: true }
            : loan,
        ),
      };
    };

    const withPensionDefaults = (value: unknown): unknown => {
      if (!Array.isArray(value)) return value;
      return value.map((item) =>
        isRecord(item)
          ? {
              ...item,
              ...(item["owner"] === undefined
                ? { owner: "person_1" }
                : {}),
              ...(item["survivorPercent"] === undefined
                ? { survivorPercent: 1 }
                : {}),
            }
          : item,
      );
    };

    const next: Record<string, unknown> = {
      ...input,
      schemaVersion: 7,
      household: {
        province: you["province"],
        pensionSplit: null,
        survivor: null,
        persons: [
          {
            id: "person_1",
            birthDate: you["birthDate"],
            lifJurisdiction: you["lifJurisdiction"],
            planStartAge: you["planStartAge"],
            planEndAge: you["planEndAge"],
            rrspConversionAge: you["rrspConversionAge"],
            liraConversionAge: you["liraConversionAge"],
            liraUnlockPercent: you["liraUnlockPercent"],
            cpp,
            oas,
          },
        ],
      },
      assumptions: cleanedAssumptions,
      accounts: withOwner(input["accounts"]),
      debts: withLoanRecycling(input["debts"]),
      pensions: withPensionDefaults(input["pensions"]),
    };
    delete next["you"];
    return withAmountDefaults(next);
  },
};

export type MigrationProblemCode =
  | "notObject"
  | "missingVersion"
  | "futureVersion"
  | "noMigration"
  | "notAdvanced";

export class ScenarioMigrationError extends Error {
  override name = "ScenarioMigrationError";
  readonly code: MigrationProblemCode;
  readonly params: Readonly<Record<string, string | number>>;

  constructor(
    code: MigrationProblemCode,
    message: string,
    params: Readonly<Record<string, string | number>> = {},
  ) {
    super(message);
    this.code = code;
    this.params = params;
  }
}

export function migrate(input: unknown): Scenario {
  if (!isRecord(input)) {
    throw new ScenarioMigrationError(
      "notObject",
      "A scenario must be a JSON object.",
    );
  }

  const rawVersion = input["schemaVersion"];
  if (typeof rawVersion !== "number" || !Number.isInteger(rawVersion)) {
    throw new ScenarioMigrationError(
      "missingVersion",
      "A scenario must carry an integer schemaVersion.",
    );
  }

  if (rawVersion > SCHEMA_VERSION) {
    throw new ScenarioMigrationError(
      "futureVersion",
      `Scenario schema version ${rawVersion} is newer than this app (${SCHEMA_VERSION}).`,
      { version: rawVersion, app: SCHEMA_VERSION },
    );
  }

  let current = input;
  let version = rawVersion;

  while (version < SCHEMA_VERSION) {
    const migration = MIGRATIONS[version];
    if (!migration) {
      throw new ScenarioMigrationError(
        "noMigration",
        `No migration is available from schema version ${version}.`,
        { version },
      );
    }
    current = migration(current);
    const nextVersion = current["schemaVersion"];
    if (typeof nextVersion !== "number" || nextVersion <= version) {
      throw new ScenarioMigrationError(
        "notAdvanced",
        `Migration from version ${version} did not advance the schema version.`,
        { version },
      );
    }
    version = nextVersion;
  }

  // Pre-release version 7 documents may still carry the monthly-sounding field
  // names. Normalization is idempotent and does not change the version.
  return scenarioSchema.parse(withAmountDefaults(current));
}
