import { scenarioSchema, type Scenario } from "./scenario";

/**
 * The Phase 2 sample. It is deliberately synthetic and exercises every surface:
 * registered savings, a LIRA split, a DB pension, two debts, and a lump sum.
 * Phase 3 replaces this single sample with the scenario gallery.
 */
export const SAMPLE_SCENARIO: Scenario = scenarioSchema.parse({
  schemaVersion: 1,
  updatedAt: "2026-12-03T15:04:05-05:00",
  settings: { currency: "CAD", locale: "en-CA" },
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
        balance: 12000,
        minPayment: 250,
        rate: 0.1999,
      },
      {
        id: "l_car",
        name: "Car loan",
        balance: 28000,
        minPayment: 550,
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
});

export const SAMPLE_SCENARIO_NAME = "Canadian Retirement & Debt Wayfinder";
export const SAMPLE_SCENARIO_DESCRIPTION =
  "A public-sector retirement with a defined-benefit pension, registered savings, and two debts.";
