import { CPP_QPP_MAX_2026, OAS_MAX_2026 } from "../model/tax-config";
import type { ProvinceCode, Scenario } from "./scenario";

export const DEFAULT_SETTINGS = {
  currency: "CAD",
} as const;

export const DEFAULT_ASSUMPTIONS = {
  inflationRate: 0.021,
  horizon: { length: 25, unit: "Years" },
  desiredAfterTaxIncome: 0,
  desiredIncomeUnit: "Annual",
} as const;

export const DEFAULT_PERSON = {
  id: "person_1",
  planStartAge: 65,
  planEndAge: 95,
  rrspConversionAge: 71,
  liraConversionAge: 71,
  liraUnlockPercent: 0,
  cpp: {
    baseAt65: CPP_QPP_MAX_2026.annual,
    unit: "Annual",
    startAge: 65,
  },
  oas: { baseAt65: OAS_MAX_2026.annual, unit: "Annual", startAge: 65 },
  cppDisability: null,
} as const;

export const EMPTY_DEBTS = {
  loans: [],
  strategy: "Avalanche",
  topUpAmount: 0,
  topUpFrequency: "Monthly",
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
    schemaVersion: 8,
    updatedAt: identity.updatedAt,
    settings: { ...DEFAULT_SETTINGS },
    household: {
      province: identity.province,
      pensionSplit: null,
      survivor: null,
      persons: [
        {
          ...DEFAULT_PERSON,
          birthDate: identity.birthDate,
          lifJurisdiction: identity.lifJurisdiction,
          cpp: { ...DEFAULT_PERSON.cpp },
          oas: { ...DEFAULT_PERSON.oas },
        },
      ],
    },
    assumptions: {
      ...DEFAULT_ASSUMPTIONS,
      horizon: { ...DEFAULT_ASSUMPTIONS.horizon },
    },
    accounts: [],
    debts: {
      ...EMPTY_DEBTS,
      loans: [],
      rollover: { ...EMPTY_DEBTS.rollover },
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
