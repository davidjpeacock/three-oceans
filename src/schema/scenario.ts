import { liraUnlockCapFor } from "../model/tax-config";
import { isValidLocalDate, turnedAgeForYear } from "../model/dates";
import { parseLocalDate } from "../model/parse";
import {
  CONTRIBUTION_ACCOUNT_TYPES,
  type ContributionAccountType,
} from "../model/contributions";
import {
  INCOME_UNITS,
  PAYMENT_FREQUENCIES,
  SALARY_FREQUENCIES,
  annualSalaryFromPeriod,
  monthlyPaymentEquivalent,
} from "../model/payments";
import { z } from "zod";

export const ACCOUNT_TYPES = [
  "RRSP",
  "RRIF",
  "LIRA",
  "LIF",
  "DC",
  "TFSA",
  "FHSA",
  "RDSP",
  "Non-Registered",
] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];

/** True when the legal account type accepts regular contributions. */
export function accountAllowsContributions(
  type: AccountType | "",
): type is ContributionAccountType {
  return (
    type !== "" &&
    (CONTRIBUTION_ACCOUNT_TYPES as readonly string[]).includes(type)
  );
}

export const CONTRIBUTION_BASES = ["Dollars", "Percent"] as const;

export type ContributionBasis = (typeof CONTRIBUTION_BASES)[number];

const paymentFrequencySchema = z.enum(PAYMENT_FREQUENCIES);
const salaryFrequencySchema = z.enum(SALARY_FREQUENCIES);
const incomeUnitSchema = z.enum(INCOME_UNITS);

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

/** Longest tagline a plan may carry. */
export const TAGLINE_MAX_LENGTH = 160;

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
  })
  .strict();

/**
 * CPP/QPP can start from 60 and OAS from 65; both must start by 70 to receive
 * the maximum deferral the model supports. The program-specific ranges keep an
 * imported file from producing an impossible benefit.
 */
function governmentBenefitSchema(minAge: number, maxAge: number) {
  return z
    .object({
      baseAt65: z.number().nonnegative(),
      unit: incomeUnitSchema.default("Annual"),
      startAge: z.number().int().min(minAge).max(maxAge),
    })
    .strict();
}

const cppBenefitSchema = governmentBenefitSchema(60, 70);
const oasBenefitSchema = governmentBenefitSchema(65, 70);

const cppDisabilitySchema = z
  .object({
    benefitAmount: z.number().nonnegative(),
    benefitUnit: incomeUnitSchema.default("Monthly"),
    startAge: z.number().int().min(18).max(64),
  })
  .strict();

const personSchema = z
  .object({
    id: idSchema,
    birthDate: dateSchema,
    lifJurisdiction: z.enum(LIF_JURISDICTIONS),
    planStartAge: z.number().int().min(50).max(109),
    planEndAge: z.number().int().min(55).max(110),
    rrspConversionAge: z.number().int().min(50).max(71),
    liraConversionAge: z.number().int().min(50).max(71),
    liraUnlockPercent: z.number().min(0).max(1),
    cpp: cppBenefitSchema,
    oas: oasBenefitSchema,
    cppDisability: cppDisabilitySchema.nullable().default(null),
  })
  .strict();

export type Person = z.infer<typeof personSchema>;

const pensionSplitSchema = z
  .object({
    fromPersonId: idSchema,
    toPersonId: idSchema,
    percent: z.number().min(0).max(0.5),
  })
  .strict();

const survivorSchema = z
  .object({
    spendingPercent: z.number().min(0).max(1),
    cppSurvivorPercent: z.number().min(0).max(1),
  })
  .strict();

const householdSchema = z
  .object({
    persons: z.array(personSchema).min(1).max(2),
    province: z.enum(PROVINCE_CODES),
    pensionSplit: pensionSplitSchema.nullable(),
    survivor: survivorSchema.nullable(),
  })
  .strict();

