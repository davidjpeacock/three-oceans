import { z } from "zod";

import {
  ACCOUNT_TYPES,
  CONTRIBUTION_BASES,
  LIF_JURISDICTIONS,
  PROVINCE_CODES,
  TAGLINE_MAX_LENGTH,
  accountAllowsContributions,
  scenarioSchema,
  validateScenario,
  zodProblem,
  type Account,
  type AccountType,
  type ContributionBasis,
  type LifJurisdiction,
  type ProvinceCode,
  type Scenario,
  type ValidationProblem,
} from "../../schema/scenario";
import { validateDatedFlows } from "../../model/dated-flows";
import {
  dcContributionFlows,
  type DcAccount,
  type DcContributionFlows,
} from "../../model/contributions";
import { householdProvince } from "../../model/household";
import { entersDrawdown } from "../../model/inclusion";
import { CPP_QPP_MAX_2026, OAS_MAX_2026 } from "../../model/tax-config";
import {
  amortizationMonths,
  amortizedPaymentAmount,
} from "../../model/loan";
import {
  INCOME_UNITS,
  PAYMENT_FREQUENCIES,
  SALARY_FREQUENCIES,
  annualIncomeAmount,
  annualSalaryFromPeriod,
  incomeAmountInUnit,
  monthlyPaymentEquivalent,
  salaryPerPeriod,
  type IncomeUnit,
  type PaymentFrequency,
  type SalaryFrequency,
} from "../../model/payments";
import { en, type Messages } from "../i18n/messages";

export type AccountDraft = {
  id: string;
  owner: string;
  contributor: string;
  type: AccountType | "";
  name: string;
  vehicle: string;
  startBalance: string;
  contributionAmount: string;
  contributionFrequency: PaymentFrequency;
  employerContributionAmount: string;
  pensionableEarnings: string;
  salaryFrequency: SalaryFrequency;
  contributionBasis: ContributionBasis;
  employeeContributionPercent: string;
  employerContributionPercent: string;
  employerCapBasis: ContributionBasis;
  employerAnnualCap: string;
  employerAnnualCapPercent: string;
  annualReturn: string;
  retirementAllocationShare: string;
  retirementAllocationReturn: string;
  retirementAllocationVehicle: string;
  retirement: boolean;
  openedOn: string;
  conversion: "LIF" | "RRSP" | "";
  startingContributionBasis: string;
  annualGrantAmount: string;
  annualBondAmount: string;
};

export type LoanDraft = {
  id: string;
  name: string;
  balance: string;
  paymentMode: "Payment" | "Term";
  paymentAmount: string;
  paymentFrequency: PaymentFrequency;
  amortizationTerm: string;
  termUnit: "Years" | "Months";
  rate: string;
  recycleFreedPayment: boolean;
};

export type LumpSumDraft = {
  id: string;
  date: string;
  amount: string;
  target: string | null;
};

export type PensionDraft = {
  id: string;
  owner: string;
  name: string;
  startAge: string;
  benefitAmount: string;
  bridgeTo65: string;
  pensionUnit: IncomeUnit;
  indexingShare: string;
  survivorPercent: string;
};

export type EventDraft = {
  id: string;
  date: string;
  amount: string;
  account: string;
};

export type OneOffExpenseDraft = {
  id: string;
  date: string;
  amount: string;
  label: string;
};

export type TransferDraft = {
  id: string;
  date: string;
  fromAccount: string;
  toAccount: string;
  amount: string;
};

export type HomePurchaseDraft = {
  id: string;
  date: string;
  program: "HBP" | "FHSA";
  account: string;
  amount: string;
  repaymentMode: "minimum" | "custom" | "none";
  annualAmount: string;
  repaymentAccount: string;
};

export type PersonDraft = {
  id: string;
  birthDate: string;
  lifJurisdiction: LifJurisdiction | "";
  planStartAge: string;
  planEndAge: string;
  rrspConversionAge: string;
  liraConversionAge: string;
  liraUnlockPercent: string;
  cppBaseAt65: string;
  cppStartAge: string;
  cppUnit: IncomeUnit;
  oasBaseAt65: string;
  oasStartAge: string;
  oasUnit: IncomeUnit;
  cppDisabilityAmount: string;
  cppDisabilityStartAge: string;
  cppDisabilityUnit: IncomeUnit;
};

export type ProvincialDisabilitySupportDraft = {
  id: string;
  owner: string;
  name: string;
  benefitAmount: string;
  benefitUnit: IncomeUnit;
  startAge: string;
  endAge: string;
  indexingShare: string;
};

export type PensionSplitDraft = {
  enabled: boolean;
  fromPersonId: string;
  toPersonId: string;
  percent: string;
};

export type SurvivorDraft = {
  spendingPercent: string;
  cppSurvivorPercent: string;
};

export type PlanDraft = {
  draftVersion: 3;
  schemaVersion: 8;
  updatedAt: string;
  name: string;
  tagline: string;
  household: {
    province: ProvinceCode | "";
    pensionSplit: PensionSplitDraft;
    survivor: SurvivorDraft | null;
    persons: PersonDraft[];
  };
  assumptions: {
    inflationRate: string;
    horizonLength: string;
    horizonUnit: "Years" | "Months";
    desiredAfterTaxIncome: string;
    desiredIncomeUnit: IncomeUnit;
  };
  accounts: AccountDraft[];
  debts: {
    loans: LoanDraft[];
    strategy: "Avalanche" | "Snowball";
    topUpAmount: string;
    topUpFrequency: PaymentFrequency;
    rollover: {
      enabled: boolean;
      account: string;
      vehicle: string;
    };
    lumpSums: LumpSumDraft[];
  };
  pensions: PensionDraft[];
  provincialDisabilitySupports: ProvincialDisabilitySupportDraft[];
  events: EventDraft[];
  oneOffExpenses: OneOffExpenseDraft[];
  transfers: TransferDraft[];
  homePurchases: HomePurchaseDraft[];
};

export type FormEvaluation = {
  readonly scenario: Scenario | null;
  readonly errors: ValidationProblem[];
  readonly warnings: ValidationProblem[];
};

export type DraftParseResult =
  | { readonly ok: true; readonly draft: PlanDraft }
  | { readonly ok: false; readonly message: string };

const text = z.string();
const accountType = z.union([z.enum(ACCOUNT_TYPES), z.literal("")]);
const province = z.union([z.enum(PROVINCE_CODES), z.literal("")]);
const lifJurisdiction = z.union([z.enum(LIF_JURISDICTIONS), z.literal("")]);

const accountDraftShape = {
  id: text,
  type: accountType,
  name: text,
  vehicle: text,
  startBalance: text,
  contributionAmount: text,
  contributionFrequency: z.enum(PAYMENT_FREQUENCIES).default("Monthly"),
  employerContributionAmount: text.default(""),
  pensionableEarnings: text.default(""),
  salaryFrequency: z.enum(SALARY_FREQUENCIES).default("Annual"),
  contributionBasis: z.enum(CONTRIBUTION_BASES).default("Dollars"),
  employeeContributionPercent: text.default(""),
  employerContributionPercent: text.default(""),
  employerCapBasis: z.enum(CONTRIBUTION_BASES).default("Dollars"),
  employerAnnualCap: text.default(""),
  employerAnnualCapPercent: text.default(""),
  annualReturn: text,
  retirementAllocationShare: text.default(""),
  retirementAllocationReturn: text.default(""),
  retirementAllocationVehicle: text.default(""),
  retirement: z.boolean(),
  openedOn: text.default(""),
  conversion: z
    .union([z.literal("LIF"), z.literal("RRSP"), z.literal("")])
    .default(""),
  contributor: text.default(""),
  startingContributionBasis: text.default(""),
  annualGrantAmount: text.default(""),
  annualBondAmount: text.default(""),
};

const accountDraftV1Schema = z.object(accountDraftShape).strict();
const accountDraftSchema = z
  .object({ ...accountDraftShape, owner: text })
  .strict();

const loanDraftSchema = z
  .object({
    id: text,
    name: text,
    balance: text,
    paymentMode: z.enum(["Payment", "Term"]).default("Payment"),
    paymentAmount: text,
    paymentFrequency: z.enum(PAYMENT_FREQUENCIES).default("Monthly"),
    amortizationTerm: text.default("25"),
    termUnit: z.enum(["Years", "Months"]).default("Years"),
    rate: text,
    recycleFreedPayment: z.boolean().default(true),
  })
  .strict();

const lumpSumDraftSchema = z
  .object({
    id: text,
    date: text,
    amount: text,
    target: text.nullable(),
  })
  .strict();

const pensionDraftShape = {
  id: text,
  name: text,
  startAge: text,
  benefitAmount: text,
  bridgeTo65: text,
  pensionUnit: z.enum(INCOME_UNITS).default("Monthly"),
  indexingShare: text,
  survivorPercent: text.default("100"),
};

const pensionDraftV1Schema = z.object(pensionDraftShape).strict();
const pensionDraftSchema = z
  .object({ ...pensionDraftShape, owner: text })
  .strict();

