import { describe, expect, it } from "vitest";

import { normalize, readGolden, shouldUpdateGoldens, writeGolden } from "../harness/golden.js";
import { createRuntime } from "../harness/load-gas.js";
import { assertNoNonFinite } from "../harness/scenario.js";

const PROVINCES = ["AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"];
const INCOMES = [
  0,
  10000,
  20000,
  30000,
  58523,
  58524,
  95323,
  95324,
  100000,
  150000,
  181440,
  181441,
  200000,
  258482,
  258483,
  300000,
  500000
];
const OAS_AMOUNTS = [0, 8000];
const LIF_JURISDICTIONS = ["FED", ...PROVINCES];
const LIF_AGES = [45, 50, 55, 60, 65, 70, 71, 75, 80, 85, 90, 95, 100];
const HEALTH_PREMIUM_INCOMES = [
  0,
  19999,
  20000,
  25000,
  25001,
  36000,
  38500,
  48000,
  48600,
  72000,
  72600,
  200000,
  200600,
  200601,
  250000
];

describe("tax curve characterization", () => {
  it("locks in 2026 federal/provincial tax, clawback, and LIF curves", () => {
    const runtime = createRuntime();
    const { to } = runtime;

    const taxCases = [];
    for (const province of PROVINCES) {
      for (const income of INCOMES) {
        for (const oas of OAS_AMOUNTS) {
          taxCases.push({
            province,
            income,
            oas,
            tax: to.computeCanadianTaxAndClawback_(income, oas, 1, province)
          });
        }
      }
    }

    const lifCases = [];
    for (const jurisdiction of LIF_JURISDICTIONS) {
      for (const age of LIF_AGES) {
        lifCases.push({
          jurisdiction,
          age,
          maxRate: to.getLifMaxRateByJurisdiction_(age, jurisdiction)
        });
      }
    }

    const healthPremiumCases = HEALTH_PREMIUM_INCOMES.map((income) => ({
      income,
      premium: to.calculateOntarioHealthPremium_(income)
    }));

    const capture = { taxCases, lifCases, healthPremiumCases };
    assertNoNonFinite(capture);

    expect(taxCases.every((entry) => entry.tax >= 0)).toBe(true);
    expect(taxCases.every((entry) => entry.tax <= entry.income)).toBe(true);
    expect(healthPremiumCases.every((entry) => entry.premium >= 0)).toBe(true);
    expect(lifCases.every((entry) => entry.maxRate >= 0 && entry.maxRate <= 1)).toBe(true);

    for (const province of PROVINCES) {
      for (const oas of OAS_AMOUNTS) {
        const curve = taxCases
          .filter((entry) => entry.province === province && entry.oas === oas)
          .sort((a, b) => a.income - b.income);
        for (let index = 1; index < curve.length; index++) {
          expect(curve[index].tax).toBeGreaterThanOrEqual(curve[index - 1].tax - 0.000001);
        }
      }
    }

    for (const jurisdiction of LIF_JURISDICTIONS) {
      const curve = lifCases
        .filter((entry) => entry.jurisdiction === jurisdiction)
        .sort((a, b) => a.age - b.age);
      for (let index = 1; index < curve.length; index++) {
        expect(curve[index].maxRate).toBeGreaterThanOrEqual(curve[index - 1].maxRate);
      }
    }

    for (let index = 1; index < healthPremiumCases.length; index++) {
      expect(healthPremiumCases[index].premium).toBeGreaterThanOrEqual(
        healthPremiumCases[index - 1].premium
      );
    }

    if (shouldUpdateGoldens()) writeGolden("tax-curve", capture);
    expect(normalize(capture)).toEqual(readGolden("tax-curve"));
  });
});
