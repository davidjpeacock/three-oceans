import { z } from "zod";

import {
  ACCOUNT_TYPES,
  LIF_JURISDICTIONS,
  PROVINCE_CODES,
  scenarioSchema,
  validateScenario,
  type AccountType,
  type LifJurisdiction,
  type ProvinceCode,
  type Scenario,
  type ValidationProblem,
} from "../../schema/scenario";

export type AccountDraft = {
  id: string;
  type: AccountType | "";
  name: string;
  vehicle: string;
  startBalance: string;
  monthlyContribution: string;
  annualReturn: string;
  retirement: boolean;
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

export type PlanDraft = {
  draftVersion: 1;
  schemaVersion: 1;
  updatedAt: string;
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
    annualReturn: text,
    retirement: z.boolean(),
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

const planDraftSchema = z
  .object({
    draftVersion: z.literal(1),
    schemaVersion: z.literal(1),
    updatedAt: text,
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
    schemaVersion: 1,
    updatedAt: nowIso,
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
  };
}

export function draftFromScenario(scenario: Scenario): PlanDraft {
  return {
    draftVersion: 1,
    schemaVersion: 1,
    updatedAt: scenario.updatedAt,
    identity: {
      birthDate: scenario.you.birthDate,
      province: scenario.you.province,
      lifJurisdiction: scenario.you.lifJurisdiction,
      planStartAge: String(scenario.you.planStartAge),
      planEndAge: String(scenario.you.planEndAge),
      rrspConversionAge: String(scenario.you.rrspConversionAge),
      liraConversionAge: String(scenario.you.liraConversionAge),
      liraUnlockPercent: percentText(scenario.you.liraUnlockPercent),
    },
    assumptions: {
      inflationRate: percentText(scenario.assumptions.inflationRate),
      horizonLength: String(scenario.assumptions.horizon.length),
      horizonUnit: scenario.assumptions.horizon.unit,
      desiredAfterTaxIncome: moneyText(
        scenario.assumptions.desiredAfterTaxIncome,
      ),
      cppBaseAt65: moneyText(scenario.assumptions.cpp.baseAt65),
      cppStartAge: String(scenario.assumptions.cpp.startAge),
      oasBaseAt65: moneyText(scenario.assumptions.oas.baseAt65),
      oasStartAge: String(scenario.assumptions.oas.startAge),
    },
    accounts: scenario.accounts.map((account) => ({
      id: account.id,
      type: account.type,
      name: account.name,
      vehicle: trimOrEmpty(account.vehicle),
      startBalance: moneyText(account.startBalance),
      monthlyContribution: moneyText(account.monthlyContribution),
      annualReturn: percentText(account.annualReturn),
      retirement:
        account.type === "TFSA" ? account.retirement : false,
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
    name: account.name.trim(),
    startBalance: amountField(account.startBalance, "required"),
    monthlyContribution: amountField(account.monthlyContribution, "zero"),
    annualReturn: percentField(account.annualReturn, "required"),
  };

  const vehicle = account.vehicle.trim();
  if (vehicle) base["vehicle"] = vehicle;

  if (account.type === "TFSA") {
    return { ...base, type: "TFSA", retirement: account.retirement };
  }

  return { ...base, type: account.type };
}

function buildCandidate(draft: PlanDraft): {
  readonly candidate: unknown;
  readonly errors: ValidationProblem[];
} {
  const errors: ValidationProblem[] = [];

  const accounts = draft.accounts.flatMap((account, index) => {
    if (!account.type) {
      errors.push({
        path: `accounts.${index}.type`,
        message: "Choose an account type.",
      });
      return [];
    }
    return [accountCandidate(account)];
  });

  const candidate = {
    schemaVersion: 1,
    updatedAt: draft.updatedAt,
    settings: { currency: "CAD", locale: "en-CA" },
    you: {
      birthDate: draft.identity.birthDate.trim(),
      province: draft.identity.province,
      lifJurisdiction: draft.identity.lifJurisdiction,
      planStartAge: ageField(draft.identity.planStartAge),
      planEndAge: ageField(draft.identity.planEndAge),
      rrspConversionAge: ageField(draft.identity.rrspConversionAge),
      liraConversionAge: ageField(draft.identity.liraConversionAge),
      liraUnlockPercent: percentField(
        draft.identity.liraUnlockPercent,
        "zero",
      ),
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
      cpp: {
        baseAt65: amountField(draft.assumptions.cppBaseAt65, "zero"),
        startAge: ageField(draft.assumptions.cppStartAge),
      },
      oas: {
        baseAt65: amountField(draft.assumptions.oasBaseAt65, "zero"),
        startAge: ageField(draft.assumptions.oasStartAge),
      },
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
  };

  return { candidate, errors };
}

function dedupeProblems(problems: readonly ValidationProblem[]): ValidationProblem[] {
  const seen = new Set<string>();
  const result: ValidationProblem[] = [];
  problems.forEach((problem) => {
    const key = `${problem.path}\u0000${problem.message}`;
    if (seen.has(key)) return;
    seen.add(key);
    result.push(problem);
  });
  return result;
}

function friendlyIssueMessage(
  issue: { readonly code: string; readonly message: string },
  draft: PlanDraft,
  path: string,
): string {
  const label = fieldLabel(path, draft);
  if (issue.code === "invalid_type") {
    return `${label}: enter a valid value.`;
  }
  if (issue.code === "invalid_value") {
    return `${label}: choose a valid option.`;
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
export function evaluateDraft(draft: PlanDraft): FormEvaluation {
  const { candidate, errors: buildErrors } = buildCandidate(draft);
  const parsed = scenarioSchema.safeParse(candidate);

  if (!parsed.success) {
    const schemaErrors = parsed.error.issues.map((issue) => {
      const path = issue.path.map(String).join(".");
      return {
        path,
        message: friendlyIssueMessage(issue, draft, path),
      };
    });

    return {
      scenario: null,
      errors: dedupeProblems([...buildErrors, ...schemaErrors]),
      warnings: [],
    };
  }

  const validation = validateScenario(parsed.data);
  const errors = dedupeProblems([
    ...buildErrors,
    ...(validation.ok ? [] : validation.errors),
  ]);

  return {
    scenario: errors.length === 0 ? parsed.data : null,
    errors,
    warnings: validation.warnings,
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
      : "The saved draft is not readable.",
  };
}

const FIELD_LABELS: Readonly<Record<string, string>> = {
  "you.birthDate": "Birth date",
  "you.province": "Province",
  "you.lifJurisdiction": "LIF jurisdiction",
  "you.planStartAge": "Retirement age",
  "you.planEndAge": "Plan end age",
  "you.rrspConversionAge": "RRSP conversion age",
  "you.liraConversionAge": "LIRA conversion age",
  "you.liraUnlockPercent": "LIRA unlock percentage",
  "assumptions.inflationRate": "Inflation rate",
  "assumptions.horizon.length": "Horizon length",
  "assumptions.horizon.unit": "Horizon unit",
  "assumptions.desiredAfterTaxIncome": "Desired after-tax income",
  "assumptions.cpp.baseAt65": "CPP/QPP at 65",
  "assumptions.cpp.startAge": "CPP/QPP start age",
  "assumptions.oas.baseAt65": "OAS at 65",
  "assumptions.oas.startAge": "OAS start age",
  "debts.strategy": "Debt strategy",
  "debts.monthlyTopUp": "Monthly debt top-up",
  "debts.rollover.account": "Rollover target",
  "debts.rollover.vehicle": "Rollover vehicle",
  "settings.currency": "Currency",
  "settings.locale": "Locale",
};

const ACCOUNT_FIELD_LABELS: Readonly<Record<string, string>> = {
  type: "Account type",
  name: "Account name",
  vehicle: "Vehicle",
  startBalance: "Starting balance",
  monthlyContribution: "Monthly contribution",
  annualReturn: "Annual return",
  retirement: "Retirement intent",
};

const LOAN_FIELD_LABELS: Readonly<Record<string, string>> = {
  name: "Loan name",
  balance: "Balance",
  minPayment: "Minimum payment",
  rate: "Interest rate",
};

const LUMP_FIELD_LABELS: Readonly<Record<string, string>> = {
  date: "Lump-sum date",
  amount: "Lump-sum amount",
  target: "Lump-sum target",
};

const PENSION_FIELD_LABELS: Readonly<Record<string, string>> = {
  name: "Pension name",
  startAge: "Pension start age",
  annualBenefit: "Annual benefit",
  bridgeTo65: "Bridge to 65",
  indexingShare: "Indexing share",
};

const EVENT_FIELD_LABELS: Readonly<Record<string, string>> = {
  date: "Event date",
  amount: "Event amount",
  account: "Event account",
};

export function fieldLabel(path: string, draft: PlanDraft): string {
  const fixed = FIELD_LABELS[path];
  if (fixed) return fixed;

  const accountMatch = /^accounts\.(\d+)\.(\w+)$/.exec(path);
  if (accountMatch) {
    const index = Number(accountMatch[1]);
    const account = draft.accounts[index];
    const name = account?.name.trim() || `Account ${index + 1}`;
    return `${name} · ${ACCOUNT_FIELD_LABELS[accountMatch[2] ?? ""] ?? "Field"}`;
  }

  const loanMatch = /^debts\.loans\.(\d+)\.(\w+)$/.exec(path);
  if (loanMatch) {
    const index = Number(loanMatch[1]);
    const loan = draft.debts.loans[index];
    const name = loan?.name.trim() || `Loan ${index + 1}`;
    return `${name} · ${LOAN_FIELD_LABELS[loanMatch[2] ?? ""] ?? "Field"}`;
  }

  const lumpMatch = /^debts\.lumpSums\.(\d+)\.(\w+)$/.exec(path);
  if (lumpMatch) {
    return `Lump sum ${Number(lumpMatch[1]) + 1} · ${
      LUMP_FIELD_LABELS[lumpMatch[2] ?? ""] ?? "Field"
    }`;
  }

  const pensionMatch = /^pensions\.(\d+)\.(\w+)$/.exec(path);
  if (pensionMatch) {
    const index = Number(pensionMatch[1]);
    const pension = draft.pensions[index];
    const name = pension?.name.trim() || `Pension ${index + 1}`;
    return `${name} · ${PENSION_FIELD_LABELS[pensionMatch[2] ?? ""] ?? "Field"}`;
  }

  const eventMatch = /^events\.(\d+)\.(\w+)$/.exec(path);
  if (eventMatch) {
    return `Event ${Number(eventMatch[1]) + 1} · ${
      EVENT_FIELD_LABELS[eventMatch[2] ?? ""] ?? "Field"
    }`;
  }

  const accountItem = /^accounts\.(\d+)$/.exec(path);
  if (accountItem) {
    return `Account ${Number(accountItem[1]) + 1}`;
  }

  const loanItem = /^debts\.loans\.(\d+)$/.exec(path);
  if (loanItem) {
    return `Loan ${Number(loanItem[1]) + 1}`;
  }

  return path || "Plan";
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
  | "events";

export function sectionForPath(path: string): FormSectionId {
  if (path.startsWith("you.")) return "identity";
  if (path.startsWith("assumptions.")) return "assumptions";
  if (path.startsWith("accounts.")) return "accounts";
  if (path.startsWith("debts.")) return "debts";
  if (path.startsWith("pensions.")) return "pensions";
  if (path.startsWith("events.")) return "events";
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
    annualReturn: "",
    retirement: true,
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

export function removeAccountFromDraft(
  draft: PlanDraft,
  accountId: string,
): {
  readonly draft: PlanDraft;
  readonly removedEvents: number;
  readonly rolloverReset: boolean;
} {
  const events = draft.events.filter((event) => event.account !== accountId);
  const rolloverReset = draft.debts.rollover.account === accountId;

  return {
    draft: {
      ...draft,
      accounts: draft.accounts.filter((account) => account.id !== accountId),
      events,
      debts: {
        ...draft.debts,
        rollover: rolloverReset
          ? { ...draft.debts.rollover, account: "Proportional" }
          : draft.debts.rollover,
      },
    },
    removedEvents: draft.events.length - events.length,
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
