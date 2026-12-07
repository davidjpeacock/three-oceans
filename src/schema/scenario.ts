import { liraUnlockCapFor } from "../model/tax-config";
import { isValidLocalDate } from "../model/dates";
import { z } from "zod";

export const ACCOUNT_TYPES = [
  "RRSP",
  "RRIF",
  "LIRA",
  "LIF",
  "TFSA",
  "Non-Registered",
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];

export const PROVINCE_CODES = [
  "AB",
  "BC",
  "MB",
  "NB",
  "NL",
  "NS",
  "NT",
  "NU",
  "ON",
  "PE",
  "QC",
  "SK",
  "YT",
] as const;

export type ProvinceCode = (typeof PROVINCE_CODES)[number];

export const LIF_JURISDICTIONS = [...PROVINCE_CODES, "FED"] as const;

export type LifJurisdiction = (typeof LIF_JURISDICTIONS)[number];

const idSchema = z
  .string()
  .regex(
    /^[a-z][a-z0-9_]*$/,
    "Ids must start with a lowercase letter and use lowercase letters, digits, or underscores.",
  );

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a YYYY-MM-DD date.")
  .refine((value) => {
    const [year, month, day] = value.split("-").map(Number);
    return (
      year !== undefined &&
      month !== undefined &&
      day !== undefined &&
      year >= 1920 &&
      year <= 2150 &&
      isValidLocalDate(year, month, day)
    );
  }, "Use a real calendar date.");

const monthSchema = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use a YYYY-MM month.");

const updatedAtSchema = z
  .string()
  .regex(
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/,
    "Use an ISO 8601 timestamp with an offset.",
  );

const settingsSchema = z
  .object({
    currency: z.literal("CAD"),
    locale: z.string().min(2),
  })
  .strict();

const youSchema = z
  .object({
    birthDate: dateSchema,
    province: z.enum(PROVINCE_CODES),
    lifJurisdiction: z.enum(LIF_JURISDICTIONS),
    planStartAge: z.number().int().min(50).max(109),
    planEndAge: z.number().int().min(55).max(110),
    rrspConversionAge: z.number().int().min(50).max(71),
    liraConversionAge: z.number().int().min(50).max(71),
    liraUnlockPercent: z.number().min(0).max(1),
  })
  .strict();

const horizonSchema = z
  .object({
    length: z.number().int().positive().max(600),
    unit: z.enum(["Years", "Months"]),
  })
  .strict();

const governmentBenefitSchema = z
  .object({
    baseAt65: z.number().nonnegative(),
    startAge: z.number().int().min(55).max(75),
  })
  .strict();

const assumptionsSchema = z
  .object({
    inflationRate: z.number().min(-0.5).max(0.5),
    horizon: horizonSchema,
    desiredAfterTaxIncome: z.number().nonnegative(),
    cpp: governmentBenefitSchema,
    oas: governmentBenefitSchema,
  })
  .strict();

const accountBaseShape = {
  id: idSchema,
  name: z.string().min(1),
  vehicle: z.string().min(1).optional(),
  startBalance: z.number().nonnegative(),
  monthlyContribution: z.number().nonnegative(),
  annualReturn: z.number().min(-1).max(1),
};

const rrspAccountSchema = z
  .object({ ...accountBaseShape, type: z.literal("RRSP") })
  .strict();

const rrifAccountSchema = z
  .object({ ...accountBaseShape, type: z.literal("RRIF") })
  .strict();

const liraAccountSchema = z
  .object({ ...accountBaseShape, type: z.literal("LIRA") })
  .strict();

const lifAccountSchema = z
  .object({ ...accountBaseShape, type: z.literal("LIF") })
  .strict();

const tfsaAccountSchema = z
  .object({
    ...accountBaseShape,
    type: z.literal("TFSA"),
    retirement: z.boolean().default(true),
  })
  .strict();

const nonRegisteredAccountSchema = z
  .object({ ...accountBaseShape, type: z.literal("Non-Registered") })
  .strict();

export const accountSchema = z.discriminatedUnion("type", [
  rrspAccountSchema,
  rrifAccountSchema,
  liraAccountSchema,
  lifAccountSchema,
  tfsaAccountSchema,
  nonRegisteredAccountSchema,
]);

