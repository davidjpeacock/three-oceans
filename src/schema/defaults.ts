import type { ProvinceCode, Scenario } from "./scenario";

export const DEFAULT_SETTINGS = {
  currency: "CAD",
} as const;

export const DEFAULT_ASSUMPTIONS = {
  inflationRate: 0.021,
  horizon: { length: 25, unit: "Years" },
  desiredAfterTaxIncome: 0,
  cpp: { baseAt65: 0, startAge: 65 },
  oas: { baseAt65: 0, startAge: 65 },
} as const;

export const EMPTY_DEBTS = {
  loans: [],
  strategy: "Avalanche",
  monthlyTopUp: 0,
  rollover: { enabled: false, account: "Proportional", vehicle: "Any" },
  lumpSums: [],
} as const;

export type NewScenarioIdentity = {
  updatedAt: string;
  birthDate: string;
  province: ProvinceCode;
  lifJurisdiction: ProvinceCode;
};

/**
 * Create a valid, empty scenario. There is deliberately no default birthdate:
 * a made-up date produces confidently wrong CRA minimums and drawdown ages, so
 * the caller must supply one.
 */
export function createEmptyScenario(identity: NewScenarioIdentity): Scenario {
  return {
    schemaVersion: 6,
    updatedAt: identity.updatedAt,
    settings: { ...DEFAULT_SETTINGS },
    you: {
      birthDate: identity.birthDate,
      province: identity.province,
      lifJurisdiction: identity.lifJurisdiction,
      planStartAge: 65,
      planEndAge: 95,
      rrspConversionAge: 71,
      liraConversionAge: 71,
      liraUnlockPercent: 0,
    },
    assumptions: {
      ...DEFAULT_ASSUMPTIONS,
      horizon: { ...DEFAULT_ASSUMPTIONS.horizon },
      cpp: { ...DEFAULT_ASSUMPTIONS.cpp },
      oas: { ...DEFAULT_ASSUMPTIONS.oas },
    },
    accounts: [],
    debts: {
      ...EMPTY_DEBTS,
      loans: [],
      rollover: { ...EMPTY_DEBTS.rollover },
      lumpSums: [],
    },
    pensions: [],
    events: [],
    oneOffExpenses: [],
    transfers: [],
    homePurchases: [],
  };
}
