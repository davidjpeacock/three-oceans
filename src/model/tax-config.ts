import type { LifJurisdiction, ProvinceCode } from "../schema/scenario";

export type TaxBracket = readonly [upperThreshold: number, rate: number];

export type SurtaxConfig = {
  readonly tier1Threshold: number;
  readonly tier1Rate: number;
  readonly tier2Threshold: number;
  readonly tier2Rate: number;
};

export type ProvinceTaxConfig = {
  readonly name: string;
  readonly bpa: number;
  readonly creditRate: number;
  readonly brackets: readonly TaxBracket[];
  readonly surtax?: SurtaxConfig;
  readonly hasHealthPremium?: boolean;
  readonly fedAbatementRate?: number;
};

export type FederalTaxConfig = {
  readonly bpaMax: number;
  readonly bpaMin: number;
  readonly bpaPhaseoutStart: number;
  readonly bpaPhaseoutEnd: number;
  readonly creditRate: number;
  /** Federal age amount available from age 65, before the income reduction. */
  readonly ageAmount: number;
  /** Net income above which the age amount is reduced. */
  readonly ageAmountThreshold: number;
  /** Share of net income above the threshold that reduces the age amount. */
  readonly ageAmountReductionRate: number;
  readonly brackets: readonly TaxBracket[];
};

/**
 * 2026 federal and provincial/territorial tax data. Brackets are
 * [upperThreshold, marginalRate] in 2026 CAD. Tax rules are data, not scattered
 * constants; adding a tax year is a data release, not a model rewrite.
 */
const FEDERAL: FederalTaxConfig = {
  bpaMax: 16452,
  bpaMin: 14829,
  bpaPhaseoutStart: 181440,
  bpaPhaseoutEnd: 258482,
  creditRate: 0.14,
  // CRA 2026 TD1 and indexation: $9,208 fully available to $46,432 of net
  // income, reduced by 15% of the excess and claimed at the 14% lowest rate.
  ageAmount: 9208,
  ageAmountThreshold: 46432,
  ageAmountReductionRate: 0.15,
  brackets: [
    [58523, 0.14],
    [117045, 0.205],
    [181440, 0.26],
    [258482, 0.29],
    [Infinity, 0.33],
  ],
};

const PROVINCES: Readonly<Record<ProvinceCode, ProvinceTaxConfig>> = {
  AB: {
    name: "Alberta",
    bpa: 22769,
    creditRate: 0.08,
    brackets: [
      [61200, 0.08],
      [154259, 0.1],
      [185111, 0.12],
      [246813, 0.13],
      [370220, 0.14],
      [Infinity, 0.15],
    ],
  },
  BC: {
    name: "British Columbia",
    bpa: 13216,
    creditRate: 0.056,
    brackets: [
      [50363, 0.056],
      [100728, 0.077],
      [115648, 0.105],
      [140430, 0.1229],
      [190405, 0.147],
      [265545, 0.168],
      [Infinity, 0.205],
    ],
  },
  MB: {
    name: "Manitoba",
    bpa: 15780,
    creditRate: 0.108,
    brackets: [
      [47000, 0.108],
      [100000, 0.1275],
      [Infinity, 0.174],
    ],
  },
  NB: {
    name: "New Brunswick",
    bpa: 13664,
    creditRate: 0.094,
    brackets: [
      [52333, 0.094],
      [104666, 0.14],
      [193861, 0.16],
      [Infinity, 0.195],
    ],
  },
  NL: {
    name: "Newfoundland & Labrador",
    bpa: 13094,
    creditRate: 0.087,
    brackets: [
      [44678, 0.087],
      [89354, 0.145],
      [159528, 0.158],
      [223340, 0.178],
      [285319, 0.198],
      [570638, 0.208],
      [1141275, 0.213],
      [Infinity, 0.218],
    ],
  },
  NS: {
    name: "Nova Scotia",
    bpa: 11932,
    creditRate: 0.0879,
    brackets: [
      [30995, 0.0879],
      [61991, 0.1495],
      [97417, 0.1667],
      [157124, 0.175],
      [Infinity, 0.21],
    ],
  },
  NT: {
    name: "Northwest Territories",
    bpa: 18198,
    creditRate: 0.059,
    brackets: [
      [53003, 0.059],
      [106009, 0.086],
      [172346, 0.122],
      [Infinity, 0.1405],
    ],
  },
  NU: {
    name: "Nunavut",
    bpa: 19659,
    creditRate: 0.04,
    brackets: [
      [55801, 0.04],
      [111602, 0.07],
      [181439, 0.09],
      [Infinity, 0.115],
    ],
  },
  ON: {
    name: "Ontario",
    bpa: 12989,
    creditRate: 0.0505,
    brackets: [
      [53891, 0.0505],
      [107785, 0.0915],
      [150000, 0.1116],
      [220000, 0.1216],
      [Infinity, 0.1316],
    ],
    surtax: {
      tier1Threshold: 5818,
      tier1Rate: 0.2,
      tier2Threshold: 7446,
      tier2Rate: 0.36,
    },
    hasHealthPremium: true,
  },
  PE: {
    name: "Prince Edward Island",
    bpa: 15000,
    creditRate: 0.095,
    brackets: [
      [33928, 0.095],
      [65820, 0.1347],
      [106890, 0.166],
      [142520, 0.1762],
      [200000, 0.19],
      [Infinity, 0.2],
    ],
  },
  QC: {
    name: "Quebec",
    bpa: 18952,
    creditRate: 0.14,
    fedAbatementRate: 0.165,
    brackets: [
      [54345, 0.14],
      [108680, 0.19],
      [132245, 0.24],
      [Infinity, 0.2575],
    ],
  },
  SK: {
    name: "Saskatchewan",
    bpa: 20381,
    creditRate: 0.105,
    brackets: [
      [54532, 0.105],
      [155805, 0.125],
      [Infinity, 0.145],
    ],
  },
  YT: {
    name: "Yukon",
    bpa: 16452,
    creditRate: 0.064,
    brackets: [
      [58523, 0.064],
      [117045, 0.09],
      [181440, 0.109],
      [500000, 0.128],
      [Infinity, 0.15],
    ],
  },
};