export type Account = z.infer<typeof accountSchema>;

const loanSchema = z
  .object({
    id: idSchema,
    name: z.string().min(1),
    balance: z.number().nonnegative(),
    minPayment: z.number().nonnegative(),
    rate: z.number().min(0).max(1),
  })
  .strict();

export type Loan = z.infer<typeof loanSchema>;

const rolloverSchema = z
  .object({
    enabled: z.boolean(),
    account: z.union([idSchema, z.literal("Proportional")]),
    vehicle: z.string().min(1),
  })
  .strict();

const debtLumpSumSchema = z
  .object({
    id: idSchema,
    date: monthSchema,
    amount: z.number().nonnegative(),
    target: idSchema.nullable(),
  })
  .strict();

const debtsSchema = z
  .object({
    loans: z.array(loanSchema),
    strategy: z.enum(["Avalanche", "Snowball"]),
    monthlyTopUp: z.number().nonnegative(),
    rollover: rolloverSchema,
    lumpSums: z.array(debtLumpSumSchema),
  })
  .strict();

export type Debts = z.infer<typeof debtsSchema>;

const pensionSchema = z
  .object({
    id: idSchema,
    name: z.string().min(1),
    startAge: z.number().int().min(50).max(75),
    annualBenefit: z.number().nonnegative(),
    bridgeTo65: z.number().nonnegative(),
    indexingShare: z.number().min(0).max(1),
  })
  .strict();

export type Pension = z.infer<typeof pensionSchema>;

const eventSchema = z
  .object({
    id: idSchema,
    date: monthSchema,
    amount: z.number(),
    account: idSchema,
  })
  .strict();

export type ScenarioEvent = z.infer<typeof eventSchema>;

export const scenarioSchema = z
  .object({
    schemaVersion: z.literal(1),
    updatedAt: updatedAtSchema,
    settings: settingsSchema,
    you: youSchema,
    assumptions: assumptionsSchema,
    accounts: z.array(accountSchema),
    debts: debtsSchema,
    pensions: z.array(pensionSchema),
    events: z.array(eventSchema),
  })
  .strict();

export type Scenario = z.infer<typeof scenarioSchema>;
export type ScenarioInput = z.input<typeof scenarioSchema>;

export type ValidationProblemCode =
  | "duplicateId"
  | "unknownAccount"
  | "unknownLoan"
  | "planEnd"
  | "liraUnlockNoAccount"
  | "liraUnlockCap"
  | "invalidType"
  | "invalidValue"
  | "tooSmall"
  | "tooBig"
  | "formatDate"
  | "formatMonth"
  | "formatTimestamp"
  | "unrecognizedKeys";

export type ValidationProblem = {
  path: string;
  message: string;
  code?: ValidationProblemCode;
  params?: Readonly<Record<string, string | number>>;
};

export type ValidationSuccess = {
  ok: true;
  data: Scenario;
  errors: [];
  warnings: ValidationProblem[];
};

export type ValidationFailure = {
  ok: false;
  data: null;
  errors: ValidationProblem[];
  warnings: ValidationProblem[];
};

export type ValidationResult = ValidationSuccess | ValidationFailure;

function duplicateIds(
  items: ReadonlyArray<{ id: string }>,
  path: string,
): ValidationProblem[] {
  const seen = new Set<string>();
  const problems: ValidationProblem[] = [];
  items.forEach((item, index) => {
    if (seen.has(item.id)) {
      problems.push({
        path: `${path}.${index}.id`,
        message: `Duplicate id "${item.id}".`,
        code: "duplicateId",
        params: { id: item.id },
      });
    }
    seen.add(item.id);
  });
  return problems;
}