const horizonSchema = z
  .object({
    length: z.number().int().positive().max(600),
    unit: z.enum(["Years", "Months"]),
  })
  .strict();

const assumptionsSchema = z
  .object({
    inflationRate: z.number().min(-0.5).max(0.5),
    horizon: horizonSchema,
    desiredAfterTaxIncome: z.number().nonnegative(),
    desiredIncomeUnit: incomeUnitSchema.default("Annual"),
  })
  .strict();

const accountBaseShape = {
  id: idSchema,
  owner: idSchema,
  name: z.string().min(1),
  vehicle: z.string().min(1).optional(),
  startBalance: z.number().nonnegative(),
  annualReturn: z.number().min(-1).max(1),
};

const contributionShape = {
  contributionAmount: z.number().nonnegative(),
  contributionFrequency: paymentFrequencySchema.default("Monthly"),
};

const retirementAllocationSchema = z
  .object({
    /** Share of the account moved to the post-retirement return. */
    share: z.number().min(0).max(1),
    /** Annual return of the moved share from drawdown start. */
    annualReturn: z.number().min(-1).max(1),
    /** Optional display label for the moved share. */
    vehicle: z.string().min(1).optional(),
  })
  .strict();

const retirementAllocationShape = {
  retirementAllocation: retirementAllocationSchema.optional(),
};

const rrspAccountSchema = z
  .object({
    ...accountBaseShape,
    ...contributionShape,
    ...retirementAllocationShape,
    type: z.literal("RRSP"),
    /** The person who contributed; absent means the owner is the contributor. */
    contributor: idSchema.optional(),
  })
  .strict();

const rrifAccountSchema = z
  .object({
    ...accountBaseShape,
    ...retirementAllocationShape,
    type: z.literal("RRIF"),
  })
  .strict();

const liraAccountSchema = z
  .object({
    ...accountBaseShape,
    ...retirementAllocationShape,
    type: z.literal("LIRA"),
  })
  .strict();

const lifAccountSchema = z
  .object({
    ...accountBaseShape,
    ...retirementAllocationShape,
    type: z.literal("LIF"),
  })
  .strict();

const contributionBasisSchema = z.enum(CONTRIBUTION_BASES);

const dcAccountSchema = z
  .object({
    ...accountBaseShape,
    ...contributionShape,
    ...retirementAllocationShape,
    type: z.literal("DC"),
    employerContributionAmount: z.number().nonnegative(),
    /** Annual earnings that percentage contributions and a percentage cap use. */
    pensionableEarnings: z.number().nonnegative().optional(),
    /** How often pensionable earnings are paid; display and entry only. */
    salaryFrequency: salaryFrequencySchema.default("Annual"),
    /** The unit for both employee and employer contributions. */
    contributionBasis: contributionBasisSchema.optional(),
    employeeContributionPercent: z.number().min(0).max(1).optional(),
    employerContributionPercent: z.number().min(0).max(1).optional(),
    /** The unit for the optional employer annual cap. */
    employerCapBasis: contributionBasisSchema.optional(),
    employerAnnualCap: z.number().nonnegative().optional(),
    employerAnnualCapPercent: z.number().min(0).max(1).optional(),
    /** The drawdown behaviour the plan converts into at retirement. */
    conversion: z.enum(["LIF", "RRSP"]),
  })
  .strict();

const tfsaAccountSchema = z
  .object({
    ...accountBaseShape,
    ...contributionShape,
    ...retirementAllocationShape,
    type: z.literal("TFSA"),
    retirement: z.boolean().default(true),
  })
  .strict();

const fhsaAccountSchema = z
  .object({
    ...accountBaseShape,
    ...contributionShape,
    type: z.literal("FHSA"),
    /** Month the first FHSA was opened; starts the 15-year clock. */
    openedOn: monthSchema.optional(),
  })
  .strict();