const provincialDisabilitySupportDraftSchema = z
  .object({
    id: text,
    owner: text,
    name: text,
    benefitAmount: text,
    benefitUnit: z.enum(INCOME_UNITS).default("Annual"),
    startAge: text,
    endAge: text,
    indexingShare: text.default("0"),
  })
  .strict();

const eventDraftSchema = z
  .object({
    id: text,
    date: text,
    amount: text,
    account: text,
  })
  .strict();

const oneOffExpenseDraftSchema = z
  .object({
    id: text,
    date: text,
    amount: text,
    label: text.default(""),
  })
  .strict();

const transferDraftSchema = z
  .object({
    id: text,
    date: text,
    fromAccount: text,
    toAccount: text,
    amount: text,
  })
  .strict();

const homePurchaseDraftSchema = z
  .object({
    id: text,
    date: text,
    program: z.enum(["HBP", "FHSA"]),
    account: text,
    amount: text,
    repaymentMode: z.enum(["minimum", "custom", "none"]),
    annualAmount: text,
    repaymentAccount: text,
  })
  .strict();

const draftSchemaVersion = z
  .union([
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
    z.literal(6),
    z.literal(7),
    z.literal(8),
  ])
  .transform(() => 8 as const);

const assumptionsDraftSchema = z
  .object({
    inflationRate: text,
    horizonLength: text,
    horizonUnit: z.enum(["Years", "Months"]),
    desiredAfterTaxIncome: text,
    desiredIncomeUnit: z.enum(INCOME_UNITS).default("Monthly"),
  })
  .strict();

const debtsDraftSchema = z
  .object({
    loans: z.array(loanDraftSchema),
    strategy: z.enum(["Avalanche", "Snowball"]),
    topUpAmount: text,
    topUpFrequency: z.enum(PAYMENT_FREQUENCIES).default("Monthly"),
    rollover: z
      .object({
        enabled: z.boolean(),
        account: text,
        vehicle: text,
      })
      .strict(),
    lumpSums: z.array(lumpSumDraftSchema),
  })
  .strict();

const personDraftSchema = z
  .object({
    id: text,
    birthDate: text,
    lifJurisdiction,
    planStartAge: text,
    planEndAge: text,
    rrspConversionAge: text,
    liraConversionAge: text,
    liraUnlockPercent: text,
    cppBaseAt65: text,
    cppStartAge: text,
    cppUnit: z.enum(INCOME_UNITS).default("Annual"),
    oasBaseAt65: text,
    oasStartAge: text,
    oasUnit: z.enum(INCOME_UNITS).default("Annual"),
    cppDisabilityAmount: text.default(""),
    cppDisabilityStartAge: text.default("60"),
    cppDisabilityUnit: z.enum(INCOME_UNITS).default("Monthly"),
  })
  .strict();

const pensionSplitDraftSchema = z
  .object({
    enabled: z.boolean(),
    fromPersonId: text,
    toPersonId: text,
    percent: text,
  })
  .strict();

const survivorDraftSchema = z
  .object({
    spendingPercent: text,
    cppSurvivorPercent: text,
  })
  .strict();

/**
 * Version 1 stored one identity and the CPP/OAS amounts in the assumptions.
 * Version 2 stores the people and their benefits together. Drafts are
 * browser-local, so the old shape is migrated on load rather than rejected.
 */
const planDraftV1Schema = z
  .object({
    draftVersion: z.literal(1),
    schemaVersion: draftSchemaVersion,
    updatedAt: text,
    name: text.default(""),
    tagline: text.default(""),
    identity: z
      .object({
        birthDate: text,
        province,
        lifJurisdiction,
        planStartAge: text,
        planEndAge: text,
        rrspConversionAge: text,
        liraConversionAge: text,
        liraUnlockPercent: text,
      })
      .strict(),
    assumptions: z
      .object({
        inflationRate: text,
        horizonLength: text,
        horizonUnit: z.enum(["Years", "Months"]),
        desiredAfterTaxIncome: text,
        cppBaseAt65: text,
        cppStartAge: text,
        oasBaseAt65: text,
        oasStartAge: text,
      })
      .strict(),
    accounts: z.array(accountDraftV1Schema),
    debts: debtsDraftSchema,
    pensions: z.array(pensionDraftV1Schema),
    events: z.array(eventDraftSchema),
    oneOffExpenses: z.array(oneOffExpenseDraftSchema).default([]),
    transfers: z.array(transferDraftSchema).default([]),
    homePurchases: z.array(homePurchaseDraftSchema).default([]),
  })
  .strict();

const planDraftSchema = z
  .object({
    draftVersion: z.literal(3),
    schemaVersion: draftSchemaVersion,
    updatedAt: text,
    name: text.default(""),
    tagline: text.default(""),
    household: z
      .object({
        province,
        pensionSplit: pensionSplitDraftSchema,
        survivor: survivorDraftSchema.nullable().default(null),
        persons: z.array(personDraftSchema).min(1).max(2),
      })
      .strict(),
    assumptions: assumptionsDraftSchema,
    accounts: z.array(accountDraftSchema),
    debts: debtsDraftSchema,
    pensions: z.array(pensionDraftSchema),
    provincialDisabilitySupports: z
      .array(provincialDisabilitySupportDraftSchema)
      .default([]),
    events: z.array(eventDraftSchema),
    oneOffExpenses: z.array(oneOffExpenseDraftSchema).default([]),
    transfers: z.array(transferDraftSchema).default([]),
    homePurchases: z.array(homePurchaseDraftSchema).default([]),
  })
  .strict();

type PlanDraftV1 = z.infer<typeof planDraftV1Schema>;

function percentText(value: number): string {
  return String(Number((value * 100).toFixed(10)));
}

function moneyText(value: number): string {
  return Number.isFinite(value)
    ? String(Number(value.toFixed(2)))
    : String(value);
}

/** Draft money text for a computed basis conversion. */
export function moneyInputText(value: number): string {
  return moneyText(value);
}

/** Draft percent text for a computed basis conversion. */
export function percentInputText(
  value: number,
  fractionDigits = 4,
): string {
  return String(Number((value * 100).toFixed(fractionDigits)));
}

function trimOrEmpty(value: string | undefined): string {
  return value?.trim() ?? "";
}

function optionalMoneyText(value: number | undefined): string {
  return value === undefined ? "" : moneyText(value);
}

function optionalPercentText(value: number | undefined): string {
  return value === undefined ? "" : percentText(value);
}

function accountDraft(account: Account): AccountDraft {
  const dc = account.type === "DC" ? account : null;
  const rdsp = account.type === "RDSP" ? account : null;
  const allocation =
    "retirementAllocation" in account
      ? account.retirementAllocation
      : undefined;
  return {
    id: account.id,
    owner: account.owner,
    contributor:
      account.type === "RRSP" ? (account.contributor ?? "") : "",
    type: account.type,
    name: account.name,
    vehicle: trimOrEmpty(account.vehicle),
    startBalance: moneyText(account.startBalance),
    contributionAmount:
      "contributionAmount" in account
        ? moneyText(account.contributionAmount)
        : "0",
    contributionFrequency:
      "contributionFrequency" in account
        ? account.contributionFrequency
        : "Monthly",
    employerContributionAmount: dc
      ? moneyText(dc.employerContributionAmount)
      : "",
    pensionableEarnings: dc
      ? optionalMoneyText(dc.pensionableEarnings)
      : "",
    salaryFrequency: dc ? dc.salaryFrequency : "Annual",
    contributionBasis: dc
      ? (dc.contributionBasis ?? "Dollars")
      : "Dollars",
    employeeContributionPercent: dc
      ? optionalPercentText(dc.employeeContributionPercent)
      : "",
    employerContributionPercent: dc
      ? optionalPercentText(dc.employerContributionPercent)
      : "",
    employerCapBasis: dc
      ? (dc.employerCapBasis ?? "Dollars")
      : "Dollars",
    employerAnnualCap: dc
      ? optionalMoneyText(dc.employerAnnualCap)
      : "",
    employerAnnualCapPercent: dc
      ? optionalPercentText(dc.employerAnnualCapPercent)
      : "",
    annualReturn: percentText(account.annualReturn),
    retirementAllocationShare: allocation
      ? percentText(allocation.share)
      : "",
    retirementAllocationReturn: allocation
      ? percentText(allocation.annualReturn)
      : "",
    retirementAllocationVehicle: allocation
      ? trimOrEmpty(allocation.vehicle)
      : "",
    retirement: account.type === "TFSA" ? account.retirement : false,
    openedOn: account.type === "FHSA" ? (account.openedOn ?? "") : "",
    conversion: dc ? dc.conversion : "",
    startingContributionBasis: rdsp
      ? moneyText(rdsp.startingContributionBasis)
      : "",
    annualGrantAmount: rdsp ? moneyText(rdsp.annualGrantAmount) : "",
    annualBondAmount: rdsp ? moneyText(rdsp.annualBondAmount) : "",
  };
}