function collectWarnings(scenario: Scenario): ValidationProblem[] {
  const warnings: ValidationProblem[] = [];
  const accountIds = new Set(scenario.accounts.map((account) => account.id));
  const loanIds = new Set(scenario.debts.loans.map((loan) => loan.id));

  warnings.push(
    ...duplicateIds(scenario.accounts, "accounts"),
    ...duplicateIds(scenario.debts.loans, "debts.loans"),
    ...duplicateIds(scenario.pensions, "pensions"),
    ...duplicateIds(scenario.events, "events"),
    ...duplicateIds(scenario.debts.lumpSums, "debts.lumpSums"),
  );

  scenario.events.forEach((event, index) => {
    if (!accountIds.has(event.account)) {
      warnings.push({
        path: `events.${index}.account`,
        message: `Unknown account id "${event.account}".`,
        code: "unknownAccount",
        params: { id: event.account },
      });
    }
  });

  scenario.debts.lumpSums.forEach((lumpSum, index) => {
    if (lumpSum.target !== null && !loanIds.has(lumpSum.target)) {
      warnings.push({
        path: `debts.lumpSums.${index}.target`,
        message: `Unknown loan id "${lumpSum.target}".`,
        code: "unknownLoan",
        params: { id: lumpSum.target },
      });
    }
  });

  if (
    scenario.debts.rollover.account !== "Proportional" &&
    !accountIds.has(scenario.debts.rollover.account)
  ) {
    warnings.push({
      path: "debts.rollover.account",
      message: `Unknown account id "${scenario.debts.rollover.account}".`,
      code: "unknownAccount",
      params: { id: scenario.debts.rollover.account },
    });
  }

  if (scenario.you.planStartAge >= scenario.you.planEndAge) {
    warnings.push({
      path: "you.planEndAge",
      message: "Plan end age must be later than the plan start age.",
      code: "planEnd",
    });
  }

  if (
    scenario.you.liraUnlockPercent > 0 &&
    !scenario.accounts.some(
      (account) => account.type === "LIRA" || account.type === "LIF",
    )
  ) {
    warnings.push({
      path: "you.liraUnlockPercent",
      message: "A LIRA unlock percentage has no LIRA or LIF account to apply to.",
      code: "liraUnlockNoAccount",
    });
  }

  const unlockCap = liraUnlockCapFor(
    scenario.you.lifJurisdiction,
    scenario.you.liraConversionAge,
  );
  if (scenario.you.liraUnlockPercent > unlockCap) {
    warnings.push({
      path: "you.liraUnlockPercent",
      message: `${scenario.you.lifJurisdiction} permits at most ${Math.round(unlockCap * 100)}% unlocking at conversion age ${scenario.you.liraConversionAge}.`,
      code: "liraUnlockCap",
      params: {
        jurisdiction: scenario.you.lifJurisdiction,
        percent: Math.round(unlockCap * 100),
        age: scenario.you.liraConversionAge,
      },
    });
  }

  return warnings;
}

/**
 * Give schema issues a stable code so the presentation layer can translate
 * them without matching on English text. `message` stays the canonical
 * fallback for import and export.
 */
export function zodProblem(
  issue: z.core.$ZodIssue,
): ValidationProblem {
  const problem: ValidationProblem = {
    path: issue.path.map(String).join("."),
    message: issue.message,
  };

  if (issue.code === "invalid_type") {
    return { ...problem, code: "invalidType" };
  }
  if (issue.code === "invalid_value") {
    return { ...problem, code: "invalidValue" };
  }
  if (issue.code === "too_small") {
    return {
      ...problem,
      code: "tooSmall",
      params: { minimum: String(issue.minimum) },
    };
  }
  if (issue.code === "too_big") {
    return {
      ...problem,
      code: "tooBig",
      params: { maximum: String(issue.maximum) },
    };
  }
  if (issue.code === "unrecognized_keys") {
    return {
      ...problem,
      code: "unrecognizedKeys",
      params: { keys: issue.keys.join(", ") },
    };
  }
  if (issue.message === "Use a YYYY-MM-DD date.") {
    return { ...problem, code: "formatDate" };
  }
  if (issue.message === "Use a YYYY-MM month.") {
    return { ...problem, code: "formatMonth" };
  }
  if (issue.message === "Use an ISO 8601 timestamp with an offset.") {
    return { ...problem, code: "formatTimestamp" };
  }
  return problem;
}

export function validateScenario(input: unknown): ValidationResult {
  const parsed = scenarioSchema.safeParse(input);

  if (!parsed.success) {
    return {
      ok: false,
      data: null,
      errors: parsed.error.issues.map(zodProblem),
      warnings: [],
    };
  }

  return {
    ok: true,
    data: parsed.data,
    errors: [],
    warnings: collectWarnings(parsed.data),
  };
}
