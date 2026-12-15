import {
  CRA_MINIMUM_TABLE_2026,
  getProvinceTaxConfig,
  OAS_CLAWBACK_2026,
  TAX_CONFIG_2026,
  type TaxBracket,
} from "./tax-config";

export function applyBrackets(
  income: number,
  brackets: readonly TaxBracket[],
  inflationFactor: number,
): number {
  let tax = 0;
  let previousLimit = 0;

  for (let index = 0; index < brackets.length; index += 1) {
    const bracket = brackets[index];
    if (!bracket) break;
    const [threshold, rate] = bracket;
    const limit = threshold === Infinity ? Infinity : threshold * inflationFactor;
    if (income > previousLimit) {
      const taxableInBracket = Math.min(income, limit) - previousLimit;
      tax += taxableInBracket * rate;
      previousLimit = limit;
    } else {
      break;
    }
  }

  return tax;
}

export function calculateOntarioHealthPremium(income: number): number {
  if (income <= 20000) return 0;
  if (income <= 25000) return (income - 20000) * 0.06;
  if (income <= 36000) return 300;
  if (income <= 38500) return 300 + (income - 36000) * 0.06;
  if (income <= 48000) return 450;
  if (income <= 48600) return 450 + (income - 48000) * 0.25;
  if (income <= 72000) return 600;
  if (income <= 72600) return 600 + (income - 72000) * 0.25;
  if (income <= 200000) return 750;
  if (income <= 200600) return 750 + (income - 200000) * 0.25;
  return 900;
}

export type TaxReturnInput = {
  readonly netWorldIncome: number;
  /**
   * Net world income used for the OAS recovery tax. Defaults to
   * `netWorldIncome`; RDSP income is excluded from this base.
   */
  readonly oasNetWorldIncome?: number;
  readonly oasReceived: number;
  readonly inflationFactor: number;
  readonly provinceCode: string;
  /** Age turned during the calendar year; the age credit starts at 65. */
  readonly age: number;
};

/**
 * Optional measure switches for a gross-up solve. Existing plans use fully
 * taxable withdrawals and one income measure for all three tests.
 */
export type GrossUpMeasures = {
  /** Net world income for the OAS recovery tax. Defaults to `baseTaxable`. */
  readonly oasNetWorldIncome?: number;
  /** Net world income for GIS before OAS is removed. Defaults to `baseTaxable`. */
  readonly gisNetWorldIncome?: number;
  /** Non-taxable cash already counted in after-tax income. */
  readonly nonTaxableIncome?: number;
  /** Share of each gross withdrawal dollar added to taxable income. */
  readonly taxableShare?: number;
  /** Share of each gross withdrawal dollar added to OAS net world income. */
  readonly oasShare?: number;
  /** Share of each gross withdrawal dollar added to GIS net world income. */
  readonly gisShare?: number;
};

export type WithdrawalTaxShares = {
  readonly taxableShare?: number;
  readonly oasShare?: number;
  readonly gisShare?: number;
};

/**
 * Estimated 2026 federal + provincial/territorial tax plus the OAS clawback.
 * `inflationFactor` scales the bracket thresholds, BPA, and age amount,
 * matching the drawdown model's indexed target. The age credit is reduced on
 * net income after the OAS clawback (line 23600), which is the statutory base.
 */
