import { z } from "zod";

import {
  ACCOUNT_TYPES,
  LIF_JURISDICTIONS,
  PROVINCE_CODES,
  scenarioSchema,
  validateScenario,
  zodProblem,
  type AccountType,
  type LifJurisdiction,
  type ProvinceCode,
  type Scenario,
  type ValidationProblem,
} from "../../schema/scenario";
import { validateDatedFlows } from "../../model/dated-flows";
import {
  householdProvince,
  householdScheduleProblem,
  primaryPerson,
} from "../../model/household";
import { en, type Messages } from "../i18n/messages";

export type AccountDraft = {
  id: string;
  type: AccountType | "";
  name: string;
  vehicle: string;
  startBalance: string;
  monthlyContribution: string;
  employerMonthlyContribution: string;
  annualReturn: string;
  retirement: boolean;
  openedOn: string;
  conversion: "LIF" | "RRSP" | "";
};

export type LoanDraft = {
  id: string;
  name: string;
  balance: string;
  minPayment: string;
  rate: string;
};

export type LumpSumDraft = {
  id: string;
  date: string;
  amount: string;
  target: string | null;
};

export type PensionDraft = {
  id: string;
  name: string;
  startAge: string;
  annualBenefit: string;
  bridgeTo65: string;
  indexingShare: string;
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

export type PlanDraft = {
  draftVersion: 1;
  schemaVersion: 8;
  updatedAt: string;
  name: string;
  tagline: string;
  identity: {
    birthDate: string;
    province: ProvinceCode | "";
    lifJurisdiction: LifJurisdiction | "";
    planStartAge: string;
    planEndAge: string;
    rrspConversionAge: string;
    liraConversionAge: string;
    liraUnlockPercent: string;
  };
  assumptions: {
    inflationRate: string;
    horizonLength: string;
    horizonUnit: "Years" | "Months";
    desiredAfterTaxIncome: string;
    cppBaseAt65: string;
    cppStartAge: string;
    oasBaseAt65: string;
    oasStartAge: string;
  };
  accounts: AccountDraft[];
  debts: {
    loans: LoanDraft[];
    strategy: "Avalanche" | "Snowball";
    monthlyTopUp: string;
    rollover: {
      enabled: boolean;
      account: string;
      vehicle: string;
    };
    lumpSums: LumpSumDraft[];
  };
  pensions: PensionDraft[];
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

const accountDraftSchema = z
  .object({
    id: text,
    type: accountType,
    name: text,
    vehicle: text,
    startBalance: text,
    monthlyContribution: text,
    employerMonthlyContribution: text.default(""),
    annualReturn: text,
    retirement: z.boolean(),
    openedOn: text.default(""),
    conversion: z
      .union([z.literal("LIF"), z.literal("RRSP"), z.literal("")])
      .default(""),
  })
  .strict();

const loanDraftSchema = z
  .object({
    id: text,
    name: text,
    balance: text,
    minPayment: text,
    rate: text,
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

const pensionDraftSchema = z
  .object({
    id: text,
    name: text,
    startAge: text,
    annualBenefit: text,
    bridgeTo65: text,
    indexingShare: text,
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

const planDraftSchema = z
  .object({
    draftVersion: z.literal(1),
    // Drafts written before the schema bump still load; the candidate always
    // uses the current schema version.
    schemaVersion: z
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
      .transform(() => 8 as const),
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
    accounts: z.array(accountDraftSchema),
    debts: z
      .object({
        loans: z.array(loanDraftSchema),
        strategy: z.enum(["Avalanche", "Snowball"]),
        monthlyTopUp: text,
        rollover: z
          .object({
            enabled: z.boolean(),
            account: text,
            vehicle: text,
          })
          .strict(),
        lumpSums: z.array(lumpSumDraftSchema),
      })
      .strict(),
    pensions: z.array(pensionDraftSchema),
    events: z.array(eventDraftSchema),
    oneOffExpenses: z.array(oneOffExpenseDraftSchema).default([]),
    transfers: z.array(transferDraftSchema).default([]),
    homePurchases: z.array(homePurchaseDraftSchema).default([]),
  })
  .strict();

function percentText(value: number): string {
  return String(Number((value * 100).toFixed(10)));
}

function moneyText(value: number): string {
  return String(value);
}

function trimOrEmpty(value: string | undefined): string {
  return value?.trim() ?? "";
}

/**
 * Create a blank draft. Birthdate and province are deliberately empty: a
 * fabricated birthdate produces confidently wrong results, so the form must
 * ask for them. Display defaults for ages and assumptions are visible and
 * editable rather than hidden model defaults.
 */
export function createBlankDraft(nowIso: string): PlanDraft {
  return {
    draftVersion: 1,
    schemaVersion: 8,
    updatedAt: nowIso,
    name: "",
    tagline: "",
    identity: {
      birthDate: "",
      province: "",
      lifJurisdiction: "",
      planStartAge: "65",
      planEndAge: "95",
      rrspConversionAge: "71",
      liraConversionAge: "71",
      liraUnlockPercent: "0",
    },
    assumptions: {
      inflationRate: "2.1",
      horizonLength: "25",
      horizonUnit: "Years",
      desiredAfterTaxIncome: "0",
      cppBaseAt65: "0",
      cppStartAge: "65",
      oasBaseAt65: "0",
      oasStartAge: "65",
    },
    accounts: [],
    debts: {
      loans: [],
      strategy: "Avalanche",
      monthlyTopUp: "0",
      rollover: {
        enabled: false,
        account: "Proportional",
        vehicle: "Any",
      },
      lumpSums: [],
    },
    pensions: [],
    events: [],
    oneOffExpenses: [],
    transfers: [],
    homePurchases: [],
  };
}

export function draftFromScenario(scenario: Scenario): PlanDraft {
  const person = primaryPerson(scenario);
  return {
    draftVersion: 1,
    schemaVersion: 8,
    updatedAt: scenario.updatedAt,
    name: scenario.name ?? "",
    tagline: scenario.tagline ?? "",
    identity: {
      birthDate: person.birthDate,
      province: householdProvince(scenario),
      lifJurisdiction: person.lifJurisdiction,
      planStartAge: String(person.planStartAge),
      planEndAge: String(person.planEndAge),
      rrspConversionAge: String(person.rrspConversionAge),
      liraConversionAge: String(person.liraConversionAge),
      liraUnlockPercent: percentText(person.liraUnlockPercent),
    },
    assumptions: {
      inflationRate: percentText(scenario.assumptions.inflationRate),
      horizonLength: String(scenario.assumptions.horizon.length),
      horizonUnit: scenario.assumptions.horizon.unit,
      desiredAfterTaxIncome: moneyText(
        scenario.assumptions.desiredAfterTaxIncome,
      ),
      cppBaseAt65: moneyText(person.cpp.baseAt65),
      cppStartAge: String(person.cpp.startAge),
      oasBaseAt65: moneyText(person.oas.baseAt65),
      oasStartAge: String(person.oas.startAge),
    },
    accounts: scenario.accounts.map((account) => ({
      id: account.id,
      type: account.type,
      name: account.name,
      vehicle: trimOrEmpty(account.vehicle),
      startBalance: moneyText(account.startBalance),
      monthlyContribution: moneyText(account.monthlyContribution),
      employerMonthlyContribution:
        account.type === "DC"
          ? moneyText(account.employerMonthlyContribution)
          : "",
      annualReturn: percentText(account.annualReturn),
      retirement:
        account.type === "TFSA" ? account.retirement : false,
      openedOn: account.type === "FHSA" ? (account.openedOn ?? "") : "",
      conversion: account.type === "DC" ? account.conversion : "",
    })),
    debts: {
      loans: scenario.debts.loans.map((loan) => ({
        id: loan.id,
        name: loan.name,
        balance: moneyText(loan.balance),
        minPayment: moneyText(loan.minPayment),
        rate: percentText(loan.rate),
      })),
      strategy: scenario.debts.strategy,
      monthlyTopUp: moneyText(scenario.debts.monthlyTopUp),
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
      name: pension.name,
      startAge: String(pension.startAge),
      annualBenefit: moneyText(pension.annualBenefit),
      bridgeTo65: moneyText(pension.bridgeTo65),
      indexingShare: percentText(pension.indexingShare),
    })),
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

function accountCandidate(account: AccountDraft): Record<string, unknown> {
  const base: Record<string, unknown> = {
    id: account.id,
    owner: "person_1",
    name: account.name.trim(),
    startBalance: amountField(account.startBalance, "required"),
    monthlyContribution: amountField(account.monthlyContribution, "zero"),
    annualReturn: percentField(account.annualReturn, "required"),
  };

  const vehicle = account.vehicle.trim();
  if (vehicle) base["vehicle"] = vehicle;

  if (account.type === "DC") {
    return {
      ...base,
      type: "DC",
      employerMonthlyContribution: amountField(
        account.employerMonthlyContribution,
        "zero",
      ),
      conversion: account.conversion,
    };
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

  return { ...base, type: account.type };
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
      province: draft.identity.province,
      pensionSplit: null,
      persons: [
        {
          id: "person_1",
          birthDate: draft.identity.birthDate.trim(),
          lifJurisdiction: draft.identity.lifJurisdiction,
          planStartAge: ageField(draft.identity.planStartAge),
          planEndAge: ageField(draft.identity.planEndAge),
          rrspConversionAge: ageField(draft.identity.rrspConversionAge),
          liraConversionAge: ageField(draft.identity.liraConversionAge),
          liraUnlockPercent: percentField(
            draft.identity.liraUnlockPercent,
            "zero",
          ),
          cpp: {
            baseAt65: amountField(draft.assumptions.cppBaseAt65, "zero"),
            startAge: ageField(draft.assumptions.cppStartAge),
          },
          oas: {
            baseAt65: amountField(draft.assumptions.oasBaseAt65, "zero"),
            startAge: ageField(draft.assumptions.oasStartAge),
          },
        },
      ],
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
    },
    accounts,
    debts: {
      loans: draft.debts.loans.map((loan) => ({
        id: loan.id,
        name: loan.name.trim(),
        balance: amountField(loan.balance, "required"),
        minPayment: amountField(loan.minPayment, "zero"),
        rate: percentField(loan.rate, "required"),
      })),
      strategy: draft.debts.strategy,
      monthlyTopUp: amountField(draft.debts.monthlyTopUp, "zero"),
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
      owner: "person_1",
      name: pension.name.trim(),
      startAge: ageField(pension.startAge),
      annualBenefit: amountField(pension.annualBenefit, "required"),
      bridgeTo65: amountField(pension.bridgeTo65, "zero"),
      indexingShare: percentField(pension.indexingShare, "required"),
    })),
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
  issue: { readonly code: string; readonly message: string },
  draft: PlanDraft,
  path: string,
  messages: Messages,
): string {
  const label = fieldLabel(path, draft, messages);
  if (issue.code === "invalid_type") {
    return `${label}: ${messages.validation.invalidType}`;
  }
  if (issue.code === "invalid_value") {
    return `${label}: ${messages.validation.invalidValue}`;
  }
  if (issue.code === "too_small" || issue.code === "too_big") {
    return `${label}: ${issue.message}`;
  }
  return issue.message;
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
        message: friendlyIssueMessage(
          issue,
          draft,
          problem.path,
          messages,
        ),
      };
    });

    return {
      scenario: null,
      errors: dedupeErrorsByPath([...buildErrors, ...schemaErrors]),
      warnings: [],
    };
  }

  const validation = validateScenario(parsed.data);
  const scheduleProblem = today
    ? householdScheduleProblem(parsed.data, today)
    : null;
  const errors = dedupeErrorsByPath([
    ...buildErrors,
    ...(validation.ok ? [] : validation.errors),
    ...(scheduleProblem ? [scheduleProblem] : []),
  ]);

  const modelWarnings =
    today && errors.length === 0 ? validateDatedFlows(parsed.data, today) : [];

  return {
    scenario: errors.length === 0 ? parsed.data : null,
    errors,
    warnings: [...validation.warnings, ...modelWarnings],
  };
}