/**
 * Create a blank draft. Birthdate and province are deliberately empty: a
 * fabricated birthdate produces confidently wrong results, so the form must
 * ask for them. Display defaults for ages and assumptions are visible and
 * editable rather than hidden model defaults.
 */
export function createBlankDraft(nowIso: string): PlanDraft {
  return {
    draftVersion: 3,
    schemaVersion: 8,
    updatedAt: nowIso,
    name: "",
    tagline: "",
    household: {
      province: "",
      pensionSplit: {
        enabled: false,
        fromPersonId: "person_1",
        toPersonId: "person_2",
        percent: "50",
      },
      survivor: null,
      persons: [newPersonDraft("person_1")],
    },
    assumptions: {
      inflationRate: "2.1",
      horizonLength: "25",
      horizonUnit: "Years",
      desiredAfterTaxIncome: "0",
      desiredIncomeUnit: "Monthly",
    },
    accounts: [],
    debts: {
      loans: [],
      strategy: "Avalanche",
      topUpAmount: "0",
      topUpFrequency: "Monthly",
      rollover: {
        enabled: false,
        account: "Proportional",
        vehicle: "Any",
      },
      lumpSums: [],
    },
    pensions: [],
    provincialDisabilitySupports: [],
    events: [],
    oneOffExpenses: [],
    transfers: [],
    homePurchases: [],
  };
}

/**
 * A sample description is gallery copy, not a plan tagline. Clamp it to the
 * tagline limit at a word boundary so adopting a sample never starts invalid.
 */
export function clampTagline(description: string): string {
  const trimmed = description.trim();
  if (trimmed.length <= TAGLINE_MAX_LENGTH) return trimmed;
  const cut = trimmed.slice(0, TAGLINE_MAX_LENGTH - 1);
  const boundary = cut.lastIndexOf(" ");
  const base = (boundary > 0 ? cut.slice(0, boundary) : cut).trimEnd();
  return `${base}…`;
}

export function draftFromScenario(scenario: Scenario): PlanDraft {
  const secondPerson = scenario.household.persons[1];
  const split = scenario.household.pensionSplit;
  return {
    draftVersion: 3,
    schemaVersion: 8,
    updatedAt: scenario.updatedAt,
    name: scenario.name ?? "",
    tagline: scenario.tagline ?? "",
    household: {
      province: householdProvince(scenario),
      pensionSplit: split
        ? {
            enabled: true,
            fromPersonId: split.fromPersonId,
            toPersonId: split.toPersonId,
            percent: percentText(split.percent),
          }
        : {
            enabled: false,
            fromPersonId: "person_1",
            toPersonId: secondPerson?.id ?? "person_2",
            percent: "50",
          },
      survivor: scenario.household.survivor
        ? {
            spendingPercent: percentText(
              scenario.household.survivor.spendingPercent,
            ),
            cppSurvivorPercent: percentText(
              scenario.household.survivor.cppSurvivorPercent,
            ),
          }
        : null,
      persons: scenario.household.persons.map((person) => ({
        id: person.id,
        birthDate: person.birthDate,
        lifJurisdiction: person.lifJurisdiction,
        planStartAge: String(person.planStartAge),
        planEndAge: String(person.planEndAge),
        rrspConversionAge: String(person.rrspConversionAge),
        liraConversionAge: String(person.liraConversionAge),
        liraUnlockPercent: percentText(person.liraUnlockPercent),
        cppBaseAt65: moneyText(person.cpp.baseAt65),
        cppStartAge: String(person.cpp.startAge),
        cppUnit: person.cpp.unit,
        oasBaseAt65: moneyText(person.oas.baseAt65),
        oasStartAge: String(person.oas.startAge),
        oasUnit: person.oas.unit,
        cppDisabilityAmount: person.cppDisability
          ? moneyText(person.cppDisability.benefitAmount)
          : "",
        cppDisabilityStartAge: person.cppDisability
          ? String(person.cppDisability.startAge)
          : "60",
        cppDisabilityUnit: person.cppDisability
          ? person.cppDisability.benefitUnit
          : "Monthly",
      })),
    },
    assumptions: {
      inflationRate: percentText(scenario.assumptions.inflationRate),
      horizonLength: String(scenario.assumptions.horizon.length),
      horizonUnit: scenario.assumptions.horizon.unit,
      desiredAfterTaxIncome: moneyText(
        scenario.assumptions.desiredAfterTaxIncome,
      ),
      desiredIncomeUnit: scenario.assumptions.desiredIncomeUnit,
    },
    accounts: scenario.accounts.map(accountDraft),
    debts: {
      loans: scenario.debts.loans.map((loan) => ({
        id: loan.id,
        name: loan.name,
        balance: moneyText(loan.balance),
        ...(loan.paymentMode === "Term"
          ? {
              paymentMode: "Term" as const,
              paymentAmount: "",
              amortizationTerm: String(loan.amortizationTerm),
              termUnit: loan.termUnit,
            }
          : {
              paymentMode: "Payment" as const,
              paymentAmount: moneyText(loan.paymentAmount),
              amortizationTerm: "25",
              termUnit: "Years" as const,
            }),
        paymentFrequency: loan.paymentFrequency,
        rate: percentText(loan.rate),
        recycleFreedPayment: loan.recycleFreedPayment,
      })),
      strategy: scenario.debts.strategy,
      topUpAmount: moneyText(scenario.debts.topUpAmount),
      topUpFrequency: scenario.debts.topUpFrequency,
      rollover: {
        enabled: scenario.debts.rollover.enabled,
        account: scenario.debts.rollover.account,
        vehicle: scenario.debts.rollover.vehicle,
      },
      lumpSums: scenario.debts.lumpSums.map((lumpSum) => ({
        id: lumpSum.id,
        date: lumpSum.date,
        amount: moneyText(lumpSum.amount),
        target: lumpSum.target,
      })),
    },
    pensions: scenario.pensions.map((pension) => ({
      id: pension.id,
      owner: pension.owner,
      name: pension.name,
      startAge: String(pension.startAge),
      benefitAmount: moneyText(pension.benefitAmount),
      bridgeTo65: moneyText(pension.bridgeTo65),
      pensionUnit: pension.benefitUnit,
      indexingShare: percentText(pension.indexingShare),
      survivorPercent: percentText(pension.survivorPercent),
    })),
    provincialDisabilitySupports: scenario.provincialDisabilitySupports.map(
      (support) => ({
        id: support.id,
        owner: support.owner,
        name: support.name,
        benefitAmount: moneyText(support.benefitAmount),
        benefitUnit: support.benefitUnit,
        startAge: String(support.startAge),
        endAge: String(support.endAge),
        indexingShare: percentText(support.indexingShare),
      }),
    ),
    events: scenario.events.map((event) => ({
      id: event.id,
      date: event.date,
      amount: moneyText(event.amount),
      account: event.account,
    })),
    oneOffExpenses: scenario.oneOffExpenses.map((expense) => ({
      id: expense.id,
      date: expense.date,
      amount: moneyText(expense.amount),
      label: expense.label ?? "",
    })),
    transfers: scenario.transfers.map((transfer) => ({
      id: transfer.id,
      date: transfer.date,
      fromAccount: transfer.fromAccount,
      toAccount: transfer.toAccount,
      amount: moneyText(transfer.amount),
    })),
    homePurchases: scenario.homePurchases.map((purchase) =>
      purchase.program === "HBP"
        ? {
            id: purchase.id,
            date: purchase.date,
            program: "HBP" as const,
            account: purchase.account,
            amount: moneyText(purchase.amount),
            repaymentMode: purchase.repayment.mode,
            annualAmount:
              purchase.repayment.mode === "custom"
                ? moneyText(purchase.repayment.annualAmount)
                : "",
            repaymentAccount: purchase.repaymentAccount ?? "",
          }
        : {
            id: purchase.id,
            date: purchase.date,
            program: "FHSA" as const,
            account: purchase.account,
            amount: moneyText(purchase.amount),
            repaymentMode: "minimum" as const,
            annualAmount: "",
            repaymentAccount: "",
          },
    ),
  };
}

function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/[$,\s]/g, "");
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

function parsePercent(raw: string): number | null {
  const cleaned = raw.replace(/[%,\s]/g, "");
  if (!cleaned) return null;
  const value = Number(cleaned);
  return Number.isFinite(value)
    ? Number((value / 100).toFixed(10))
    : null;
}

/**
 * Blank means zero for genuinely optional recurring values (contributions,
 * top-ups, benefits, unlock share). Required values keep the raw string so the
 * canonical schema reports the field instead of silently inventing a number.
 */
function amountField(raw: string, blank: "zero" | "required"): number | string {
  if (!raw.trim()) return blank === "zero" ? 0 : raw;
  return parseAmount(raw) ?? raw;
}

function percentField(
  raw: string,
  blank: "zero" | "required",
): number | string {
  if (!raw.trim()) return blank === "zero" ? 0 : raw;
  return parsePercent(raw) ?? raw;
}

