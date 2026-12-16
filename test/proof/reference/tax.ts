import {
  OAS_CLAWBACK_2026,
  TAX_CONFIG_2026,
  getProvinceTaxConfig,
  type ProvinceTaxConfig,
  type TaxBracket,
} from "../../../src/model/tax-config";

/**
 * An independent expression of the documented tax rule in
 * `doc/METHODOLOGY.md` §4. It deliberately does not import `src/model/tax.ts`;
 * the only shared input is the tax data itself, which is the rule.
 */
export function bracketTax(
  income: number,
  brackets: readonly TaxBracket[],
  inflationFactor: number,
): number {
  const factor = inflationFactor || 1;
  let tax = 0;
  for (let index = 0; index < brackets.length; index += 1) {
    const bracket = brackets[index];
    if (!bracket) break;
    const [threshold, rate] = bracket;
    const lower = index === 0 ? 0 : (brackets[index - 1]?.[0] ?? 0) * factor;
    const upper = threshold === Infinity ? income : threshold * factor;
    const width = Math.max(0, Math.min(income, upper) - lower);
    tax += width * rate;
  }
  return tax;
}

export function federalBpa(
  taxableIncome: number,
  inflationFactor: number,
): number {
  const federal = TAX_CONFIG_2026.FEDERAL;
  const factor = inflationFactor || 1;
  const start = federal.bpaPhaseoutStart * factor;
  const end = federal.bpaPhaseoutEnd * factor;
  if (taxableIncome <= start) return federal.bpaMax * factor;
  if (taxableIncome >= end) return federal.bpaMin * factor;
  const fraction = (taxableIncome - start) / (end - start);
  return (federal.bpaMax + (federal.bpaMin - federal.bpaMax) * fraction) * factor;
}

export function provincialBpa(
  taxableIncome: number,
  province: ProvinceTaxConfig,
  provinceCode: string,
  inflationFactor: number,
): number {
  const factor = inflationFactor || 1;
  let bpa = province.bpa * factor;
  if (provinceCode.toUpperCase() === "MB" && taxableIncome > 200000 * factor) {
    const fraction = Math.min(
      1,
      (taxableIncome - 200000 * factor) / (200000 * factor),
    );
    bpa *= 1 - fraction;
  }
  return bpa;
}

export function ontarioHealthPremium(income: number): number {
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

export function referenceTax(
  netWorldIncome: number,
  oasReceived: number,
  inflationFactor: number,
  provinceCode: string,
  age: number,
  oasNetWorldIncome = netWorldIncome,
): number {
  const factor = inflationFactor || 1;
  const code = String(provinceCode || "ON").toUpperCase();
  const province = getProvinceTaxConfig(code);
  const federal = TAX_CONFIG_2026.FEDERAL;

  const income = Math.max(0, netWorldIncome);
  const oasIncome = Math.max(0, oasNetWorldIncome);
  const clawbackThreshold = OAS_CLAWBACK_2026.threshold * factor;
  const clawback = Math.min(
    oasReceived,
    OAS_CLAWBACK_2026.rate * Math.max(0, oasIncome - clawbackThreshold),
  );
  const taxableIncome = Math.max(0, income - clawback);
  if (taxableIncome <= 0) return Math.max(0, clawback);

  const federalTax = bracketTax(taxableIncome, federal.brackets, factor);
  const ageCredit =
    age >= 65
      ? Math.max(
          0,
          federal.ageAmount * factor -
            federal.ageAmountReductionRate *
              Math.max(0, taxableIncome - federal.ageAmountThreshold * factor),
        ) * federal.creditRate
      : 0;
  const netFederalBeforeAbatement = Math.max(
    0,
    federalTax -
      federalBpa(taxableIncome, factor) * federal.creditRate -
      ageCredit,
  );
  const netFederal = province.fedAbatementRate
    ? Math.max(0, netFederalBeforeAbatement * (1 - province.fedAbatementRate))
    : netFederalBeforeAbatement;

  const provincialTax = bracketTax(taxableIncome, province.brackets, factor);
  const basicProvincial = Math.max(
    0,
    provincialTax -
      provincialBpa(taxableIncome, province, code, factor) *
        province.creditRate,
  );

  let totalProvincial = basicProvincial;
  if (province.surtax) {
    const tier1 = province.surtax.tier1Threshold * factor;
    const tier2 = province.surtax.tier2Threshold * factor;
    if (basicProvincial > tier1) {
      totalProvincial +=
        (basicProvincial - tier1) * province.surtax.tier1Rate;
    }
    if (basicProvincial > tier2) {
      totalProvincial +=
        (basicProvincial - tier2) * province.surtax.tier2Rate;
    }
  }
  if (province.hasHealthPremium) {
    totalProvincial += ontarioHealthPremium(taxableIncome);
  }

  return Math.max(0, netFederal + totalProvincial + clawback);
}

export function referenceMarginalRate(
  income: number,
  provinceCode: string,
  age: number,
  oasReceived = 0,
  inflationFactor = 1,
  step = 0.01,
): number {
  return (
    (referenceTax(income + step, oasReceived, inflationFactor, provinceCode, age) -
      referenceTax(income, oasReceived, inflationFactor, provinceCode, age)) /
    step
  );
}

/**
 * Independent bisection used only by the simple-case drawdown reference. It is
 * deliberately stricter than the engine's 40 iterations so the engine result
 * can be compared against a converged target rather than against itself.
 */
export function referenceSolveGrossNeededForNet(
  baseTaxable: number,
  oasReceived: number,
  targetNet: number,
  currentTaxFreeNet: number,
  inflationFactor: number,
  age: number,
  provinceCode: string,
): number {
  const factor = inflationFactor || 1;
  const baseTax = referenceTax(
    baseTaxable,
    oasReceived,
    factor,
    provinceCode,
    age,
  );
  const currentTotalNet = baseTaxable - baseTax + currentTaxFreeNet;
  const gap = targetNet - currentTotalNet;
  if (gap <= 0.005) return 0;

  let low = 0;
  let high = gap * 3 + 50000 * factor;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const testTax = referenceTax(
      baseTaxable + high,
      oasReceived,
      factor,
      provinceCode,
      age,
    );
    const testNet =
      baseTaxable + high - testTax + currentTaxFreeNet;
    if (testNet >= targetNet) break;
    high *= 2;
  }

  for (let iteration = 0; iteration < 60; iteration += 1) {
    const mid = 0.5 * (low + high);
    const testTax = referenceTax(
      baseTaxable + mid,
      oasReceived,
      factor,
      provinceCode,
      age,
    );
    const testNet = baseTaxable + mid - testTax + currentTaxFreeNet;
    if (testNet < targetNet) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return 0.5 * (low + high);
}