export function computeCanadianTaxAndClawback(
  input: TaxReturnInput,
): number {
  const {
    netWorldIncome,
    oasNetWorldIncome = netWorldIncome,
    oasReceived,
    inflationFactor,
    provinceCode,
    age,
  } = input;
  const factor = inflationFactor || 1;
  const code = String(provinceCode || "ON").toUpperCase();
  const province = getProvinceTaxConfig(code);
  const federal = TAX_CONFIG_2026.FEDERAL;

  const clawbackThreshold = OAS_CLAWBACK_2026.threshold * factor;
  const income = Math.max(0, netWorldIncome);
  const oasIncome = Math.max(0, oasNetWorldIncome);
  const clawback = Math.min(
    oasReceived,
    OAS_CLAWBACK_2026.rate * Math.max(0, oasIncome - clawbackThreshold),
  );
  const taxableIncome = Math.max(0, income - clawback);
  if (taxableIncome <= 0) return Math.max(0, clawback);

  const grossFederalTax = applyBrackets(
    taxableIncome,
    federal.brackets,
    factor,
  );
  const phaseoutStart = federal.bpaPhaseoutStart * factor;
  const phaseoutEnd = federal.bpaPhaseoutEnd * factor;
  let federalBpa = federal.bpaMax * factor;
  if (taxableIncome > phaseoutStart) {
    const reductionRatio = Math.min(
      1,
      (taxableIncome - phaseoutStart) / (phaseoutEnd - phaseoutStart),
    );
    federalBpa -= (federal.bpaMax - federal.bpaMin) * factor * reductionRatio;
  }
  const ageCredit =
    age >= 65
      ? Math.max(
          0,
          federal.ageAmount * factor -
            federal.ageAmountReductionRate *
              Math.max(0, taxableIncome - federal.ageAmountThreshold * factor),
        ) * federal.creditRate
      : 0;
  let netFederalTax = Math.max(
    0,
    grossFederalTax - federalBpa * federal.creditRate - ageCredit,
  );

  if (province.fedAbatementRate) {
    netFederalTax = Math.max(0, netFederalTax * (1 - province.fedAbatementRate));
  }

  const grossProvincialTax = applyBrackets(
    taxableIncome,
    province.brackets,
    factor,
  );
  let provincialBpa = province.bpa * factor;

  if (code === "MB" && taxableIncome > 200000 * factor) {
    const mbRatio = Math.min(
      1,
      (taxableIncome - 200000 * factor) / (200000 * factor),
    );
    provincialBpa *= 1 - mbRatio;
  }

  const basicProvincialTax = Math.max(
    0,
    grossProvincialTax - provincialBpa * province.creditRate,
  );
  let totalProvincialTax = basicProvincialTax;

  if (province.surtax) {
    const tier1Threshold = province.surtax.tier1Threshold * factor;
    const tier2Threshold = province.surtax.tier2Threshold * factor;
    let surtax = 0;
    if (basicProvincialTax > tier1Threshold) {
      surtax +=
        (basicProvincialTax - tier1Threshold) * province.surtax.tier1Rate;
    }
    if (basicProvincialTax > tier2Threshold) {
      surtax +=
        (basicProvincialTax - tier2Threshold) * province.surtax.tier2Rate;
    }
    totalProvincialTax += surtax;
  }

  if (province.hasHealthPremium) {
    totalProvincialTax += calculateOntarioHealthPremium(taxableIncome);
  }

  return Math.max(0, netFederalTax + totalProvincialTax + clawback);
}

const STANDARD_LIF_RATES: readonly number[] = [
  0.0623, 0.0627, 0.0631, 0.0635, 0.064, 0.0651, 0.0657, 0.0663, 0.067,
  0.0677, 0.0685, 0.0694, 0.0704, 0.0714, 0.0726, 0.0738, 0.0752, 0.0767,
  0.0783, 0.0802, 0.0822, 0.0845, 0.0871, 0.09, 0.0934, 0.0971, 0.1015,
  0.1066, 0.1125, 0.1196, 0.1282, 0.1387, 0.1519, 0.169, 0.1919, 0.224,
  0.2723, 0.3529, 0.5146, 1,
];

const MB_NS_LIF_RATES: readonly number[] = [
  0.061, 0.061, 0.061, 0.061, 0.061, 0.064, 0.065, 0.065, 0.066, 0.067,
  0.067, 0.068, 0.069, 0.07, 0.071, 0.072, 0.073, 0.074, 0.076, 0.077,
  0.079, 0.081, 0.083, 0.085, 0.088, 0.091, 0.094, 0.098, 0.103, 0.108,
  0.115, 0.121, 0.129, 0.138, 0.148, 0.16, 0.173, 0.189, 0.2, 0.2,
];