function ageField(raw: string): number | string {
  if (!raw.trim()) return raw;
  return parseAmount(raw) ?? raw;
}

/**
 * Drawdown membership for the form. Reuses the engine rule so allocation
 * fields and the projection-length note follow the same accounts.
 */
export function draftAccountEntersDrawdown(
  account: Pick<AccountDraft, "type" | "retirement">,
): boolean {
  return (
    account.type !== "" &&
    entersDrawdown({
      type: account.type,
      retirement: account.retirement,
    } as Account)
  );
}

export type RetirementAllocationPreview = {
  readonly share: number;
  readonly annualReturn: number;
  readonly blended: number;
};

/**
 * Derived values for the allocation preview. Invalid in-progress input is
 * treated as absent; nothing is stored or validated here.
 */
export function retirementAllocationPreview(
  account: AccountDraft,
): RetirementAllocationPreview | null {
  if (account.type === "RDSP" || !draftAccountEntersDrawdown(account)) {
    return null;
  }
  const share = parsePercent(account.retirementAllocationShare);
  const moved = parsePercent(account.retirementAllocationReturn);
  const current = parsePercent(account.annualReturn);
  if (share === null || moved === null || current === null) return null;
  return {
    share,
    annualReturn: moved,
    blended: current + share * (moved - current),
  };
}

function accountCandidate(account: AccountDraft): Record<string, unknown> {
  const base: Record<string, unknown> = {
    id: account.id,
    owner: account.owner,
    name: account.name.trim(),
    startBalance: amountField(account.startBalance, "required"),
    annualReturn: percentField(account.annualReturn, "required"),
  };
  if (accountAllowsContributions(account.type)) {
    base["contributionAmount"] = amountField(
      account.contributionAmount,
      "zero",
    );
    base["contributionFrequency"] = account.contributionFrequency;
  }
  const vehicle = account.vehicle.trim();
  if (vehicle) base["vehicle"] = vehicle;
  if (
    account.type !== "RDSP" &&
    draftAccountEntersDrawdown(account) &&
    (account.retirementAllocationShare.trim() ||
      account.retirementAllocationReturn.trim())
  ) {
    const allocation: Record<string, unknown> = {
      share: percentField(account.retirementAllocationShare, "required"),
      annualReturn: percentField(
        account.retirementAllocationReturn,
        "required",
      ),
    };
    const allocationVehicle = account.retirementAllocationVehicle.trim();
    if (allocationVehicle) allocation["vehicle"] = allocationVehicle;
    base["retirementAllocation"] = allocation;
  }

  if (account.type === "DC") {
    const dc: Record<string, unknown> = {
      ...base,
      type: "DC",
      employerContributionAmount: amountField(
        account.employerContributionAmount,
        "zero",
      ),
      salaryFrequency: account.salaryFrequency,
      contributionBasis: account.contributionBasis,
      employerCapBasis: account.employerCapBasis,
      conversion: account.conversion,
    };
    if (account.pensionableEarnings.trim()) {
      dc["pensionableEarnings"] = amountField(
        account.pensionableEarnings,
        "zero",
      );
    }
    if (account.employeeContributionPercent.trim()) {
      dc["employeeContributionPercent"] = percentField(
        account.employeeContributionPercent,
        "zero",
      );
    }
    if (account.employerContributionPercent.trim()) {
      dc["employerContributionPercent"] = percentField(
        account.employerContributionPercent,
        "zero",
      );
    }
    if (account.employerAnnualCap.trim()) {
      dc["employerAnnualCap"] = amountField(
        account.employerAnnualCap,
        "zero",
      );
    }
    if (account.employerAnnualCapPercent.trim()) {
      dc["employerAnnualCapPercent"] = percentField(
        account.employerAnnualCapPercent,
        "zero",
      );
    }
    return dc;
  }

  if (account.type === "TFSA") {
    return { ...base, type: "TFSA", retirement: account.retirement };
  }

  if (account.type === "FHSA") {
    const openedOn = account.openedOn.trim();
    return {
      ...base,
      type: "FHSA",
      ...(openedOn ? { openedOn } : {}),
    };
  }

  if (account.type === "RRSP") {
    const contributor = account.contributor.trim();
    return {
      ...base,
      type: "RRSP",
      ...(contributor && contributor !== account.owner
        ? { contributor }
        : {}),
    };
  }

  if (account.type === "RDSP") {
    return {
      ...base,
      type: "RDSP",
      startingContributionBasis: amountField(
        account.startingContributionBasis,
        "zero",
      ),
      annualGrantAmount: amountField(account.annualGrantAmount, "zero"),
      annualBondAmount: amountField(account.annualBondAmount, "zero"),
    };
  }

  return { ...base, type: account.type };
}

/** Derived per-payment amount for a term-mode loan draft. */
export function loanDerivedPayment(
  loan: LoanDraft,
): number | null {
  if (loan.paymentMode !== "Term") return null;
  const balance = parseAmount(loan.balance);
  const rate = parsePercent(loan.rate);
  const term = parseAmount(loan.amortizationTerm);
  if (balance === null || rate === null || term === null) return null;
  const months = loan.termUnit === "Years" ? term * 12 : term;
  if (months <= 0) return null;
  return amortizedPaymentAmount(
    balance,
    rate,
    months,
    loan.paymentFrequency,
  );
}

/** The per-payment amount a loan draft previews in either input mode. */
export function loanPreviewPayment(loan: LoanDraft): number | null {
  return loan.paymentMode === "Term"
    ? loanDerivedPayment(loan)
    : parseAmount(loan.paymentAmount);
}

/**
 * The term that keeps the current payment when a loan switches to term mode.
 * Returns null when the payment is missing or does not cover the interest.
 */
export function loanTermFromCurrentPayment(
  loan: LoanDraft,
): { amortizationTerm: string; termUnit: "Years" | "Months" } | null {
  const balance = parseAmount(loan.balance);
  const rate = parsePercent(loan.rate);
  const payment = parseAmount(loan.paymentAmount);
  if (balance === null || rate === null || payment === null) return null;
  const months = amortizationMonths(
    balance,
    rate,
    payment,
    loan.paymentFrequency,
  );
  if (months === null || months > 360) return null;
  if (Math.abs(months / 12 - Math.round(months / 12)) < 0.01) {
    return {
      amortizationTerm: String(Number((months / 12).toFixed(4))),
      termUnit: "Years",
    };
  }
  return {
    amortizationTerm: String(Number(months.toFixed(4))),
    termUnit: "Months",
  };
}

/** Convert a loan term between years and months without changing its length. */
export function convertLoanTermText(
  raw: string,
  from: "Years" | "Months",
  to: "Years" | "Months",
): string {
  if (from === to) return raw;
  const term = parseAmount(raw);
  if (term === null) return raw;
  const months = from === "Years" ? term * 12 : term;
  const converted = to === "Years" ? months / 12 : months;
  return String(Number(converted.toFixed(6)));
}

/**
 * Derived monthly equivalent for a contribution amount. Invalid in-progress
 * input is treated as no preview.
 */
export function contributionMonthly(
  raw: string,
  frequency: PaymentFrequency,
): number | null {
  const amount = parseAmount(raw);
  return amount === null
    ? null
    : monthlyPaymentEquivalent(amount, frequency);
}

/** Annual value of an income field displayed in the chosen unit. */
export function incomeAnnualValue(
  raw: string,
  unit: IncomeUnit,
): number | null {
  const amount = parseAmount(raw);
  return amount === null ? null : annualIncomeAmount(amount, unit);
}

/** Convert an income field between units without changing its annual value. */
export function convertIncomeUnitText(
  raw: string,
  from: IncomeUnit,
  to: IncomeUnit,
): string {
  const annual = incomeAnnualValue(raw, from);
  return annual === null ? raw : moneyText(incomeAmountInUnit(annual, to));
}

/** Annual value of a salary displayed at the chosen pay frequency. */
export function salaryAnnualValue(
  raw: string,
  frequency: SalaryFrequency,
): number | null {
  const amount = parseAmount(raw);
  return amount === null ? null : annualSalaryFromPeriod(amount, frequency);
}

/** Convert salary between pay frequencies without changing the annual value. */
export function convertSalaryFrequencyText(
  raw: string,
  from: SalaryFrequency,
  to: SalaryFrequency,
): string {
  const annual = salaryAnnualValue(raw, from);
  return annual === null ? raw : moneyText(salaryPerPeriod(annual, to));
}

/**
 * Derived DC flows for the form preview. Invalid in-progress input is treated
 * as zero here; nothing is stored or validated. Only the fields the flow
 * helper reads are populated, so unrelated missing identity fields do not
 * suppress the preview.
 */
