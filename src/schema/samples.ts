import { scenarioSchema, type Scenario } from "./scenario";

export type SampleScenario = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly scenario: Scenario;
};

const UPDATED_AT = "2026-12-03T15:04:05-05:00";

/**
 * Gallery samples are synthetic starting points, not regression fixtures. Every
 * entry is parsed through the canonical schema at module load so a bad sample
 * fails immediately. The model is single-person in v1: there are no couples,
 * joint accounts, or second birthdates to model.
 */
export const SAMPLE_SCENARIOS: readonly SampleScenario[] = [
  {
    id: "public-sector-pension",
    name: "Public-sector pension",
    description:
      "A defined-benefit pension, registered savings, a locked-in plan, and two debts that clear in different orders.",
    scenario: scenarioSchema.parse({
      schemaVersion: 3,
      updatedAt: UPDATED_AT,
      settings: { currency: "CAD" },
      you: {
        birthDate: "1976-06-15",
        province: "ON",
        lifJurisdiction: "ON",
        planStartAge: 64,
        planEndAge: 92,
        rrspConversionAge: 71,
        liraConversionAge: 71,
        liraUnlockPercent: 0.5,
      },
      assumptions: {
        inflationRate: 0.021,
        horizon: { length: 25, unit: "Years" },
        desiredAfterTaxIncome: 78000,
        cpp: { baseAt65: 14800, startAge: 65 },
        oas: { baseAt65: 8900, startAge: 65 },
      },
      accounts: [
        {
          id: "a_rrsp",
          name: "Personal RRSP",
          type: "RRSP",
          vehicle: "VEQT",
          startBalance: 420000,
          monthlyContribution: 900,
          annualReturn: 0.065,
        },
        {
          id: "a_tfsa",
          name: "Family TFSA",
          type: "TFSA",
          retirement: true,
          vehicle: "VGRO",
          startBalance: 135000,
          monthlyContribution: 500,
          annualReturn: 0.06,
        },
        {
          id: "a_lira",
          name: "Former employer LIRA",
          type: "LIRA",
          vehicle: "Balanced",
          startBalance: 180000,
          monthlyContribution: 0,
          annualReturn: 0.05,
        },
      ],
      debts: {
        loans: [
          {
            id: "l_visa",
            name: "Visa",
            balance: 15000,
            minPayment: 300,
            rate: 0.1999,
          },
          {
            id: "l_car",
            name: "Car loan",
            balance: 9500,
            minPayment: 260,
            rate: 0.0699,
          },
        ],
        strategy: "Avalanche",
        monthlyTopUp: 600,
        rollover: { enabled: true, account: "Proportional", vehicle: "Any" },
        lumpSums: [],
      },
      pensions: [
        {
          id: "p_teachers",
          name: "Teachers' Pension",
          startAge: 60,
          annualBenefit: 42000,
          bridgeTo65: 8000,
          indexingShare: 1,
        },
      ],
      events: [
        {
          id: "e_inheritance",
          date: "2029-06",
          amount: 25000,
          account: "a_rrsp",
        },
      ],
      transfers: [],
      homePurchases: [],
    }),
  },
  {
    id: "renter-car-loan",
    name: "Single renter with a car loan",
    description:
      "A modest portfolio, regular contributions, and a car loan to clear before retirement.",
    scenario: scenarioSchema.parse({
      schemaVersion: 3,
      updatedAt: UPDATED_AT,
      settings: { currency: "CAD" },
      you: {
        birthDate: "1982-04-12",
        province: "BC",
        lifJurisdiction: "BC",
        planStartAge: 65,
        planEndAge: 90,
        rrspConversionAge: 71,
        liraConversionAge: 71,
        liraUnlockPercent: 0,
      },
      assumptions: {
        inflationRate: 0.021,
        horizon: { length: 25, unit: "Years" },
        desiredAfterTaxIncome: 54000,
        cpp: { baseAt65: 13200, startAge: 67 },
        oas: { baseAt65: 8200, startAge: 65 },
      },
      accounts: [
        {
          id: "a_rrsp",
          name: "Workplace RRSP",
          type: "RRSP",
          vehicle: "VGRO",
          startBalance: 95000,
          monthlyContribution: 700,
          annualReturn: 0.06,
        },
        {
          id: "a_tfsa",
          name: "Retirement TFSA",
          type: "TFSA",
          retirement: true,
          vehicle: "XGRO",
          startBalance: 42000,
          monthlyContribution: 350,
          annualReturn: 0.055,
        },
        {
          id: "a_nonreg",
          name: "Taxable index fund",
          type: "Non-Registered",
          vehicle: "XEQT",
          startBalance: 18000,
          monthlyContribution: 0,
          annualReturn: 0.045,
        },
      ],
      debts: {
        loans: [
          {
            id: "l_car",
            name: "Car loan",
            balance: 19000,
            minPayment: 480,
            rate: 0.0699,
          },
        ],
        strategy: "Avalanche",
        monthlyTopUp: 150,
        rollover: { enabled: true, account: "Proportional", vehicle: "Any" },
        lumpSums: [],
      },
      pensions: [],
      events: [],
      transfers: [],
      homePurchases: [],
    }),
  },
  {
    id: "debt-payoff-only",
    name: "Debt payoff only",
    description:
      "No investments or pension — a high-rate credit card and a low-balance car loan that clear in different orders.",
    scenario: scenarioSchema.parse({
      schemaVersion: 3,
      updatedAt: UPDATED_AT,
      settings: { currency: "CAD" },
      you: {
        birthDate: "1988-11-02",
        province: "ON",
        lifJurisdiction: "ON",
        planStartAge: 65,
        planEndAge: 90,
        rrspConversionAge: 71,
        liraConversionAge: 71,
        liraUnlockPercent: 0,
      },
      assumptions: {
        inflationRate: 0.021,
        horizon: { length: 10, unit: "Years" },
        desiredAfterTaxIncome: 0,
        cpp: { baseAt65: 0, startAge: 65 },
        oas: { baseAt65: 0, startAge: 65 },
      },
      accounts: [],
      debts: {
        loans: [
          {
            id: "l_credit",
            name: "Credit card",
            balance: 12000,
            minPayment: 300,
            rate: 0.1999,
          },
          {
            id: "l_car",
            name: "Car loan",
            balance: 6000,
            minPayment: 180,
            rate: 0.0699,
          },
        ],
        strategy: "Avalanche",
        monthlyTopUp: 300,
        rollover: { enabled: false, account: "Proportional", vehicle: "Any" },
        lumpSums: [],
      },
      pensions: [],
      events: [],
      transfers: [],
      homePurchases: [],
    }),
  },
  {
    id: "late-starter",
    name: "Late starter, catch-up saver",
    description:
      "Starts in their early fifties with a small RRSP, a high monthly contribution, and no debt.",
    scenario: scenarioSchema.parse({
      schemaVersion: 3,
      updatedAt: UPDATED_AT,
      settings: { currency: "CAD" },
      you: {
        birthDate: "1974-09-03",
        province: "AB",
        lifJurisdiction: "AB",
        planStartAge: 66,
        planEndAge: 92,
        rrspConversionAge: 71,
        liraConversionAge: 71,
        liraUnlockPercent: 0,
      },
      assumptions: {
        inflationRate: 0.021,
        horizon: { length: 20, unit: "Years" },
        desiredAfterTaxIncome: 52000,
        cpp: { baseAt65: 12400, startAge: 70 },
        oas: { baseAt65: 7600, startAge: 70 },
      },
      accounts: [
        {
          id: "a_rrsp",
          name: "Catch-up RRSP",
          type: "RRSP",
          vehicle: "VEQT",
          startBalance: 65000,
          monthlyContribution: 1800,
          annualReturn: 0.065,
        },
        {
          id: "a_tfsa",
          name: "Catch-up TFSA",
          type: "TFSA",
          retirement: true,
          vehicle: "VGRO",
          startBalance: 12000,
          monthlyContribution: 700,
          annualReturn: 0.055,
        },
      ],
      debts: {
        loans: [],
        strategy: "Avalanche",
        monthlyTopUp: 0,
        rollover: { enabled: false, account: "Proportional", vehicle: "Any" },
        lumpSums: [],
      },
      pensions: [],
      events: [],
      transfers: [],
      homePurchases: [],
    }),
  },
  {
    id: "lira-job-change",
    name: "LIRA across a job change",
    description:
      "A locked-in pension from a former employer, a new RRSP, and a small TFSA.",
    scenario: scenarioSchema.parse({
      schemaVersion: 3,
      updatedAt: UPDATED_AT,
      settings: { currency: "CAD" },
      you: {
        birthDate: "1970-02-20",
        province: "ON",
        lifJurisdiction: "FED",
        planStartAge: 62,
        planEndAge: 94,
        rrspConversionAge: 71,
        liraConversionAge: 71,
        liraUnlockPercent: 0.25,
      },
      assumptions: {
        inflationRate: 0.021,
        horizon: { length: 25, unit: "Years" },
        desiredAfterTaxIncome: 70000,
        cpp: { baseAt65: 14800, startAge: 65 },
        oas: { baseAt65: 8900, startAge: 65 },
      },
      accounts: [
        {
          id: "a_lira",
          name: "Former employer LIRA",
          type: "LIRA",
          vehicle: "Balanced",
          startBalance: 210000,
          monthlyContribution: 0,
          annualReturn: 0.052,
        },
        {
          id: "a_rrsp",
          name: "Current RRSP",
          type: "RRSP",
          vehicle: "VGRO",
          startBalance: 140000,
          monthlyContribution: 900,
          annualReturn: 0.062,
        },
        {
          id: "a_tfsa",
          name: "Family TFSA",
          type: "TFSA",
          retirement: true,
          vehicle: "VGRO",
          startBalance: 60000,
          monthlyContribution: 400,
          annualReturn: 0.055,
        },
      ],
      debts: {
        loans: [],
        strategy: "Avalanche",
        monthlyTopUp: 0,
        rollover: { enabled: false, account: "Proportional", vehicle: "Any" },
        lumpSums: [],
      },
      pensions: [],
      events: [],
      transfers: [],
      homePurchases: [],
    }),
  },
  {
    id: "retiring-with-mortgage",
    name: "Retiring with a mortgage",
    description:
      "A mortgage still being paid after retirement, so the target is higher until it clears.",
    scenario: scenarioSchema.parse({
      schemaVersion: 3,
      updatedAt: UPDATED_AT,
      settings: { currency: "CAD" },
      you: {
        birthDate: "1964-06-15",
        province: "ON",
        lifJurisdiction: "ON",
        planStartAge: 65,
        planEndAge: 90,
        rrspConversionAge: 71,
        liraConversionAge: 71,
        liraUnlockPercent: 0,
      },
      assumptions: {
        inflationRate: 0.021,
        horizon: { length: 25, unit: "Years" },
        desiredAfterTaxIncome: 58000,
        cpp: { baseAt65: 14000, startAge: 65 },
        oas: { baseAt65: 8500, startAge: 65 },
      },
      accounts: [
        {
          id: "a_rrsp",
          name: "Workplace RRSP",
          type: "RRSP",
          vehicle: "VGRO",
          startBalance: 780000,
          monthlyContribution: 900,
          annualReturn: 0.055,
        },
        {
          id: "a_tfsa",
          name: "Family TFSA",
          type: "TFSA",
          retirement: true,
          vehicle: "XGRO",
          startBalance: 220000,
          monthlyContribution: 400,
          annualReturn: 0.05,
        },
      ],
      debts: {
        loans: [
          {
            id: "l_mortgage",
            name: "Mortgage",
            balance: 180000,
            minPayment: 1050,
            rate: 0.045,
          },
        ],
        strategy: "Avalanche",
        monthlyTopUp: 350,
        rollover: { enabled: false, account: "Proportional", vehicle: "Any" },
        lumpSums: [],
      },
      pensions: [],
      events: [],
      transfers: [],
      homePurchases: [],
    }),
  },
  {
    id: "already-retired",
    name: "Already retired",
    description:
      "A RRIF, CPP, and OAS already in force, with drawdown starting from today's balances.",
    scenario: scenarioSchema.parse({
      schemaVersion: 3,
      updatedAt: UPDATED_AT,
      settings: { currency: "CAD" },
      you: {
        birthDate: "1948-03-10",
        province: "ON",
        lifJurisdiction: "ON",
        planStartAge: 65,
        planEndAge: 95,
        rrspConversionAge: 71,
        liraConversionAge: 71,
        liraUnlockPercent: 0,
      },
      assumptions: {
        inflationRate: 0.021,
        horizon: { length: 25, unit: "Years" },
        desiredAfterTaxIncome: 62000,
        cpp: { baseAt65: 14200, startAge: 65 },
        oas: { baseAt65: 8600, startAge: 65 },
      },
      accounts: [
        {
          id: "a_rrif",
          name: "RRIF",
          type: "RRIF",
          vehicle: "Balanced",
          startBalance: 480000,
          monthlyContribution: 0,
          annualReturn: 0.045,
        },
        {
          id: "a_tfsa",
          name: "TFSA",
          type: "TFSA",
          retirement: true,
          vehicle: "VGRO",
          startBalance: 90000,
          monthlyContribution: 0,
          annualReturn: 0.05,
        },
      ],
      debts: {
        loans: [],
        strategy: "Avalanche",
        monthlyTopUp: 0,
        rollover: { enabled: false, account: "Proportional", vehicle: "Any" },
        lumpSums: [],
      },
      pensions: [],
      events: [],
      transfers: [],
      homePurchases: [],
    }),
  },
  {
    id: "first-home-purchase",
    name: "First home purchase",
    description:
      "An FHSA and an RRSP Home Buyers' Plan withdrawal fund a first home, with a small FHSA rollover and a 15-year HBP repayment schedule.",
    scenario: scenarioSchema.parse({
      schemaVersion: 3,
      updatedAt: UPDATED_AT,
      settings: { currency: "CAD" },
      you: {
        birthDate: "1992-04-10",
        province: "ON",
        lifJurisdiction: "ON",
        planStartAge: 65,
        planEndAge: 90,
        rrspConversionAge: 71,
        liraConversionAge: 71,
        liraUnlockPercent: 0,
      },
      assumptions: {
        inflationRate: 0.021,
        horizon: { length: 25, unit: "Years" },
        desiredAfterTaxIncome: 55000,
        cpp: { baseAt65: 14200, startAge: 65 },
        oas: { baseAt65: 8600, startAge: 65 },
      },
      accounts: [
        {
          id: "a_rrsp",
          name: "Workplace RRSP",
          type: "RRSP",
          vehicle: "VEQT",
          startBalance: 120000,
          monthlyContribution: 700,
          annualReturn: 0.06,
        },
        {
          id: "a_fhsa",
          name: "First-home FHSA",
          type: "FHSA",
          openedOn: "2023-06",
          vehicle: "Cash/GIC",
          startBalance: 45000,
          monthlyContribution: 0,
          annualReturn: 0,
        },
        {
          id: "a_tfsa",
          name: "Emergency TFSA",
          type: "TFSA",
          retirement: true,
          vehicle: "VGRO",
          startBalance: 18000,
          monthlyContribution: 150,
          annualReturn: 0.05,
        },
      ],
      debts: {
        loans: [],
        strategy: "Avalanche",
        monthlyTopUp: 0,
        rollover: { enabled: false, account: "Proportional", vehicle: "Any" },
        lumpSums: [],
      },
      pensions: [],
      events: [],
      transfers: [
        {
          id: "t_fhsa_to_rrsp",
          date: "2027-02",
          fromAccount: "a_fhsa",
          toAccount: "a_rrsp",
          amount: 5000,
        },
      ],
      homePurchases: [
        {
          id: "h_hbp",
          date: "2027-05",
          program: "HBP",
          account: "a_rrsp",
          amount: 35000,
          repayment: { mode: "minimum" },
        },
        {
          id: "h_fhsa",
          date: "2027-05",
          program: "FHSA",
          account: "a_fhsa",
          amount: 40000,
        },
      ],
    }),
  },
];

/**
 * The first gallery entry is also the long-standing default sample. Keep these
 * exports while the form and results tests still use a single scenario.
 */
export const DEFAULT_SAMPLE_ID = "public-sector-pension";

export function sampleById(
  id: string | null | undefined,
): SampleScenario | null {
  return SAMPLE_SCENARIOS.find((sample) => sample.id === id) ?? null;
}

export const SAMPLE_SCENARIO = SAMPLE_SCENARIOS[0]!.scenario;
export const SAMPLE_SCENARIO_NAME = SAMPLE_SCENARIOS[0]!.name;
export const SAMPLE_SCENARIO_DESCRIPTION = SAMPLE_SCENARIOS[0]!.description;