const FEDERAL_LIF_RATES: readonly number[] = [
  0.0488, 0.0492, 0.0496, 0.05, 0.0505, 0.051, 0.0515, 0.0521, 0.0527,
  0.0534, 0.0542, 0.055, 0.0559, 0.0568, 0.0579, 0.0591, 0.0604, 0.0619,
  0.0635, 0.0653, 0.0673, 0.0696, 0.0722, 0.0752, 0.0786, 0.0827, 0.0873,
  0.0926, 0.0988, 0.1062, 0.115, 0.1259, 0.1395, 0.157, 0.1803, 0.213,
  0.2622, 0.3441, 0.508, 1,
];

export function getLifMaxRateByJurisdiction(
  age: number,
  jurisdiction: string,
): number {
  const jur = String(jurisdiction || "ON").toUpperCase();
  if (age < 50) return 0;
  if (jur === "QC") return age < 55 ? 0.06 : 1;

  let schedule = STANDARD_LIF_RATES;
  if (jur === "MB" || jur === "NS") schedule = MB_NS_LIF_RATES;
  if (["FED", "YT", "NT", "NU"].includes(jur)) schedule = FEDERAL_LIF_RATES;

  const index = Math.min(Math.max(0, age - 50), schedule.length - 1);
  return schedule[index] ?? 0;
}

export function getCraMinimumRate(age: number): number {
  const capped = Math.min(Math.max(50, age), 95);
  if (capped <= 70) return 1 / (90 - capped);
  const fixed = CRA_MINIMUM_TABLE_2026[capped];
  if (fixed === undefined) {
    throw new Error(`Missing CRA minimum rate for age ${capped}`);
  }
  return fixed;
}

/**
 * Find the gross withdrawal needed to reach `targetNet`, including tax and the
 * OAS clawback. Forty bisection iterations match the documented solver.
 */
export type NetAdjustment = (taxableIncome: number) => number;

export function solveGrossNeededForNet(
  baseTaxable: number,
  oasReceived: number,
  targetNet: number,
  currentTaxFreeNet: number,
  inflationFactor: number,
  provinceCode: string,
  age: number,
  nonCashTaxableIncome = 0,
  netAdjustment?: NetAdjustment,
  measures?: GrossUpMeasures,
): number {
  const nonTaxableIncome = measures?.nonTaxableIncome ?? 0;
  const oasBase =
    measures?.oasNetWorldIncome ?? baseTaxable + nonTaxableIncome;
  const gisBase = measures?.gisNetWorldIncome ?? baseTaxable;
  const taxableShare = measures?.taxableShare ?? 1;
  const oasShare = measures?.oasShare ?? 1;
  const gisShare = measures?.gisShare ?? 1;

  const netAt = (withdrawal: number): number => {
    const testTaxable = baseTaxable + withdrawal * taxableShare;
    const testOas = oasBase + withdrawal * oasShare;
    const testGis = gisBase + withdrawal * gisShare;
    const testTax = computeCanadianTaxAndClawback({
      netWorldIncome: testTaxable,
      oasNetWorldIncome: testOas,
      oasReceived,
      inflationFactor,
      provinceCode,
      age,
    });
    return (
      baseTaxable -
      nonCashTaxableIncome -
      testTax +
      nonTaxableIncome +
      currentTaxFreeNet +
      withdrawal +
      (netAdjustment?.(testGis) ?? 0)
    );
  };

  const currentTotalNet = netAt(0);
  const netGap = targetNet - currentTotalNet;
  if (netGap <= 0.005) return 0;

  let low = 0;
  // Three times the net gap covers the worst-case ~59% GIS phase-out plus tax.
  let high = netGap * 3 + 50000 * (inflationFactor || 1);
  for (let iteration = 0; iteration < 40; iteration += 1) {
    const mid = 0.5 * (low + high);
    if (netAt(mid) < targetNet) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return 0.5 * (low + high);
}
