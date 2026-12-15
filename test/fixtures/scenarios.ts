import {
  accountAllowsContributions,
  accountSchema,
  scenarioSchema,
  type Account,
  type Debts,
  type Loan,
  type PaymentLoan,
  type Pension,
  type Person,
  type Scenario,
  type OneOffExpense,
  type ScenarioEvent,
  type ScenarioHomePurchase,
  type ScenarioTransfer,
  type ProvincialDisabilitySupport,
} from "../../src/schema/scenario";
import { createEmptyScenario } from "../../src/schema/defaults";
import { parseScenarioText } from "../../src/io/json";
import nonMonthlyFixture from "./non-monthly.json";
import { buildDebtModel, type DebtModel } from "../../src/model/debt";
import { buildDrawdown, type DrawdownResult } from "../../src/model/drawdown";
import {
  buildProjection,
  type ProjectionResult,
} from "../../src/model/projection";
import { buildTimeline, type TimelineResult } from "../../src/model/timeline";

export const TODAY = "2026-01-15";

const IDENTITY = {
  updatedAt: "2026-12-04T12:00:00-05:00",
  birthDate: "1970-06-15",
  province: "ON" as const,
  lifJurisdiction: "ON" as const,
};

export type ScenarioOptions = {
  birthDate?: string;
  province?: Scenario["household"]["province"];
  lifJurisdiction?: Scenario["household"]["persons"][number]["lifJurisdiction"];
  planStartAge?: number;
  planEndAge?: number;
  rrspConversionAge?: number;
  liraConversionAge?: number;
  liraUnlockPercent?: number;
  horizon?: Scenario["assumptions"]["horizon"];
  desiredAfterTaxIncome?: number;
  desiredIncomeUnit?: Scenario["assumptions"]["desiredIncomeUnit"];
  inflationRate?: number;
  cpp?: Partial<Scenario["household"]["persons"][number]["cpp"]>;
  oas?: Partial<Scenario["household"]["persons"][number]["oas"]>;
  cppDisability?: Scenario["household"]["persons"][number]["cppDisability"];
  accounts?: Account[];
  debts?: Partial<Debts>;
  pensions?: Pension[];
  provincialDisabilitySupports?: Scenario["provincialDisabilitySupports"];
  events?: ScenarioEvent[];
  oneOffExpenses?: OneOffExpense[];
  homePurchases?: ScenarioHomePurchase[];
  transfers?: ScenarioTransfer[];
};

export function baseScenario(options: ScenarioOptions = {}): Scenario {
  const base = createEmptyScenario({
    updatedAt: IDENTITY.updatedAt,
    birthDate: options.birthDate ?? IDENTITY.birthDate,
    province: options.province ?? IDENTITY.province,
    lifJurisdiction: IDENTITY.lifJurisdiction,
  });

  const basePerson = base.household.persons[0];
  if (!basePerson) throw new Error("base scenario has no person");
  return {
    ...base,
    household: {
      ...base.household,
      persons: [
        {
          ...basePerson,
          lifJurisdiction:
            options.lifJurisdiction ?? basePerson.lifJurisdiction,
          planStartAge: options.planStartAge ?? 65,
          planEndAge: options.planEndAge ?? 95,
          rrspConversionAge: options.rrspConversionAge ?? 71,
          liraConversionAge: options.liraConversionAge ?? 71,
          liraUnlockPercent: options.liraUnlockPercent ?? 0,
          cpp: {
            baseAt65: 0,
            unit: "Annual" as const,
            startAge: 65,
            ...options.cpp,
          },
          oas: {
            baseAt65: 0,
            unit: "Annual" as const,
            startAge: 65,
            ...options.oas,
          },
          cppDisability: options.cppDisability ?? null,
        },
      ],
    },
    assumptions: {
      ...base.assumptions,
      horizon: options.horizon ?? { length: 25, unit: "Years" },
      desiredAfterTaxIncome: options.desiredAfterTaxIncome ?? 0,
      desiredIncomeUnit: options.desiredIncomeUnit ?? "Annual",
      inflationRate: options.inflationRate ?? 0.021,
    },
    accounts: options.accounts ?? [],
    debts: {
      ...base.debts,
      ...options.debts,
      rollover: {
        ...base.debts.rollover,
        ...(options.debts?.rollover ?? {}),
      },
    },
    pensions: options.pensions ?? [],
    provincialDisabilitySupports: options.provincialDisabilitySupports ?? [],
    events: options.events ?? [],
    oneOffExpenses: options.oneOffExpenses ?? [],
    homePurchases: options.homePurchases ?? [],
    transfers: options.transfers ?? [],
  };
}