export function parsePlanDraft(value: unknown): DraftParseResult {
  const parsed = planDraftSchema.safeParse(value);
  if (parsed.success) {
    return { ok: true, draft: parsed.data };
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
  "household.persons.0.birthDate": "birthDate",
  "household.province": "province",
  "household.persons.0.lifJurisdiction": "lifJurisdiction",
  "household.persons.0.planStartAge": "planStartAge",
  "household.persons.0.planEndAge": "planEndAge",
  "household.persons.0.rrspConversionAge": "rrspConversionAge",
  "household.persons.0.liraConversionAge": "liraConversionAge",
  "household.persons.0.liraUnlockPercent": "liraUnlockPercent",
  "assumptions.inflationRate": "inflationRate",
  "assumptions.horizon.length": "horizonLength",
  "assumptions.horizon.unit": "horizonUnit",
  "assumptions.desiredAfterTaxIncome": "desiredAfterTaxIncome",
  "household.persons.0.cpp.baseAt65": "cppAt65",
  "household.persons.0.cpp.startAge": "cppStartAge",
  "household.persons.0.oas.baseAt65": "oasAt65",
  "household.persons.0.oas.startAge": "oasStartAge",
  "debts.strategy": "debtStrategy",
  "debts.monthlyTopUp": "monthlyTopUp",
  "debts.rollover.account": "rolloverTarget",
  "debts.rollover.vehicle": "rolloverVehicle",
  "settings.currency": "currency",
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

export function fieldId(path: string): string {
  return `field-${path.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

export type FormSectionId =
  | "identity"
  | "assumptions"
  | "accounts"
  | "debts"
  | "pensions"
  | "expenses"
  | "events"
  | "home";

export function sectionForPath(path: string): FormSectionId {
  if (
    path.startsWith("household.persons.0.cpp.") ||
    path.startsWith("household.persons.0.oas.")
  ) {
    return "assumptions";
  }
  if (path.startsWith("household.")) return "identity";
  if (path.startsWith("assumptions.")) return "assumptions";
  if (path.startsWith("accounts.")) return "accounts";
  if (path.startsWith("debts.")) return "debts";
  if (path.startsWith("pensions.")) return "pensions";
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

export function newAccountDraft(id: string): AccountDraft {
  return {
    id,
    type: "",
    name: "",
    vehicle: "",
    startBalance: "",
    monthlyContribution: "0",
    employerMonthlyContribution: "0",
    annualReturn: "",
    retirement: true,
    openedOn: "",
    conversion: "",
  };
}

export function newLoanDraft(id: string): LoanDraft {
  return { id, name: "", balance: "", minPayment: "0", rate: "" };
}

export function newLumpSumDraft(id: string): LumpSumDraft {
  return { id, date: "", amount: "", target: null };
}

export function newPensionDraft(id: string): PensionDraft {
  return {
    id,
    name: "",
    startAge: "65",
    annualBenefit: "",
    bridgeTo65: "0",
    indexingShare: "100",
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