export function dcContributionPreview(
  account: AccountDraft,
): DcContributionFlows | null {
  if (account.type !== "DC") return null;
  const amount = (raw: string): number => parseAmount(raw) ?? 0;
  const percent = (raw: string): number | undefined => {
    if (!raw.trim()) return undefined;
    return parsePercent(raw) ?? undefined;
  };
  const previewAccount = {
    type: "DC",
    id: account.id,
    owner: account.owner,
    name: account.name.trim() || "preview",
    startBalance: 0,
    annualReturn: 0,
    conversion: account.conversion || "LIF",
    contributionAmount: amount(account.contributionAmount),
    contributionFrequency: account.contributionFrequency,
    employerContributionAmount: amount(
      account.employerContributionAmount,
    ),
    pensionableEarnings: account.pensionableEarnings.trim()
      ? amount(account.pensionableEarnings)
      : undefined,
    salaryFrequency: account.salaryFrequency,
    contributionBasis: account.contributionBasis,
    employeeContributionPercent: percent(
      account.employeeContributionPercent,
    ),
    employerContributionPercent: percent(
      account.employerContributionPercent,
    ),
    employerCapBasis: account.employerCapBasis,
    employerAnnualCap: account.employerAnnualCap.trim()
      ? amount(account.employerAnnualCap)
      : undefined,
    employerAnnualCapPercent: percent(account.employerAnnualCapPercent),
  } as DcAccount;
  return dcContributionFlows(previewAccount);
}

function personCandidate(person: PersonDraft): Record<string, unknown> {
  return {
    id: person.id,
    birthDate: person.birthDate.trim(),
    lifJurisdiction: person.lifJurisdiction,
    planStartAge: ageField(person.planStartAge),
    planEndAge: ageField(person.planEndAge),
    rrspConversionAge: ageField(person.rrspConversionAge),
    liraConversionAge: ageField(person.liraConversionAge),
    liraUnlockPercent: percentField(person.liraUnlockPercent, "zero"),
    cpp: {
      baseAt65: amountField(person.cppBaseAt65, "zero"),
      unit: person.cppUnit,
      startAge: ageField(person.cppStartAge),
    },
    oas: {
      baseAt65: amountField(person.oasBaseAt65, "zero"),
      unit: person.oasUnit,
      startAge: ageField(person.oasStartAge),
    },
    cppDisability: person.cppDisabilityAmount.trim()
      ? {
          benefitAmount: amountField(person.cppDisabilityAmount, "zero"),
          benefitUnit: person.cppDisabilityUnit,
          startAge: ageField(person.cppDisabilityStartAge),
        }
      : null,
  };
}

function pensionSplitCandidate(
  draft: PlanDraft,
): Record<string, unknown> | null {
  const split = draft.household.pensionSplit;
  if (!split.enabled || draft.household.persons.length < 2) return null;
  const percent = percentField(split.percent, "required");
  if (percent === 0) return null;
  return {
    fromPersonId: split.fromPersonId,
    toPersonId: split.toPersonId,
    percent,
  };
}

function buildCandidate(
  draft: PlanDraft,
  messages: Messages,
): {
  readonly candidate: unknown;
  readonly errors: ValidationProblem[];
} {
  const errors: ValidationProblem[] = [];

  const accounts = draft.accounts.flatMap((account, index) => {
    if (!account.type) {
      errors.push({
        path: `accounts.${index}.type`,
        message: messages.validation.chooseAccountType,
      });
      return [];
    }
    if (account.type === "DC" && !account.conversion) {
      errors.push({
        path: `accounts.${index}.conversion`,
        message: messages.validation.chooseDcConversion,
      });
      return [];
    }
    return [accountCandidate(account)];
  });

  const candidate = {
    schemaVersion: 8,
    updatedAt: draft.updatedAt,
    ...(draft.name.trim() ? { name: draft.name.trim() } : {}),
    ...(draft.tagline.trim() ? { tagline: draft.tagline.trim() } : {}),
    settings: { currency: "CAD" },
    household: {
      province: draft.household.province,
      pensionSplit: pensionSplitCandidate(draft),
      survivor: draft.household.survivor
        ? {
            spendingPercent: percentField(
              draft.household.survivor.spendingPercent,
              "required",
            ),
            cppSurvivorPercent: percentField(
              draft.household.survivor.cppSurvivorPercent,
              "required",
            ),
          }
        : null,
      persons: draft.household.persons.map(personCandidate),
    },
    assumptions: {
      inflationRate: percentField(
        draft.assumptions.inflationRate,
        "required",
      ),
      horizon: {
        length: ageField(draft.assumptions.horizonLength),
        unit: draft.assumptions.horizonUnit,
      },
      desiredAfterTaxIncome: amountField(
        draft.assumptions.desiredAfterTaxIncome,
        "required",
      ),
      desiredIncomeUnit: draft.assumptions.desiredIncomeUnit,
    },
    accounts,
    debts: {
      loans: draft.debts.loans.map((loan) => {
        const base = {
          id: loan.id,
          name: loan.name.trim(),
          balance: amountField(loan.balance, "required"),
          paymentFrequency: loan.paymentFrequency,
          rate: percentField(loan.rate, "required"),
          recycleFreedPayment: loan.recycleFreedPayment,
        };
        if (loan.paymentMode === "Term") {
          return {
            ...base,
            paymentMode: "Term",
            amortizationTerm: amountField(
              loan.amortizationTerm,
              "required",
            ),
            termUnit: loan.termUnit,
          };
        }
        return {
          ...base,
          paymentMode: "Payment",
          paymentAmount: amountField(loan.paymentAmount, "zero"),
        };
      }),
      strategy: draft.debts.strategy,
      topUpAmount: amountField(draft.debts.topUpAmount, "zero"),
      topUpFrequency: draft.debts.topUpFrequency,
      rollover: {
        enabled: draft.debts.rollover.enabled,
        account: draft.debts.rollover.account,
        vehicle: draft.debts.rollover.vehicle.trim(),
      },
      lumpSums: draft.debts.lumpSums.map((lumpSum) => ({
        id: lumpSum.id,
        date: lumpSum.date.trim(),
        amount: amountField(lumpSum.amount, "required"),
        target: lumpSum.target,
      })),
    },
    pensions: draft.pensions.map((pension) => ({
      id: pension.id,
      owner: pension.owner,
      name: pension.name.trim(),
      startAge: ageField(pension.startAge),
      benefitAmount: amountField(pension.benefitAmount, "required"),
      benefitUnit: pension.pensionUnit,
      bridgeTo65: amountField(pension.bridgeTo65, "zero"),
      indexingShare: percentField(pension.indexingShare, "required"),
      survivorPercent: percentField(pension.survivorPercent, "required"),
    })),
    provincialDisabilitySupports: draft.provincialDisabilitySupports.map(
      (support) => ({
        id: support.id,
        owner: support.owner,
        name: support.name.trim(),
        benefitAmount: amountField(support.benefitAmount, "required"),
        benefitUnit: support.benefitUnit,
        startAge: ageField(support.startAge),
        endAge: ageField(support.endAge),
        indexingShare: percentField(support.indexingShare, "zero"),
      }),
    ),
    events: draft.events.map((event) => ({
      id: event.id,
      date: event.date.trim(),
      amount: amountField(event.amount, "required"),
      account: event.account,
    })),
    oneOffExpenses: draft.oneOffExpenses.map((expense) => ({
      id: expense.id,
      date: expense.date.trim(),
      amount: amountField(expense.amount, "required"),
      ...(expense.label.trim() ? { label: expense.label.trim() } : {}),
    })),
    transfers: draft.transfers.map((transfer) => ({
      id: transfer.id,
      date: transfer.date.trim(),
      fromAccount: transfer.fromAccount,
      toAccount: transfer.toAccount,
      amount: amountField(transfer.amount, "required"),
    })),
    homePurchases: draft.homePurchases.map((purchase) => {
      if (purchase.program === "FHSA") {
        return {
          id: purchase.id,
          date: purchase.date.trim(),
          program: "FHSA",
          account: purchase.account,
          amount: amountField(purchase.amount, "required"),
        };
      }
      const repayment =
        purchase.repaymentMode === "custom"
          ? {
              mode: "custom",
              annualAmount: amountField(purchase.annualAmount, "required"),
            }
          : { mode: purchase.repaymentMode };
      return {
        id: purchase.id,
        date: purchase.date.trim(),
        program: "HBP",
        account: purchase.account,
        amount: amountField(purchase.amount, "required"),
        repayment,
        ...(purchase.repaymentAccount.trim()
          ? { repaymentAccount: purchase.repaymentAccount }
          : {}),
      };
    }),
  };

  return { candidate, errors };
}

function dedupeErrorsByPath(
  problems: readonly ValidationProblem[],
): ValidationProblem[] {
  const seen = new Set<string>();
  const result: ValidationProblem[] = [];
  problems.forEach((problem) => {
    if (seen.has(problem.path)) return;
    seen.add(problem.path);
    result.push(problem);
  });
  return result;
}

