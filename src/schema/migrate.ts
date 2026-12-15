import {
  accountAllowsContributions,
  scenarioSchema,
  type AccountType,
  type Scenario,
} from "./scenario";
import {
  paymentsPerYear,
  type SalaryFrequency,
} from "../model/payments";

export const SCHEMA_VERSION = 8;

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

function isRawInputFormat(input: Record<string, unknown>): boolean {
  const assumptions = isRecord(input["assumptions"])
    ? input["assumptions"]
    : {};
  if (assumptions["desiredIncomeUnit"] !== undefined) return true;
  const household = isRecord(input["household"]) ? input["household"] : {};
  const persons = Array.isArray(household["persons"])
    ? household["persons"]
    : [];
  return persons.some(
    (person) =>
      isRecord(person) &&
      isRecord(person["cpp"]) &&
      person["cpp"]["unit"] !== undefined,
  );
}

/**
 * Version 7 was unreleased when the amount fields were renamed and the input
 * model changed from canonical annual values to the raw amount plus unit. The
 * presence of the new unit fields marks a raw-input document; older documents
 * are annual and their salary is converted to the stored pay frequency.
 */
function withAmountDefaults(
  input: Record<string, unknown>,
  rawInputs: boolean,
): Record<string, unknown> {
  const accounts = Array.isArray(input["accounts"])
    ? input["accounts"].map((item) => {
        if (!isRecord(item)) return item;
        const next = { ...item };
        const type =
          typeof next["type"] === "string"
            ? (next["type"] as AccountType)
            : null;
        const allowsContributions =
          type !== null && accountAllowsContributions(type);
        if (
          allowsContributions &&
          next["contributionAmount"] === undefined &&
          next["monthlyContribution"] !== undefined
        ) {
          next["contributionAmount"] = next["monthlyContribution"];
        }
        delete next["monthlyContribution"];
        if (
          allowsContributions &&
          next["employerContributionAmount"] === undefined &&
          next["employerMonthlyContribution"] !== undefined
        ) {
          next["employerContributionAmount"] =
            next["employerMonthlyContribution"];
        }
        delete next["employerMonthlyContribution"];
        if (allowsContributions) {
          if (next["contributionFrequency"] === undefined) {
            next["contributionFrequency"] = "Monthly";
          }
        } else {
          delete next["contributionAmount"];
          delete next["contributionFrequency"];
        }
        if (next["type"] === "DC" && next["salaryFrequency"] === undefined) {
          next["salaryFrequency"] = "Annual";
        }
        if (
          !rawInputs &&
          next["type"] === "DC" &&
          typeof next["pensionableEarnings"] === "number" &&
          typeof next["salaryFrequency"] === "string"
        ) {
          next["pensionableEarnings"] =
            next["pensionableEarnings"] /
            paymentsPerYear(next["salaryFrequency"] as SalaryFrequency);
        }
        return next;
      })
    : input["accounts"];

  const debts = isRecord(input["debts"])
    ? {
        ...input["debts"],
        topUpAmount:
          input["debts"]["topUpAmount"] ??
          input["debts"]["monthlyTopUp"] ??
          0,
        topUpFrequency: input["debts"]["topUpFrequency"] ?? "Monthly",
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
              if (next["paymentMode"] === undefined) {
                next["paymentMode"] = "Payment";
              }
              return next;
            })
          : input["debts"]["loans"],
      }
    : input["debts"];
  if (isRecord(debts)) {
    delete debts["monthlyTopUp"];
  }

  const household = isRecord(input["household"])
    ? {
        ...input["household"],
        persons: Array.isArray(input["household"]["persons"])
          ? input["household"]["persons"].map((person) => {
              if (!isRecord(person)) return person;
              const next = { ...person };
              const cpp = isRecord(next["cpp"]) ? { ...next["cpp"] } : null;
              const oas = isRecord(next["oas"]) ? { ...next["oas"] } : null;
              if (cpp && cpp["unit"] === undefined) cpp["unit"] = "Annual";
              if (oas && oas["unit"] === undefined) oas["unit"] = "Annual";
              if (cpp) next["cpp"] = cpp;
              if (oas) next["oas"] = oas;
              return next;
            })
          : input["household"]["persons"],
      }
    : input["household"];

  const assumptions = isRecord(input["assumptions"])
    ? {
        ...input["assumptions"],
        desiredIncomeUnit:
          input["assumptions"]["desiredIncomeUnit"] ?? "Annual",
      }
    : input["assumptions"];

  const pensions = Array.isArray(input["pensions"])
    ? input["pensions"].map((item) => {
        if (!isRecord(item)) return item;
        const next = { ...item };
        if (
          next["benefitAmount"] === undefined &&
          next["annualBenefit"] !== undefined
        ) {
          next["benefitAmount"] = next["annualBenefit"];
        }
        delete next["annualBenefit"];
        if (next["benefitUnit"] === undefined) {
          next["benefitUnit"] = "Annual";
        }
        return next;
      })
    : input["pensions"];

  return {
    ...input,
    accounts,
    debts,
    household,
    assumptions,
    pensions,
  };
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
    return withAmountDefaults(next, false);
  },
  // Version 8 adds optional disability income and the RDSP account type.
  // Existing documents need no rewriting; new fields default on validation.
  7: (input) => ({
    ...input,
    schemaVersion: 8,
  }),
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

  // Normalize field names and annual input values written during version 7
  // development. Normalization is idempotent and does not change the version;
  // new documents carry the unit fields and are left as raw inputs.
  return scenarioSchema.parse(
    withAmountDefaults(current, isRawInputFormat(current)),
  );
}