export function account(
  id: string,
  type: Account["type"],
  overrides: Partial<Account> = {},
): Account {
  const base: Record<string, unknown> = {
    id,
    owner: "person_1",
    name: `Account ${id}`,
    vehicle: "VEQT",
    startBalance: 100000,
    contributionAmount: 0,
    contributionFrequency: "Monthly",
    annualReturn: 0.05,
    type,
    ...overrides,
  };
  if (type === "TFSA" && base["retirement"] === undefined) {
    base["retirement"] = true;
  }
  if (type === "DC") {
    base["employerContributionAmount"] ??= 0;
    base["conversion"] ??= "LIF";
  }
  if (type === "RDSP") {
    base["startingContributionBasis"] ??= 0;
    base["annualGrantAmount"] ??= 0;
    base["annualBondAmount"] ??= 0;
  }
  if (!accountAllowsContributions(type)) {
    delete base["contributionAmount"];
    delete base["contributionFrequency"];
  }
  return accountSchema.parse(base);
}

export function loan(id: string, overrides: Partial<PaymentLoan> = {}): Loan {
  return {
    id,
    name: `Loan ${id}`,
    balance: 1000,
    paymentMode: "Payment",
    paymentAmount: 100,
    paymentFrequency: "Monthly",
    rate: 0,
    recycleFreedPayment: true,
    ...overrides,
  };
}

export function pension(id: string, overrides: Partial<Pension> = {}): Pension {
  return {
    id,
    owner: "person_1",
    name: `Pension ${id}`,
    startAge: 65,
    benefitAmount: 30000,
    benefitUnit: "Annual",
    bridgeTo65: 0,
    indexingShare: 1,
    survivorPercent: 1,
    ...overrides,
  };
}

export function provincialSupport(
  id: string,
  overrides: Partial<ProvincialDisabilitySupport> = {},
): ProvincialDisabilitySupport {
  return {
    id,
    owner: "person_1",
    name: "Provincial disability support",
    benefitAmount: 1200,
    benefitUnit: "Monthly",
    startAge: 65,
    endAge: 95,
    indexingShare: 0,
    ...overrides,
  };
}

export function event(
  id: string,
  date: string,
  amount: number,
  accountId: string,
): ScenarioEvent {
  return { id, date, amount, account: accountId };
}

export type HouseholdScenarioOptions = ScenarioOptions & {
  partner?: Partial<Person>;
  survivor?: NonNullable<Scenario["household"]["survivor"]>;
  pensionSplit?: Scenario["household"]["pensionSplit"];
};

/**
 * One schema-valid household scenario with a primary person and a partner.
 * The default partner shares the primary birth date but has an earlier plan
 * end, so the survivor transition is exercised unless a test overrides it.
 */
export function householdScenario(
  options: HouseholdScenarioOptions = {},
): Scenario {
  const base = baseScenario(options);
  const primary = base.household.persons[0];
  if (!primary) throw new Error("base scenario has no person");
  const partner = person("person_2", {
    birthDate: primary.birthDate,
    planStartAge: 65,
    planEndAge: 92,
    ...options.partner,
  });
  return validatedScenario({
    ...base,
    household: {
      ...base.household,
      persons: [primary, partner],
      survivor:
        options.survivor ?? {
          spendingPercent: 0.7,
          cppSurvivorPercent: 0.6,
        },
      pensionSplit: options.pensionSplit ?? null,
    },
  });
}