function friendlyIssueMessage(
  problem: ValidationProblem,
  draft: PlanDraft,
  messages: Messages,
): string {
  const label = fieldLabel(problem.path, draft, messages);
  const copy = messages.validation;
  if (problem.code === "invalidType") {
    return `${label}: ${copy.invalidType}`;
  }
  if (problem.code === "invalidValue") {
    return `${label}: ${copy.invalidValue}`;
  }
  if (problem.code === "tooSmall") {
    return `${label}: ${copy.problems.tooSmall(
      String(problem.params?.["minimum"] ?? ""),
    )}`;
  }
  if (problem.code === "tooBig") {
    return `${label}: ${copy.problems.tooBig(
      String(problem.params?.["maximum"] ?? ""),
    )}`;
  }
  return problem.message;
}

/**
 * Parse the form into a canonical candidate and run the one schema gate. The
 * form never reimplements financial rules; it only parses input at the edge.
 */
export function evaluateDraft(
  draft: PlanDraft,
  messages: Messages = en,
  today?: string,
): FormEvaluation {
  const { candidate, errors: buildErrors } = buildCandidate(draft, messages);
  const parsed = scenarioSchema.safeParse(candidate);

  if (!parsed.success) {
    const schemaErrors = parsed.error.issues.map((issue) => {
      const problem = zodProblem(issue);
      return {
        ...problem,
        message: friendlyIssueMessage(problem, draft, messages),
      };
    });

    return {
      scenario: null,
      errors: dedupeErrorsByPath([...buildErrors, ...schemaErrors]),
      warnings: [],
    };
  }

  const validation = validateScenario(parsed.data);
  const errors = dedupeErrorsByPath([
    ...buildErrors,
    ...(validation.ok ? [] : validation.errors),
  ]);

  const modelWarnings =
    today && errors.length === 0 ? validateDatedFlows(parsed.data, today) : [];

  return {
    scenario: errors.length === 0 ? parsed.data : null,
    errors,
    warnings: [...validation.warnings, ...modelWarnings],
  };
}