export const TAX_CONFIG_2026 = {
  year: 2026,
  /** Bump when the rule set changes within the same tax year. */
  ruleVersion: "2026.1",
  FEDERAL,
  PROVINCES,
} as const;

/**
 * 2026 OAS clawback parameters. The threshold has exactly one home here.
 */
export const OAS_CLAWBACK_2026 = {
  year: 2026,
  threshold: 95323,
  rate: 0.15,
} as const;

/**
 * 2026 federal Guaranteed Income Supplement parameters. The model uses the
 * published maximum and income cutoff with a linear phase-out between them.
 * The internal top-up component is folded into the maximum rather than modelled
 * separately; the GIS earnings exemption, the Allowance, and provincial
 * supplements are not modelled.
 */
export const GIS_2026 = {
  year: 2026,
  /** Bump when the GIS data changes within the same benefit year. */
  version: "2026.1",
  single: {
    maxMonthly: 1138.9,
    incomeCutoff: 23112,
  },
  coupleBothOas: {
    maxMonthlyEach: 685.56,
    combinedIncomeCutoff: 30528,
  },
  coupleOneOas: {
    maxMonthly: 1138.9,
    combinedIncomeCutoff: 55392,
  },
} as const;

/**
 * Federal RDSP lifetime limits. Grants and bonds are user-asserted; the model
 * warns when projected deposits exceed these limits but does not enforce them.
 */
export const RDSP_LIMITS = {
  lifetimeGrant: 70_000,
  lifetimeBond: 20_000,
} as const;

/**
 * Maximum CPP/QPP retirement pension at 65 for benefits beginning January
 * 2026. Retraite Québec published the same 2026 maximum for the QPP. Monthly is
 * the published amount; the annual figure is twelve months. Source: Canada.ca,
 * Canada Pension Plan payment amounts.
 */
export const CPP_QPP_MAX_2026 = {
  year: 2026,
  monthly: 1507.65,
  annual: 18091.8,
} as const;

/**
 * Maximum OAS pension at 65–74 for October–December 2026, the quarter already
 * used by GIS_2026. The model adds the 10% age-75 increase itself, so the 75+
 * amount is not stored. Source: Canada.ca, Old Age Security payment amounts.
 */
export const OAS_MAX_2026 = {
  year: 2026,
  monthly: 762.5,
  annual: 9150,
} as const;

export const CRA_MINIMUM_TABLE_VERSION = "2026";

export const CRA_MINIMUM_TABLE_2026: Readonly<Record<number, number>> = {
  71: 0.0528,
  72: 0.054,
  73: 0.0553,
  74: 0.0567,
  75: 0.0582,
  76: 0.0598,
  77: 0.0617,
  78: 0.0636,
  79: 0.0658,
  80: 0.0682,
  81: 0.0708,
  82: 0.0738,
  83: 0.0771,
  84: 0.0808,
  85: 0.0851,
  86: 0.0899,
  87: 0.0955,
  88: 0.1021,
  89: 0.1099,
  90: 0.1192,
  91: 0.1306,
  92: 0.1449,
  93: 0.1634,
  94: 0.1879,
  95: 0.2,
};

/**
 * Maximum share of a LIRA that may be unlocked at maturity, by pension
 * jurisdiction. A cap can also depend on the conversion age, so read it through
 * `liraUnlockCapFor`.
 */
export const LIRA_UNLOCK_CAPS: Readonly<Record<LifJurisdiction, number>> = {
  AB: 0.5,
  BC: 0,
  MB: 1,
  NB: 0.25,
  NL: 0,
  NS: 0.5,
  NT: 0.5,
  NU: 0.5,
  ON: 0.5,
  PE: 0,
  QC: 0,
  SK: 1,
  YT: 0.5,
  FED: 0.5,
};

/**
 * Matches the documented jurisdiction table. BC, NL, QC, and PE do not offer the
 * modelled unlock; the age gates are Ontario/Nova Scotia at 55, Alberta at 50,
 * Manitoba at 55 for 50% and 65 for 100%, Saskatchewan at 55, and the federal
 * jurisdictions at 55.
 */
export function liraUnlockCapFor(
  jurisdiction: LifJurisdiction,
  conversionAge: number,
): number {
  const atLeast = (age: number) => conversionAge >= age;

  switch (jurisdiction) {
    case "ON":
    case "NS":
      return atLeast(55) ? 0.5 : 0;
    case "AB":
      return atLeast(50) ? 0.5 : 0;
    case "MB":
      return atLeast(65) ? 1 : atLeast(55) ? 0.5 : 0;
    case "SK":
      return atLeast(55) ? 1 : 0;
    case "NB":
      return 0.25;
    case "FED":
    case "YT":
    case "NT":
    case "NU":
      return atLeast(55) ? 0.5 : 0;
    case "BC":
    case "NL":
    case "PE":
    case "QC":
      return 0;
  }
}

export function getProvinceTaxConfig(
  provinceCode: string,
): ProvinceTaxConfig {
  const normalized = String(provinceCode || "ON").toUpperCase();
  const provinces = TAX_CONFIG_2026.PROVINCES as Readonly<
    Record<string, ProvinceTaxConfig>
  >;
  return provinces[normalized] ?? TAX_CONFIG_2026.PROVINCES.ON;
}