const rdspAccountSchema = z
  .object({
    ...accountBaseShape,
    ...contributionShape,
    type: z.literal("RDSP"),
    /** Part of the starting balance that is the owner's after-tax contributions. */
    startingContributionBasis: z.number().nonnegative(),
    /** User-asserted annual grant and bond deposits. */
    annualGrantAmount: z.number().nonnegative().default(0),
    annualBondAmount: z.number().nonnegative().default(0),
  })
  .strict()
  .refine((value) => value.startingContributionBasis <= value.startBalance, {
    path: ["startingContributionBasis"],
    message:
      "Contributions in the starting balance cannot exceed the starting balance.",
  });

const nonRegisteredAccountSchema = z
  .object({
    ...accountBaseShape,
    ...contributionShape,
    type: z.literal("Non-Registered"),
  })
  .strict();

export const accountSchema = z.discriminatedUnion("type", [
  rrspAccountSchema,
  rrifAccountSchema,
  liraAccountSchema,
  lifAccountSchema,
  dcAccountSchema,
  tfsaAccountSchema,
  fhsaAccountSchema,
  rdspAccountSchema,
  nonRegisteredAccountSchema,
]);

export type Account = z.infer<typeof accountSchema>;

const loanBaseShape = {
  id: idSchema,
  name: z.string().min(1),
  balance: z.number().nonnegative(),
  paymentFrequency: paymentFrequencySchema.default("Monthly"),
  rate: z.number().min(0).max(1),
  /** Keep this loan's minimum in the debt budget after it is paid off. */
  recycleFreedPayment: z.boolean().default(true),
};

const paymentLoanSchema = z
  .object({
    ...loanBaseShape,
    paymentMode: z.literal("Payment"),
    paymentAmount: z.number().nonnegative(),
  })
  .strict();

const termLoanSchema = z
  .object({
    ...loanBaseShape,
    paymentMode: z.literal("Term"),
    amortizationTerm: z.number().positive(),
    termUnit: z.enum(["Years", "Months"]),
  })
  .strict();

const loanSchema = z.discriminatedUnion("paymentMode", [
  paymentLoanSchema,
  termLoanSchema,
]);

export type PaymentLoan = z.infer<typeof paymentLoanSchema>;
export type TermLoan = z.infer<typeof termLoanSchema>;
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
    date: dateSchema,
    amount: z.number().nonnegative(),
    target: idSchema.nullable(),
  })
  .strict();

const debtsSchema = z
  .object({
    loans: z.array(loanSchema),
    strategy: z.enum(["Avalanche", "Snowball"]),
    topUpAmount: z.number().nonnegative(),
    topUpFrequency: paymentFrequencySchema.default("Monthly"),
    rollover: rolloverSchema,
    lumpSums: z.array(debtLumpSumSchema),
  })
  .strict();

export type Debts = z.infer<typeof debtsSchema>;

const pensionSchema = z
  .object({
    id: idSchema,
    owner: idSchema,
    name: z.string().min(1),
    startAge: z.number().int().min(50).max(75),
    benefitAmount: z.number().nonnegative(),
    benefitUnit: incomeUnitSchema.default("Annual"),
    bridgeTo65: z.number().nonnegative(),
    indexingShare: z.number().min(0).max(1),
    survivorPercent: z.number().min(0).max(1),
  })
  .strict();

export type Pension = z.infer<typeof pensionSchema>;

const provincialDisabilitySupportSchema = z
  .object({
    id: idSchema,
    owner: idSchema,
    name: z.string().min(1),
    benefitAmount: z.number().nonnegative(),
    benefitUnit: incomeUnitSchema.default("Annual"),
    startAge: z.number().int().min(18).max(109),
    endAge: z.number().int().min(19).max(110),
    indexingShare: z.number().min(0).max(1).default(0),
  })
  .strict()
  .refine((value) => value.endAge > value.startAge, {
    path: ["endAge"],
    message: "End age must be later than start age.",
  });

export type ProvincialDisabilitySupport = z.infer<
  typeof provincialDisabilitySupportSchema
>;