function migrateDraftV1(v1: PlanDraftV1): PlanDraft {
  return {
    draftVersion: 3,
    schemaVersion: 8,
    updatedAt: v1.updatedAt,
    name: v1.name,
    tagline: v1.tagline,
    household: {
      province: v1.identity.province,
      pensionSplit: {
        enabled: false,
        fromPersonId: "person_1",
        toPersonId: "person_2",
        percent: "50",
      },
      survivor: null,
      persons: [
        {
          id: "person_1",
          birthDate: v1.identity.birthDate,
          lifJurisdiction: v1.identity.lifJurisdiction,
          planStartAge: v1.identity.planStartAge,
          planEndAge: v1.identity.planEndAge,
          rrspConversionAge: v1.identity.rrspConversionAge,
          liraConversionAge: v1.identity.liraConversionAge,
          liraUnlockPercent: v1.identity.liraUnlockPercent,
          cppBaseAt65: v1.assumptions.cppBaseAt65,
          cppStartAge: v1.assumptions.cppStartAge,
          cppUnit: "Annual",
          oasBaseAt65: v1.assumptions.oasBaseAt65,
          oasStartAge: v1.assumptions.oasStartAge,
          oasUnit: "Annual",
          cppDisabilityAmount: "",
          cppDisabilityStartAge: "60",
          cppDisabilityUnit: "Monthly",
        },
      ],
    },
    assumptions: {
      inflationRate: v1.assumptions.inflationRate,
      horizonLength: v1.assumptions.horizonLength,
      horizonUnit: v1.assumptions.horizonUnit,
      desiredAfterTaxIncome: v1.assumptions.desiredAfterTaxIncome,
      desiredIncomeUnit: "Annual",
    },
    accounts: v1.accounts.map((account) => ({
      ...account,
      owner: "person_1",
    })),
    debts: v1.debts,
    pensions: v1.pensions.map((pension) => ({
      ...pension,
      benefitAmount: pension.benefitAmount,
      bridgeTo65: pension.bridgeTo65,
      pensionUnit: "Annual",
      owner: "person_1",
    })),
    provincialDisabilitySupports: [],
    events: v1.events,
    oneOffExpenses: v1.oneOffExpenses,
    transfers: v1.transfers,
    homePurchases: v1.homePurchases,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Drafts are browser-local. Version 2 stored the old monthly-sounding amount
 * fields and annual income figures; version 3 stores per-payment amounts and
 * the amount plus unit the user entered. Rename the fields before either
 * legacy schema is parsed, then add Annual units for version 2 without changing
 * the amounts.
 */
function normalizeLegacyDraftFields(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const next: Record<string, unknown> = { ...value };

  if (Array.isArray(next["accounts"])) {
    next["accounts"] = next["accounts"].map((item) => {
      if (!isRecord(item)) return item;
      const account = { ...item };
      if (
        account["contributionAmount"] === undefined &&
        account["monthlyContribution"] !== undefined
      ) {
        account["contributionAmount"] = account["monthlyContribution"];
      }
      delete account["monthlyContribution"];
      if (
        account["employerContributionAmount"] === undefined &&
        account["employerMonthlyContribution"] !== undefined
      ) {
        account["employerContributionAmount"] =
          account["employerMonthlyContribution"];
      }
      delete account["employerMonthlyContribution"];
      return account;
    });
  }

  if (isRecord(next["debts"])) {
    const debts = { ...next["debts"] };
    if (
      debts["topUpAmount"] === undefined &&
      debts["monthlyTopUp"] !== undefined
    ) {
      debts["topUpAmount"] = debts["monthlyTopUp"];
    }
    delete debts["monthlyTopUp"];
    if (Array.isArray(debts["loans"])) {
      debts["loans"] = debts["loans"].map((item) => {
        if (!isRecord(item)) return item;
        const loan = { ...item };
        if (
          loan["paymentAmount"] === undefined &&
          loan["minPayment"] !== undefined
        ) {
          loan["paymentAmount"] = loan["minPayment"];
        }
        delete loan["minPayment"];
        return loan;
      });
    }
    next["debts"] = debts;
  }

  if (Array.isArray(next["pensions"])) {
    next["pensions"] = next["pensions"].map((item) => {
      if (!isRecord(item)) return item;
      const pension = { ...item };
      if (
        pension["benefitAmount"] === undefined &&
        pension["annualBenefit"] !== undefined
      ) {
        pension["benefitAmount"] = pension["annualBenefit"];
      }
      delete pension["annualBenefit"];
      return pension;
    });
  }

  return next;
}

function upgradedDraftV2(value: Record<string, unknown>): Record<string, unknown> {
  const next = normalizeLegacyDraftFields(value) as Record<string, unknown>;
  const household = isRecord(next["household"])
    ? { ...next["household"] }
    : next["household"];
  if (isRecord(household) && Array.isArray(household["persons"])) {
    household["persons"] = household["persons"].map((item) => {
      if (!isRecord(item)) return item;
      const person = { ...item };
      if (person["cppUnit"] === undefined) {
        person["cppUnit"] = "Annual";
      }
      if (person["oasUnit"] === undefined) {
        person["oasUnit"] = "Annual";
      }
      return person;
    });
  }

  const assumptions = isRecord(next["assumptions"])
    ? { ...next["assumptions"] }
    : next["assumptions"];
  if (isRecord(assumptions) && assumptions["desiredIncomeUnit"] === undefined) {
    assumptions["desiredIncomeUnit"] = "Annual";
  }

  const pensions = Array.isArray(next["pensions"])
    ? next["pensions"].map((item) => {
        if (!isRecord(item)) return item;
        const pension = { ...item };
        if (pension["pensionUnit"] === undefined) {
          pension["pensionUnit"] = "Annual";
        }
        return pension;
      })
    : next["pensions"];

  return {
    ...next,
    draftVersion: 3,
    household,
    assumptions,
    pensions,
  };
}

function clearIneligibleContributions(draft: PlanDraft): PlanDraft {
  let changed = false;
  const accounts = draft.accounts.map((account) => {
    if (accountAllowsContributions(account.type)) return account;
    if (
      account.contributionAmount === "0" &&
      account.contributionFrequency === "Monthly"
    ) {
      return account;
    }
    changed = true;
    return {
      ...account,
      contributionAmount: "0",
      contributionFrequency: "Monthly" as const,
    };
  });
  return changed ? { ...draft, accounts } : draft;
}

function clearIneligibleRetirementAllocations(draft: PlanDraft): PlanDraft {
  let changed = false;
  const accounts = draft.accounts.map((account) => {
    if (draftAccountEntersDrawdown(account)) return account;
    if (
      account.retirementAllocationShare === "" &&
      account.retirementAllocationReturn === "" &&
      account.retirementAllocationVehicle === ""
    ) {
      return account;
    }
    changed = true;
    return {
      ...account,
      retirementAllocationShare: "",
      retirementAllocationReturn: "",
      retirementAllocationVehicle: "",
    };
  });
  return changed ? { ...draft, accounts } : draft;
}

function normalizeDraftAccounts(draft: PlanDraft): PlanDraft {
  return clearIneligibleRetirementAllocations(
    clearIneligibleContributions(draft),
  );
}

export function parsePlanDraft(value: unknown): DraftParseResult {
  const parsed = planDraftSchema.safeParse(value);
  if (parsed.success) {
    return { ok: true, draft: normalizeDraftAccounts(parsed.data) };
  }

  const normalized = normalizeLegacyDraftFields(value);
  if (isRecord(normalized) && normalized["draftVersion"] === 1) {
    const legacy = planDraftV1Schema.safeParse(normalized);
    if (legacy.success) {
      return {
        ok: true,
        draft: normalizeDraftAccounts(migrateDraftV1(legacy.data)),
      };
    }
    const issue = legacy.error.issues[0];
    return {
      ok: false,
      message: issue
        ? `${issue.path.map(String).join(".") || "draft"}: ${issue.message}`
        : en.validation.draftNotReadable,
    };
  }

  if (isRecord(normalized) && normalized["draftVersion"] === 2) {
    const upgraded = planDraftSchema.safeParse(upgradedDraftV2(normalized));
    if (upgraded.success) {
      return {
        ok: true,
        draft: normalizeDraftAccounts(upgraded.data),
      };
    }
    const issue = upgraded.error.issues[0];
    return {
      ok: false,
      message: issue
        ? `${issue.path.map(String).join(".") || "draft"}: ${issue.message}`
        : en.validation.draftNotReadable,
    };
  }

  const issue = parsed.error.issues[0];
  return {
    ok: false,
    message: issue
      ? `${issue.path.map(String).join(".") || "draft"}: ${issue.message}`
      : en.validation.draftNotReadable,
  };
}

const FIXED_FIELD_KEYS: Readonly<
  Record<string, keyof Messages["validation"]["fields"]>
> = {
  name: "name",
  tagline: "tagline",
  "household.province": "province",
  "household.pensionSplit": "pensionSplit",
  "household.pensionSplit.percent": "pensionSplitPercent",
  "household.pensionSplit.fromPersonId": "pensionSplitFrom",
  "household.pensionSplit.toPersonId": "pensionSplitTo",
  "household.survivor": "survivor",
  "household.survivor.spendingPercent": "survivorSpending",
  "household.survivor.cppSurvivorPercent": "cppSurvivor",
  "assumptions.inflationRate": "inflationRate",
  "assumptions.horizon.length": "horizonLength",
  "assumptions.horizon.unit": "horizonUnit",
  "assumptions.desiredAfterTaxIncome": "desiredAfterTaxIncome",
  "assumptions.desiredIncomeUnit": "desiredIncomeUnit",
  "debts.strategy": "debtStrategy",
  "debts.topUpAmount": "topUpAmount",
  "debts.topUpFrequency": "topUpFrequency",
  "debts.rollover.account": "rolloverTarget",
  "debts.rollover.vehicle": "rolloverVehicle",
  "settings.currency": "currency",
};

const PERSON_FIELD_KEYS: Readonly<
  Record<string, keyof Messages["validation"]["fields"]>
> = {
  birthDate: "birthDate",
  lifJurisdiction: "lifJurisdiction",
  planStartAge: "planStartAge",
  planEndAge: "planEndAge",
  rrspConversionAge: "rrspConversionAge",
  liraConversionAge: "liraConversionAge",
  liraUnlockPercent: "liraUnlockPercent",
  "cpp.baseAt65": "cppAt65",
  "cpp.startAge": "cppStartAge",
  "cpp.unit": "cppUnit",
  "oas.baseAt65": "oasAt65",
  "oas.startAge": "oasStartAge",
  "oas.unit": "oasUnit",
  "cppDisability.benefitAmount": "cppDisabilityAmount",
  "cppDisability.benefitUnit": "cppDisabilityUnit",
  "cppDisability.startAge": "cppDisabilityStartAge",
  cppUnit: "cppUnit",
  oasUnit: "oasUnit",
};

function lookup<T extends Record<string, string>>(
  map: T,
  key: string,
  fallback: string,
): string {
  return (key in map ? map[key as keyof T] : undefined) ?? fallback;
}

export function fieldLabel(
  path: string,
  draft: PlanDraft,
  messages: Messages = en,
): string {
  const copy = messages.validation;
  const fixed = FIXED_FIELD_KEYS[path];
  if (fixed) return copy.fields[fixed];

  const personMatch = /^household\.persons\.(\d+)\.(.+)$/.exec(path);
  if (personMatch) {
    const index = Number(personMatch[1]);
    const key = PERSON_FIELD_KEYS[personMatch[2] ?? ""];
    const label = key ? copy.fields[key] : copy.field;
    return index === 0
      ? label
      : `${messages.form.item.partner} · ${label}`;
  }

  const allocationMatch =
    /^accounts\.(\d+)\.retirementAllocation\.(\w+)$/.exec(path);
  if (allocationMatch) {
    const index = Number(allocationMatch[1]);
    const account = draft.accounts[index];
    const name =
      account?.name.trim() || messages.form.item.account(index + 1);
    const key = allocationMatch[2] ?? "";
    const labels: Readonly<Record<string, string>> = {
      share: copy.retirementAllocation.share,
      annualReturn: copy.retirementAllocation.annualReturn,
      vehicle: copy.retirementAllocation.vehicle,
    };
    return `${name} · ${labels[key] ?? copy.field}`;
  }

  const accountMatch = /^accounts\.(\d+)\.(\w+)$/.exec(path);
  if (accountMatch) {
    const index = Number(accountMatch[1]);
    const account = draft.accounts[index];
    const name =
      account?.name.trim() || messages.form.item.account(index + 1);
    return `${name} · ${lookup(
      copy.account,
      accountMatch[2] ?? "",
      copy.field,
    )}`;
  }

  const loanMatch = /^debts\.loans\.(\d+)\.(\w+)$/.exec(path);
  if (loanMatch) {
    const index = Number(loanMatch[1]);
    const loan = draft.debts.loans[index];
    const name = loan?.name.trim() || messages.form.item.loan(index + 1);
    return `${name} · ${lookup(copy.loan, loanMatch[2] ?? "", copy.field)}`;
  }

  const lumpMatch = /^debts\.lumpSums\.(\d+)\.(\w+)$/.exec(path);
  if (lumpMatch) {
    return `${messages.form.item.lumpSum(Number(lumpMatch[1]) + 1)} · ${lookup(
      copy.lumpSum,
      lumpMatch[2] ?? "",
      copy.field,
    )}`;
  }

  const pensionMatch = /^pensions\.(\d+)\.(\w+)$/.exec(path);
  if (pensionMatch) {
    const index = Number(pensionMatch[1]);
    const pension = draft.pensions[index];
    const name =
      pension?.name.trim() || messages.form.item.pension(index + 1);
    return `${name} · ${lookup(
      copy.pension,
      pensionMatch[2] ?? "",
      copy.field,
    )}`;
  }

  const supportMatch =
    /^provincialDisabilitySupports\.(\d+)\.(\w+)$/.exec(path);
  if (supportMatch) {
    const index = Number(supportMatch[1]);
    const support = draft.provincialDisabilitySupports[index];
    const name =
      support?.name.trim() ||
      messages.form.item.provincialSupport(index + 1);
    return `${name} · ${lookup(
      copy.provincialSupport,
      supportMatch[2] ?? "",
      copy.field,
    )}`;
  }

  const supportItem =
    /^provincialDisabilitySupports\.(\d+)$/.exec(path);
  if (supportItem) {
    return messages.form.item.provincialSupport(
      Number(supportItem[1]) + 1,
    );
  }

  const expenseMatch = /^oneOffExpenses\.(\d+)\.(\w+)$/.exec(path);
  if (expenseMatch) {
    return `${messages.form.item.expense(
      Number(expenseMatch[1]) + 1,
    )} · ${lookup(copy.expense, expenseMatch[2] ?? "", copy.field)}`;
  }

  const eventMatch = /^events\.(\d+)\.(\w+)$/.exec(path);
  if (eventMatch) {
    return `${messages.form.item.datedAmount(
      Number(eventMatch[1]) + 1,
    )} · ${lookup(copy.event, eventMatch[2] ?? "", copy.field)}`;
  }

  const transferMatch = /^transfers\.(\d+)\.(\w+)$/.exec(path);
  if (transferMatch) {
    return `${messages.form.item.transfer(
      Number(transferMatch[1]) + 1,
    )} · ${lookup(copy.transfer, transferMatch[2] ?? "", copy.field)}`;
  }

  const homeMatch = /^homePurchases\.(\d+)\.(\w+)$/.exec(path);
  if (homeMatch) {
    return `${messages.form.item.homePurchase(
      Number(homeMatch[1]) + 1,
    )} · ${lookup(copy.homePurchase, homeMatch[2] ?? "", copy.field)}`;
  }

  const homeRepaymentMatch =
    /^homePurchases\.(\d+)\.repayment\.(\w+)$/.exec(path);
  if (homeRepaymentMatch) {
    return `${messages.form.item.homePurchase(
      Number(homeRepaymentMatch[1]) + 1,
    )} · ${lookup(
      copy.homePurchase,
      homeRepaymentMatch[2] ?? "",
      copy.field,
    )}`;
  }

  const accountItem = /^accounts\.(\d+)$/.exec(path);
  if (accountItem) {
    return messages.form.item.account(Number(accountItem[1]) + 1);
  }

  const loanItem = /^debts\.loans\.(\d+)$/.exec(path);
  if (loanItem) {
    return messages.form.item.loan(Number(loanItem[1]) + 1);
  }

  return path || copy.plan;
}

const BENEFIT_FIELD_ALIASES: Readonly<Record<string, string>> = {
  baseAt65: "BaseAt65",
  startAge: "StartAge",
  unit: "Unit",
};

/**
 * The schema nests benefits under `cpp.`/`oas.`, while the draft keeps them
 * flat (`cppBaseAt65`). Map the nested error path to the input id so the error
 * summary and the inline field point at the same element.
 */
const DISABILITY_FIELD_ALIASES: Readonly<Record<string, string>> = {
  benefitAmount: "cppDisabilityAmount",
  benefitUnit: "cppDisabilityUnit",
  startAge: "cppDisabilityStartAge",
};

export function fieldId(path: string): string {
  const benefit = /^(household\.persons\.\d+)\.(cpp|oas)\.(baseAt65|startAge|unit)$/.exec(
    path,
  );
  const disability =
    /^(household\.persons\.\d+)\.cppDisability\.(benefitAmount|benefitUnit|startAge)$/.exec(
      path,
    );
  const normalized = benefit
    ? `${benefit[1]}.${benefit[2]}${BENEFIT_FIELD_ALIASES[benefit[3]!]}`
    : disability
      ? `${disability[1]}.${DISABILITY_FIELD_ALIASES[disability[2]!]}`
      : path;
  return `field-${normalized.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

export type FormSectionId =
  | "identity"
  | "assumptions"
  | "accounts"
  | "debts"
  | "pensions"
  | "disability"
  | "expenses"
  | "events"
  | "home";

export function sectionForPath(path: string): FormSectionId {
  if (/^household\.persons\.\d+\.(cpp|oas)\./.test(path)) {
    return "assumptions";
  }
  if (/^household\.persons\.\d+\.cppDisability\./.test(path)) {
    return "assumptions";
  }
  if (path.startsWith("household.")) return "identity";
  if (path.startsWith("assumptions.")) return "assumptions";
  if (path.startsWith("accounts.")) return "accounts";
  if (path.startsWith("debts.")) return "debts";
  if (path.startsWith("pensions.")) return "pensions";
  if (path.startsWith("provincialDisabilitySupports.")) return "disability";
  if (path.startsWith("oneOffExpenses.")) return "expenses";
  if (path.startsWith("events.")) return "events";
  if (path.startsWith("transfers.") || path.startsWith("homePurchases.")) {
    return "home";
  }
  return "identity";
}

export function nextDraftId(
  prefix: string,
  existing: readonly string[],
): string {
  const used = new Set(existing);
  let index = 1;
  while (used.has(`${prefix}_${index}`)) index += 1;
  return `${prefix}_${index}`;
}

export function newPersonDraft(id: string): PersonDraft {
  return {
    id,
    birthDate: "",
    lifJurisdiction: "",
    planStartAge: "65",
    planEndAge: "95",
    rrspConversionAge: "71",
    liraConversionAge: "71",
    liraUnlockPercent: "0",
    cppBaseAt65: moneyText(CPP_QPP_MAX_2026.annual),
    cppStartAge: "65",
    cppUnit: "Annual",
    oasBaseAt65: moneyText(OAS_MAX_2026.annual),
    oasStartAge: "65",
    oasUnit: "Annual",
    cppDisabilityAmount: "",
    cppDisabilityStartAge: "60",
    cppDisabilityUnit: "Monthly",
  };
}

export function newAccountDraft(
  id: string,
  owner = "person_1",
): AccountDraft {
  return {
    id,
    owner,
    contributor: "",
    type: "",
    name: "",
    vehicle: "",
    startBalance: "",
    contributionAmount: "0",
    contributionFrequency: "Monthly",
    employerContributionAmount: "0",
    pensionableEarnings: "",
    salaryFrequency: "Annual",
    contributionBasis: "Dollars",
    employeeContributionPercent: "",
    employerContributionPercent: "",
    employerCapBasis: "Dollars",
    employerAnnualCap: "",
    employerAnnualCapPercent: "",
    annualReturn: "",
    retirementAllocationShare: "",
    retirementAllocationReturn: "",
    retirementAllocationVehicle: "",
    retirement: true,
    openedOn: "",
    conversion: "",
    startingContributionBasis: "0",
    annualGrantAmount: "0",
    annualBondAmount: "0",
  };
}

export function newProvincialSupportDraft(
  id: string,
  owner = "person_1",
): ProvincialDisabilitySupportDraft {
  return {
    id,
    owner,
    name: "",
    benefitAmount: "",
    benefitUnit: "Monthly",
    startAge: "65",
    endAge: "95",
    indexingShare: "0",
  };
}

export function newLoanDraft(id: string): LoanDraft {
  return {
    id,
    name: "",
    balance: "",
    paymentMode: "Payment",
    paymentAmount: "0",
    paymentFrequency: "Monthly",
    amortizationTerm: "25",
    termUnit: "Years",
    rate: "",
    recycleFreedPayment: true,
  };
}

export function newLumpSumDraft(id: string): LumpSumDraft {
  return { id, date: "", amount: "", target: null };
}

export function newPensionDraft(
  id: string,
  owner = "person_1",
): PensionDraft {
  return {
    id,
    owner,
    name: "",
    startAge: "65",
    benefitAmount: "",
    bridgeTo65: "0",
    pensionUnit: "Monthly",
    indexingShare: "100",
    survivorPercent: "100",
  };
}

export function newEventDraft(id: string, account: string): EventDraft {
  return { id, date: "", amount: "", account };
}

export function newOneOffExpenseDraft(id: string): OneOffExpenseDraft {
  return { id, date: "", amount: "", label: "" };
}

export function newTransferDraft(
  id: string,
  fromAccount: string,
): TransferDraft {
  return {
    id,
    date: "",
    fromAccount,
    toAccount: "",
    amount: "",
  };
}

export function newHomePurchaseDraft(
  id: string,
  program: "HBP" | "FHSA",
  account: string,
): HomePurchaseDraft {
  return {
    id,
    date: "",
    program,
    account,
    amount: "",
    repaymentMode: "minimum",
    annualAmount: "",
    repaymentAccount: "",
  };
}

/**
 * Drawdown membership for the form. Reuses the engine rule so the projection
 * length is only hidden when the projection itself will ignore it.
 */
export function draftHasDrawdown(draft: PlanDraft): boolean {
  return (
    draft.pensions.length > 0 ||
    draft.accounts.some(draftAccountEntersDrawdown)
  );
}

export function partnerAssetCounts(draft: PlanDraft): {
  readonly accounts: number;
  readonly pensions: number;
} {
  const partner = draft.household.persons[1];
  if (!partner) return { accounts: 0, pensions: 0 };
  return {
    accounts: draft.accounts.filter(
      (account) => account.owner === partner.id,
    ).length,
    pensions: draft.pensions.filter(
      (pension) => pension.owner === partner.id,
    ).length,
  };
}

export function removeAccountFromDraft(
  draft: PlanDraft,
  accountId: string,
): {
  readonly draft: PlanDraft;
  readonly removedEvents: number;
  readonly rolloverReset: boolean;
} {
  const events = draft.events.filter((event) => event.account !== accountId);
  const transfers = draft.transfers.filter(
    (transfer) =>
      transfer.fromAccount !== accountId && transfer.toAccount !== accountId,
  );
  const homePurchases = draft.homePurchases.filter(
    (purchase) =>
      purchase.account !== accountId &&
      purchase.repaymentAccount !== accountId,
  );
  const rolloverReset = draft.debts.rollover.account === accountId;

  return {
    draft: {
      ...draft,
      accounts: draft.accounts.filter((account) => account.id !== accountId),
      events,
      transfers,
      homePurchases,
      debts: {
        ...draft.debts,
        rollover: rolloverReset
          ? { ...draft.debts.rollover, account: "Proportional" }
          : draft.debts.rollover,
      },
    },
    removedEvents:
      draft.events.length -
      events.length +
      (draft.transfers.length - transfers.length) +
      (draft.homePurchases.length - homePurchases.length),
    rolloverReset,
  };
}

export function removeLoanFromDraft(
  draft: PlanDraft,
  loanId: string,
): PlanDraft {
  return {
    ...draft,
    debts: {
      ...draft.debts,
      loans: draft.debts.loans.filter((loan) => loan.id !== loanId),
      lumpSums: draft.debts.lumpSums.map((lumpSum) =>
        lumpSum.target === loanId ? { ...lumpSum, target: null } : lumpSum,
      ),
    },
  };
}