export function person(
  id: string,
  overrides: Partial<Person> = {},
): Person {
  return {
    id,
    birthDate: "1970-06-15",
    lifJurisdiction: "ON",
    planStartAge: 65,
    planEndAge: 95,
    rrspConversionAge: 71,
    liraConversionAge: 71,
    liraUnlockPercent: 0,
    cpp: { baseAt65: 0, unit: "Annual" as const, startAge: 65 },
    oas: { baseAt65: 0, unit: "Annual" as const, startAge: 65 },
    cppDisability: null,
    ...overrides,
  };
}

export function validatedScenario(input: Scenario): Scenario {
  return scenarioSchema.parse(input);
}

export type BuiltModel = {
  debt: DebtModel;
  projection: ProjectionResult;
  drawdown: DrawdownResult;
  timeline: TimelineResult;
};

export function buildModel(
  scenario: Scenario,
  today: string = TODAY,
): BuiltModel {
  const debt = buildDebtModel(scenario, today);
  const projection = buildProjection(scenario, today, debt.rollover.projection);
  const drawdown = buildDrawdown(scenario, today, projection);
  const timeline = buildTimeline({ scenario, projection, drawdown, debt });
  return { debt, projection, drawdown, timeline };
}

/**
 * One scenario that exercises every output family: all six account types, a
 * split LIRA, a retirement and a non-retirement TFSA, a DB pension, government
 * benefits, a loan, a lump-sum event, and a rollover.
 */
export function comprehensiveScenario(): Scenario {
  return baseScenario({
    planStartAge: 65,
    planEndAge: 72,
    liraConversionAge: 65,
    liraUnlockPercent: 0.5,
    desiredAfterTaxIncome: 90000,
    cpp: { baseAt65: 1200, unit: "Annual" as const, startAge: 65 },
    oas: { baseAt65: 700, unit: "Annual" as const, startAge: 65 },
    accounts: [
      account("a_rrsp", "RRSP", {
        startBalance: 300000,
        contributionAmount: 500,
        contributionFrequency: "Monthly",
      }),
      account("a_rrif", "RRIF", {
        startBalance: 200000,
        contributionAmount: 100,
        contributionFrequency: "Monthly",
      }),
      account("a_lira", "LIRA", {
        startBalance: 150000,
        contributionAmount: 100,
        contributionFrequency: "Monthly",
      }),
      account("a_lif", "LIF", {
        startBalance: 120000,
        contributionAmount: 100,
        contributionFrequency: "Monthly",
      }),
      account("a_tfsa", "TFSA", {
        startBalance: 80000,
        contributionAmount: 100,
        contributionFrequency: "Monthly",
      }),
      account("a_tfsa_house", "TFSA", {
        startBalance: 40000,
        contributionAmount: 100,
        contributionFrequency: "Monthly",
        retirement: false,
      }),
      account("a_nonreg", "Non-Registered", {
        startBalance: 60000,
        contributionAmount: 100,
        contributionFrequency: "Monthly",
      }),
    ],
    pensions: [
      pension("p_db", {
        startAge: 60,
        benefitAmount: 24000,
        benefitUnit: "Annual",
        bridgeTo65: 6000,
        indexingShare: 0.5,
      }),
    ],
    events: [event("e_1", "2028-06", 10000, "a_rrsp")],
    debts: {
      strategy: "Avalanche",
      topUpAmount: 300,
      topUpFrequency: "Monthly",
      loans: [
        loan("l_1", { balance: 12000, paymentAmount: 250, rate: 0.18 }),
        loan("l_2", { balance: 4000, paymentAmount: 100, rate: 0.05 }),
      ],
      rollover: { enabled: true, account: "Proportional", vehicle: "Any" },
    },
  });
}

/**
 * Test-only non-monthly fixture. It is not a gallery sample: it exists to
 * exercise bi-weekly loan and top-up cadences, a bi-weekly DC salary, mixed
 * income entry units, and the debt table's secondary line.
 */
export function nonMonthlyScenario(): Scenario {
  const parsed = parseScenarioText(JSON.stringify(nonMonthlyFixture));
  if (!parsed.ok) {
    throw new Error(
      `The non-monthly fixture is invalid: ${parsed.message} ${JSON.stringify(parsed.problems)}`,
    );
  }
  return parsed.scenario;
}