const eventSchema = z
  .object({
    id: idSchema,
    date: dateSchema,
    amount: z.number(),
    account: idSchema,
  })
  .strict();

export type ScenarioEvent = z.infer<typeof eventSchema>;

const oneOffExpenseSchema = z
  .object({
    id: idSchema,
    date: dateSchema,
    amount: z.number().nonnegative(),
    label: z.string().min(1).optional(),
  })
  .strict();

export type OneOffExpense = z.infer<typeof oneOffExpenseSchema>;

/**
 * A direct transfer between registered accounts. The account types determine
 * the tax treatment; the engine only supports the FHSA/RRSP directions that the
 * home-purchase model needs.
 */
const transferSchema = z
  .object({
    id: idSchema,
    date: dateSchema,
    fromAccount: idSchema,
    toAccount: idSchema,
    amount: z.number().positive(),
  })
  .strict();

export type ScenarioTransfer = z.infer<typeof transferSchema>;

const hbpRepaymentSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("minimum") }).strict(),
  z
    .object({
      mode: z.literal("custom"),
      annualAmount: z.number().positive(),
    })
    .strict(),
  z.object({ mode: z.literal("none") }).strict(),
]);

const hbpPurchaseSchema = z
  .object({
    id: idSchema,
    date: dateSchema,
    program: z.literal("HBP"),
    account: idSchema,
    amount: z.number().positive(),
    repayment: hbpRepaymentSchema,
    repaymentAccount: idSchema.optional(),
  })
  .strict();

const fhsaPurchaseSchema = z
  .object({
    id: idSchema,
    date: dateSchema,
    program: z.literal("FHSA"),
    account: idSchema,
    amount: z.number().positive(),
  })
  .strict();

const homePurchaseSchema = z.discriminatedUnion("program", [
  hbpPurchaseSchema,
  fhsaPurchaseSchema,
]);

export type ScenarioHomePurchase = z.infer<typeof homePurchaseSchema>;

export const scenarioSchema = z
  .object({
    schemaVersion: z.literal(8),
    updatedAt: updatedAtSchema,
    name: z.string().trim().max(80).optional(),
    tagline: z.string().trim().max(TAGLINE_MAX_LENGTH).optional(),
    settings: settingsSchema,
    household: householdSchema,
    assumptions: assumptionsSchema,
    accounts: z.array(accountSchema),
    debts: debtsSchema,
    pensions: z.array(pensionSchema),
    provincialDisabilitySupports: z
      .array(provincialDisabilitySupportSchema)
      .default([]),
    events: z.array(eventSchema),
    oneOffExpenses: z.array(oneOffExpenseSchema),
    transfers: z.array(transferSchema),
    homePurchases: z.array(homePurchaseSchema),
  })
  .strict();

export type Scenario = z.infer<typeof scenarioSchema>;

export type ValidationProblemCode =
  | "duplicateId"
  | "unknownOwner"
  | "unknownContributor"
  | "unknownSplitPerson"
  | "survivorRequired"
  | "survivorWithoutPartner"
  | "survivorPercentReview"
  | "unknownAccount"
  | "unknownLoan"
  | "loanTermTooLong"
  | "loanPaymentTooLow"
  | "planEnd"
  | "liraUnlockNoAccount"
  | "liraUnlockCap"
  | "rolloverLockedAccount"
  | "invalidType"
  | "invalidValue"
  | "tooSmall"
  | "tooBig"
  | "formatDate"
  | "formatMonth"
  | "formatTimestamp"
  | "unrecognizedKeys"
  | "unknownTransferAccount"
  | "unknownHomeAccount"
  | "homeAccountType"
  | "homeRepaymentAccount"
  | "transferDirection"
  | "fhsaOpenedOn"
  | "hbpAge"
  | "rrspConversionAge"
  | "homeSourceBalance"
  | "fhsaAtDrawdown"
  | "fhsaAfterWithdrawal"
  | "homeDate"
  | "homeModeConflict"
  | "homeBeforeDrawdown"
  | "homeRetired"
  | "eventOutsideProjection"
  | "lumpSumOutsideSimulation"
  | "expenseOutsideDrawdown"
  | "dcPercentWithoutEarnings"
  | "cppDisabilityOverlap"
  | "rdspBasisExceedsBalance"
  | "supportEndAge"
  | "rdspGrantLimit"
  | "rdspBondLimit";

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
  const persons = scenario.household.persons;
  const personIds = new Set(persons.map((entry) => entry.id));
  const personById = new Map(persons.map((entry) => [entry.id, entry]));
  const accountOwnerById = new Map(
    scenario.accounts.map((account) => [account.id, account.owner]),
  );

  warnings.push(
    ...duplicateIds(scenario.household.persons, "household.persons"),
    ...duplicateIds(scenario.accounts, "accounts"),
    ...duplicateIds(scenario.debts.loans, "debts.loans"),
    ...duplicateIds(scenario.pensions, "pensions"),
    ...duplicateIds(
      scenario.provincialDisabilitySupports,
      "provincialDisabilitySupports",
    ),
    ...duplicateIds(scenario.events, "events"),
    ...duplicateIds(scenario.oneOffExpenses, "oneOffExpenses"),
    ...duplicateIds(scenario.debts.lumpSums, "debts.lumpSums"),
    ...duplicateIds(scenario.transfers, "transfers"),
    ...duplicateIds(scenario.homePurchases, "homePurchases"),
  );

  scenario.accounts.forEach((account, index) => {
    if (!personIds.has(account.owner)) {
      warnings.push({
        path: `accounts.${index}.owner`,
        message: `Unknown person id "${account.owner}".`,
        code: "unknownOwner",
        params: { id: account.owner },
      });
    }
    if (
      account.type === "RRSP" &&
      account.contributor !== undefined &&
      !personIds.has(account.contributor)
    ) {
      warnings.push({
        path: `accounts.${index}.contributor`,
        message: `Unknown person id "${account.contributor}".`,
        code: "unknownContributor",
        params: { id: account.contributor },
      });
    }
  });

  scenario.pensions.forEach((pension, index) => {
    if (!personIds.has(pension.owner)) {
      warnings.push({
        path: `pensions.${index}.owner`,
        message: `Unknown person id "${pension.owner}".`,
        code: "unknownOwner",
        params: { id: pension.owner },
      });
    }
  });

  scenario.provincialDisabilitySupports.forEach((support, index) => {
    if (!personIds.has(support.owner)) {
      warnings.push({
        path: `provincialDisabilitySupports.${index}.owner`,
        message: `Unknown person id "${support.owner}".`,
        code: "unknownOwner",
        params: { id: support.owner },
      });
    }
  });

  if (persons.length === 1 && scenario.household.survivor) {
    warnings.push({
      path: "household.survivor",
      message: "Survivor settings have no effect without a partner.",
      code: "survivorWithoutPartner",
    });
  }

  const endYears = persons.map((person) => {
    const birthDate = parseLocalDate(person.birthDate);
    return birthDate ? birthDate.year + person.planEndAge : null;
  });
  const hasSurvivorYears =
    endYears.every((year) => year !== null) &&
    new Set(endYears).size > 1;
  if (persons.length > 1 && hasSurvivorYears) {
    scenario.pensions.forEach((pension, index) => {
      if (pension.survivorPercent > 0.999) {
        warnings.push({
          path: `pensions.${index}.survivorPercent`,
          message:
            "Review the 100% survivor benefit for this pension.",
          code: "survivorPercentReview",
        });
      }
    });
  }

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

  const accountTypes = new Map(
    scenario.accounts.map((account) => [account.id, account.type]),
  );

  scenario.accounts.forEach((account, index) => {
    if (account.type !== "FHSA" || !account.openedOn) return;
    const owner = personById.get(account.owner);
    const birthDate = owner ? parseLocalDate(owner.birthDate) : null;
    if (account.openedOn < "2023-04") {
      warnings.push({
        path: `accounts.${index}.openedOn`,
        message: "FHSAs are available for arrangements entered after March 2023.",
        code: "fhsaOpenedOn",
        params: { minimum: "2023-04" },
      });
    }
    if (birthDate) {
      const openedYear = Number(account.openedOn.slice(0, 4));
      const openedMonth = Number(account.openedOn.slice(5, 7));
      const eligibleYear = birthDate.year + 18;
      if (
        openedYear < eligibleYear ||
        (openedYear === eligibleYear && openedMonth < birthDate.month)
      ) {
        warnings.push({
          path: `accounts.${index}.openedOn`,
          message: "An FHSA can only be opened at age 18 or older.",
          code: "fhsaOpenedOn",
          params: { age: 18 },
        });
      }
    }
  });

  scenario.transfers.forEach((transfer, index) => {
    const fromType = accountTypes.get(transfer.fromAccount);
    const toType = accountTypes.get(transfer.toAccount);
    if (fromType === undefined) {
      warnings.push({
        path: `transfers.${index}.fromAccount`,
        message: `Unknown account id "${transfer.fromAccount}".`,
        code: "unknownTransferAccount",
        params: { id: transfer.fromAccount },
      });
    }
    if (toType === undefined) {
      warnings.push({
        path: `transfers.${index}.toAccount`,
        message: `Unknown account id "${transfer.toAccount}".`,
        code: "unknownTransferAccount",
        params: { id: transfer.toAccount },
      });
    }
    if (fromType !== undefined && toType !== undefined) {
      const allowed =
        (fromType === "FHSA" &&
          (toType === "FHSA" || toType === "RRSP" || toType === "RRIF")) ||
        (fromType === "RRSP" && toType === "FHSA");
      if (!allowed) {
        warnings.push({
          path: `transfers.${index}.toAccount`,
          message: `A direct transfer from ${fromType} to ${toType} is not modelled.`,
          code: "transferDirection",
          params: { from: fromType, to: toType },
        });
      }
      if (fromType === "RRSP" && toType === "FHSA") {
        const fromOwnerId = accountOwnerById.get(transfer.fromAccount);
        const fromOwner = fromOwnerId
          ? personById.get(fromOwnerId)
          : undefined;
        const fromBirthDate = fromOwner
          ? parseLocalDate(fromOwner.birthDate)
          : null;
        if (
          fromOwner &&
          fromBirthDate &&
          Number(transfer.date.slice(0, 4)) >
            fromBirthDate.year + fromOwner.rrspConversionAge
        ) {
          warnings.push({
            path: `transfers.${index}.date`,
            message:
              "An RRSP to FHSA transfer must happen before the RRSP conversion age.",
            code: "rrspConversionAge",
            params: { age: fromOwner.rrspConversionAge },
          });
        }
      }
    }
  });

  scenario.homePurchases.forEach((purchase, index) => {
    const accountType = accountTypes.get(purchase.account);
    if (accountType === undefined) {
      warnings.push({
        path: `homePurchases.${index}.account`,
        message: `Unknown account id "${purchase.account}".`,
        code: "unknownHomeAccount",
        params: { id: purchase.account },
      });
    } else if (
      (purchase.program === "HBP" && accountType !== "RRSP") ||
      (purchase.program === "FHSA" && accountType !== "FHSA")
    ) {
      warnings.push({
        path: `homePurchases.${index}.account`,
        message: `A ${purchase.program} withdrawal must come from a ${
          purchase.program === "HBP" ? "RRSP" : "FHSA"
        } account.`,
        code: "homeAccountType",
        params: {
          program: purchase.program,
          type: purchase.program === "HBP" ? "RRSP" : "FHSA",
        },
      });
    }

    if (purchase.program === "HBP") {
      const ownerId = accountOwnerById.get(purchase.account);
      const owner = ownerId ? personById.get(ownerId) : undefined;
      const ownerBirthDate = owner
        ? parseLocalDate(owner.birthDate)
        : null;
      if (purchase.repaymentAccount !== undefined) {
        const repaymentType = accountTypes.get(purchase.repaymentAccount);
        if (repaymentType === undefined) {
          warnings.push({
            path: `homePurchases.${index}.repaymentAccount`,
            message: `Unknown account id "${purchase.repaymentAccount}".`,
            code: "unknownHomeAccount",
            params: { id: purchase.repaymentAccount },
          });
        } else if (repaymentType !== "RRSP") {
          warnings.push({
            path: `homePurchases.${index}.repaymentAccount`,
            message: "HBP repayments must be made to an RRSP.",
            code: "homeRepaymentAccount",
            params: { type: "RRSP" },
          });
        }
      }
      if (
        ownerBirthDate &&
        Number(purchase.date.slice(0, 4)) > ownerBirthDate.year + 71
      ) {
        warnings.push({
          path: `homePurchases.${index}.date`,
          message: "An HBP withdrawal must happen by the end of the year you turn 71.",
          code: "hbpAge",
          params: { age: 71 },
        });
      }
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

  if (
    scenario.debts.rollover.enabled &&
    scenario.debts.rollover.account !== "Proportional"
  ) {
    const target = scenario.accounts.find(
      (account) => account.id === scenario.debts.rollover.account,
    );
    if (target?.type === "DC" && target.conversion === "LIF") {
      warnings.push({
        path: "debts.rollover.account",
        message: `"${target.name}" is locked and cannot receive debt rollover.`,
        code: "rolloverLockedAccount",
        params: { id: target.id, name: target.name },
      });
    }
  }

  persons.forEach((person, personIndex) => {
    if (person.planStartAge >= person.planEndAge) {
      warnings.push({
        path: `household.persons.${personIndex}.planEndAge`,
        message: "Plan end age must be later than the plan start age.",
        code: "planEnd",
      });
    }

    if (person.cppDisability && person.cpp.startAge < 65) {
      warnings.push({
        path: `household.persons.${personIndex}.cpp.startAge`,
        message:
          "CPP/QPP retirement starts at 65 when CPP/QPP disability is present.",
        code: "cppDisabilityOverlap",
      });
    }

    const personAccounts = scenario.accounts.filter(
      (account) => account.owner === person.id,
    );
    const hasLiraSource = personAccounts.some(
      (account) => account.type === "LIRA" || account.type === "LIF",
    );
    const lockedDcSources = personAccounts.filter(
      (account) => account.type === "DC" && account.conversion === "LIF",
    );

    if (
      person.liraUnlockPercent > 0 &&
      !hasLiraSource &&
      lockedDcSources.length === 0
    ) {
      warnings.push({
        path: `household.persons.${personIndex}.liraUnlockPercent`,
        message:
          "A LIRA unlock percentage has no LIRA, LIF, or locked DC account to apply to.",
        code: "liraUnlockNoAccount",
      });
    }

    const personBirthDate = parseLocalDate(person.birthDate);
    const unlockCaps: Array<{ age: number; cap: number }> = [];
    if (hasLiraSource) {
      unlockCaps.push({
        age: person.liraConversionAge,
        cap: liraUnlockCapFor(
          person.lifJurisdiction,
          person.liraConversionAge,
        ),
      });
    }
    if (lockedDcSources.length > 0) {
      const dcConversionAge = personBirthDate
        ? turnedAgeForYear(personBirthDate, person.planStartAge)
        : person.planStartAge;
      unlockCaps.push({
        age: dcConversionAge,
        cap: liraUnlockCapFor(person.lifJurisdiction, dcConversionAge),
      });
    }
    const bindingCap = unlockCaps.reduce<{ age: number; cap: number } | null>(
      (lowest, entry) =>
        lowest === null || entry.cap < lowest.cap ? entry : lowest,
      null,
    );
    if (
      bindingCap !== null &&
      person.liraUnlockPercent > bindingCap.cap
    ) {
      warnings.push({
        path: `household.persons.${personIndex}.liraUnlockPercent`,
        message: `${person.lifJurisdiction} permits at most ${Math.round(bindingCap.cap * 100)}% unlocking at conversion age ${bindingCap.age}.`,
        code: "liraUnlockCap",
        params: {
          jurisdiction: person.lifJurisdiction,
          percent: Math.round(bindingCap.cap * 100),
          age: bindingCap.age,
        },
      });
    }
  });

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
  if (
    issue.message ===
    "Contributions in the starting balance cannot exceed the starting balance."
  ) {
    return { ...problem, code: "rdspBasisExceedsBalance" };
  }
  if (issue.message === "End age must be later than start age.") {
    return { ...problem, code: "supportEndAge" };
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

  const dcErrors: ValidationProblem[] = [];
  parsed.data.accounts.forEach((account, index) => {
    if (account.type !== "DC") return;
    const earnings = annualSalaryFromPeriod(
      account.pensionableEarnings ?? 0,
      account.salaryFrequency,
    );
    if (earnings > 0) return;
    const needsEarnings =
      (account.contributionBasis === "Percent" &&
        ((account.employeeContributionPercent ?? 0) > 0 ||
          (account.employerContributionPercent ?? 0) > 0)) ||
      (account.employerCapBasis === "Percent" &&
        (account.employerAnnualCapPercent ?? 0) > 0);
    if (needsEarnings) {
      dcErrors.push({
        path: `accounts.${index}.pensionableEarnings`,
        message: "Percentage contributions need annual salary.",
        code: "dcPercentWithoutEarnings",
      });
    }
  });
  if (dcErrors.length > 0) {
    return {
      ok: false,
      data: null,
      errors: dcErrors,
      warnings: [],
    };
  }

  const loanErrors: ValidationProblem[] = [];
  parsed.data.debts.loans.forEach((loan, index) => {
    if (loan.paymentMode === "Payment") {
      if (loan.balance <= 0.005) return;
      const monthly = monthlyPaymentEquivalent(
        loan.paymentAmount,
        loan.paymentFrequency,
      );
      const monthlyInterest = (loan.balance * loan.rate) / 12;
      if (monthly <= monthlyInterest + 1e-9) {
        loanErrors.push({
          path: `debts.loans.${index}.paymentAmount`,
          message:
            "The payment does not cover the interest, so the loan never pays off.",
          code: "loanPaymentTooLow",
        });
      }
      return;
    }
    const months =
      loan.termUnit === "Years"
        ? loan.amortizationTerm * 12
        : loan.amortizationTerm;
    if (months > 360) {
      loanErrors.push({
        path: `debts.loans.${index}.amortizationTerm`,
        message: "A loan term cannot exceed 360 months.",
        code: "loanTermTooLong",
      });
    }
  });
  if (loanErrors.length > 0) {
    return {
      ok: false,
      data: null,
      errors: loanErrors,
      warnings: [],
    };
  }

  const personIds = new Set(
    parsed.data.household.persons.map((person) => person.id),
  );
  const split = parsed.data.household.pensionSplit;
  if (split) {
    const from = personIds.has(split.fromPersonId);
    const to = personIds.has(split.toPersonId);
    if (!from || !to || split.fromPersonId === split.toPersonId) {
      return {
        ok: false,
        data: null,
        errors: [
          {
            path: "household.pensionSplit",
            message: "Pension splitting must reference two different people.",
            code: "unknownSplitPerson",
          },
        ],
        warnings: [],
      };
    }
  }

  if (
    parsed.data.household.persons.length > 1 &&
    parsed.data.household.survivor === null
  ) {
    return {
      ok: false,
      data: null,
      errors: [
        {
          path: "household.survivor",
          message: "A two-person plan needs survivor settings.",
          code: "survivorRequired",
        },
      ],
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
