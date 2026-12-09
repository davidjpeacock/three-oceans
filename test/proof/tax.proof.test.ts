import { describe, expect, it } from "vitest";

import {
  applyBrackets,
  calculateOntarioHealthPremium,
  computeCanadianTaxAndClawback,
  solveGrossNeededForNet,
} from "../../src/model/tax";
import {
  OAS_CLAWBACK_2026,
  TAX_CONFIG_2026,
} from "../../src/model/tax-config";
import { PROVINCE_CODES } from "../../src/schema/scenario";
import {
  bracketTax,
  federalBpa,
  ontarioHealthPremium,
  referenceMarginalRate,
  referenceSolveGrossNeededForNet,
  referenceTax,
} from "./reference/tax";
import { assertProofClose } from "./tolerance";

const taxAt = (
  income: number,
  oas: number,
  factor: number,
  province: string,
  age = 70,
): number =>
  computeCanadianTaxAndClawback({
    netWorldIncome: income,
    oasReceived: oas,
    inflationFactor: factor,
    provinceCode: province,
    age,
  });

const INCOME_GRID = [
  0, 1, 5_000, 10_000, 20_000, 25_000, 36_000, 38_500, 48_000, 48_600,
  50_000, 53_891, 58_523, 61_200, 72_000, 72_600, 95_323, 100_000, 107_785,
  117_045, 150_000, 181_440, 200_000, 200_600, 220_000, 258_482, 300_000,
  500_000, 1_000_000,
] as const;

const INFLATION_FACTORS = [1, 1.02, 1.5] as const;
const OAS_AMOUNTS = [0, 8_000, 20_000] as const;

describe("tax proof: bracket integration", () => {
  it("matches the closed-form integral of every bracket schedule", () => {
    const schedules = [
      { name: "federal", brackets: TAX_CONFIG_2026.FEDERAL.brackets },
      ...PROVINCE_CODES.map((code) => ({
        name: code,
        brackets: TAX_CONFIG_2026.PROVINCES[code].brackets,
      })),
    ];

    for (const schedule of schedules) {
      for (const factor of INFLATION_FACTORS) {
        for (const income of INCOME_GRID) {
          assertProofClose(
            applyBrackets(income, schedule.brackets, factor),
            bracketTax(income, schedule.brackets, factor),
            `${schedule.name} brackets at ${income} x ${factor}`,
            "tax",
          );
        }
      }
    }
  });

  it("is continuous at every bracket boundary and changes marginal rate there", () => {
    const schedules = [
      ...PROVINCE_CODES.map((code) => ({
        name: code,
        brackets: TAX_CONFIG_2026.PROVINCES[code].brackets,
      })),
      { name: "federal", brackets: TAX_CONFIG_2026.FEDERAL.brackets },
    ];

    for (const schedule of schedules) {
      for (const factor of [1, 1.25] as const) {
        for (let index = 0; index < schedule.brackets.length - 1; index += 1) {
          const threshold = schedule.brackets[index]?.[0];
          const rate = schedule.brackets[index]?.[1];
          const nextRate = schedule.brackets[index + 1]?.[1];
          if (
            threshold === undefined ||
            rate === undefined ||
            nextRate === undefined
          ) {
            continue;
          }
          const boundary = threshold * factor;
          const epsilon = 0.01;

          assertProofClose(
            applyBrackets(boundary, schedule.brackets, factor),
            applyBrackets(boundary - epsilon, schedule.brackets, factor) +
              epsilon * rate,
            `${schedule.name} continuity at ${boundary}`,
            "tax",
          );
          assertProofClose(
            applyBrackets(boundary + epsilon, schedule.brackets, factor) -
              applyBrackets(boundary, schedule.brackets, factor),
            epsilon * nextRate,
            `${schedule.name} next marginal rate at ${boundary}`,
            "tax",
          );
        }
      }
    }
  });

  it("is independent of bracket order only through the documented sorted input", () => {
    const brackets = TAX_CONFIG_2026.FEDERAL.brackets;
    for (const income of [0, 58_523, 117_045, 181_440, 258_482, 1_000_000]) {
      expect(Number.isFinite(applyBrackets(income, brackets, 1))).toBe(true);
    }
  });
});

describe("tax proof: reference equality", () => {
  it("matches the documented rule across provinces, incomes, inflation, and OAS", () => {
    for (const province of PROVINCE_CODES) {
      for (const income of INCOME_GRID) {
        for (const factor of INFLATION_FACTORS) {
          for (const oas of OAS_AMOUNTS) {
            assertProofClose(
              taxAt(income, oas, factor, province),
              referenceTax(income, oas, factor, province, 70),
              `${province} income ${income} x ${factor} OAS ${oas}`,
              "tax",
            );
          }
        }
      }
    }
  });

  it("matches the reference marginal rate at every provincial bracket boundary", () => {
    for (const province of PROVINCE_CODES) {
      const brackets = TAX_CONFIG_2026.PROVINCES[province].brackets;
      for (let index = 0; index < brackets.length - 1; index += 1) {
        const threshold = brackets[index]?.[0];
        if (threshold === undefined) continue;
        for (const offset of [-10, 10]) {
          const income = Math.max(0, threshold + offset);
          const engineMarginal =
            taxAt(income + 0.01, 0, 1, province) -
            taxAt(income, 0, 1, province);
          assertProofClose(
            engineMarginal / 0.01,
            referenceMarginalRate(income, province, 70),
            `${province} marginal at ${income}`,
            "tax",
          );
        }
      }
    }
  });
});

describe("tax proof: BPA phaseouts", () => {
  it("ramps the federal BPA linearly from its maximum to its minimum", () => {
    const federal = TAX_CONFIG_2026.FEDERAL;
    expect(federalBpa(federal.bpaPhaseoutStart - 1, 1)).toBe(federal.bpaMax);
    expect(federalBpa(federal.bpaPhaseoutEnd + 1, 1)).toBe(federal.bpaMin);

    for (const fraction of [0, 0.25, 0.5, 0.75, 1]) {
      const income =
        federal.bpaPhaseoutStart +
        (federal.bpaPhaseoutEnd - federal.bpaPhaseoutStart) * fraction;
      const expected =
        federal.bpaMax + (federal.bpaMin - federal.bpaMax) * fraction;
      assertProofClose(
        federalBpa(income, 1),
        expected,
        `federal BPA at ${fraction}`,
        "tax",
      );
    }
  });

  it("includes the federal BPA slope in the marginal rate", () => {
    const federal = TAX_CONFIG_2026.FEDERAL;
    const slope =
      ((federal.bpaMax - federal.bpaMin) /
        (federal.bpaPhaseoutEnd - federal.bpaPhaseoutStart)) *
      federal.creditRate;
    const income = 200_000;
    const federalRate = 0.29;
    const albertaRate = 0.13;
    const engineMarginal =
      taxAt(income + 1, 0, 1, "AB") -
      taxAt(income, 0, 1, "AB");

    assertProofClose(
      engineMarginal,
      federalRate + albertaRate + slope,
      "federal BPA marginal slope",
      "tax",
    );
  });

  it("phases the Manitoba BPA out above $200,000", () => {
    const mbBpa = TAX_CONFIG_2026.PROVINCES.MB.bpa;
    const slope = (mbBpa / 200_000) * 0.108;

    for (const income of [199_999, 200_000, 250_000, 300_000, 400_000]) {
      const marginal =
        taxAt(income + 1, 0, 1, "MB") -
        taxAt(income, 0, 1, "MB");
      const expectedProvincial = 0.174;
      const expectedFederal =
        income < 258_482
          ? 0.29 + ((16_452 - 14_829) / (258_482 - 181_440)) * 0.14
          : 0.33;
      const expected =
        expectedProvincial +
        expectedFederal +
        (income >= 200_000 && income < 400_000 ? slope : 0);
      assertProofClose(marginal, expected, `MB marginal at ${income}`, "tax");
    }
  });
});

describe("tax proof: federal age credit", () => {
  const federal = TAX_CONFIG_2026.FEDERAL;
  const ageCreditAt = (income: number, factor = 1): number =>
    Math.max(
      0,
      federal.ageAmount * factor -
        federal.ageAmountReductionRate *
          Math.max(0, income - federal.ageAmountThreshold * factor),
    ) * federal.creditRate;

  it("applies the full, partial, and zero age amount from age 65", () => {
    for (const income of [federal.ageAmountThreshold, 50_000, 107_819]) {
      const expected = ageCreditAt(income);
      const difference =
        taxAt(income, 0, 1, "ON", 64) - taxAt(income, 0, 1, "ON", 65);
      assertProofClose(
        difference,
        expected,
        `federal age credit at ${income}`,
        "tax",
      );
    }
  });

  it("uses net income after the OAS clawback for the reduction", () => {
    const income = 100_000;
    const oas = 8_000;
    const clawback = Math.min(
      oas,
      OAS_CLAWBACK_2026.rate *
        Math.max(0, income - OAS_CLAWBACK_2026.threshold),
    );
    const difference =
      taxAt(income, oas, 1, "ON", 64) - taxAt(income, oas, 1, "ON", 65);
    assertProofClose(
      difference,
      ageCreditAt(income - clawback),
      "federal age credit with OAS clawback",
      "tax",
    );
  });

  it("is non-refundable and cannot drive income tax below zero", () => {
    for (const income of [0, 10_000, 20_000]) {
      const tax = taxAt(income, 0, 1, "ON", 70);
      expect(tax).toBeGreaterThanOrEqual(0);
      expect(taxAt(income, 0, 1, "ON", 64) - tax).toBeLessThanOrEqual(
        ageCreditAt(income) + 1e-9,
      );
    }
  });

  it("indexes the age amount and threshold by the inflation factor", () => {
    const factor = 1.02;
    const income = federal.ageAmountThreshold * factor;
    const difference =
      taxAt(income, 0, factor, "ON", 64) -
      taxAt(income, 0, factor, "ON", 65);
    assertProofClose(
      difference,
      ageCreditAt(income, factor),
      "indexed federal age credit",
      "tax",
    );
  });

  it("matches the independent reference at the age-credit boundaries", () => {
    for (const age of [64, 65, 70]) {
      for (const income of [
        0, 46_431, 46_432, 46_433, 50_000, 100_000, 107_818, 107_819,
        107_820,
      ]) {
        for (const factor of INFLATION_FACTORS) {
          for (const province of ["ON", "QC"] as const) {
            for (const oas of [0, 8_000]) {
              assertProofClose(
                taxAt(income, oas, factor, province, age),
                referenceTax(income, oas, factor, province, age),
                `${province} age credit at ${income} x ${factor} age ${age}`,
                "tax",
              );
            }
          }
        }
      }
    }
  });
});

describe("tax proof: surtax, abatement, and health premium", () => {
  it("matches the reference across the Ontario surtax tiers", () => {
    for (const income of [
      30_000, 50_000, 60_000, 70_000, 80_000, 90_000, 100_000, 120_000,
      150_000, 200_000, 300_000,
    ]) {
      assertProofClose(
        taxAt(income, 0, 1, "ON"),
        referenceTax(income, 0, 1, "ON", 70),
        `ON surtax at ${income}`,
        "tax",
      );
    }
  });

  it("applies the Quebec abatement to net federal tax", () => {
    const abatement = TAX_CONFIG_2026.PROVINCES.QC.fedAbatementRate;
    expect(abatement).toBeGreaterThan(0);
    for (const income of [50_000, 100_000, 200_000, 500_000]) {
      assertProofClose(
        taxAt(income, 0, 1, "QC"),
        referenceTax(income, 0, 1, "QC", 70),
        `QC abatement at ${income}`,
        "tax",
      );
    }
  });

  it("matches every Ontario health premium boundary", () => {
    const boundaries = [
      19_999, 20_000, 20_001, 25_000, 25_001, 36_000, 36_001, 38_500,
      38_501, 48_000, 48_001, 48_600, 48_601, 72_000, 72_001, 72_600,
      72_601, 200_000, 200_001, 200_600, 200_601,
    ];
    for (const income of boundaries) {
      assertProofClose(
        calculateOntarioHealthPremium(income),
        ontarioHealthPremium(income),
        `health premium at ${income}`,
        "tax",
      );
    }
    for (let income = 0; income <= 250_000; income += 500) {
      assertProofClose(
        calculateOntarioHealthPremium(income),
        ontarioHealthPremium(income),
        `health premium grid at ${income}`,
        "tax",
      );
    }
  });
});

describe("tax proof: OAS clawback", () => {
  it("starts at the indexed threshold and caps at OAS received", () => {
    const threshold = OAS_CLAWBACK_2026.threshold;
    expect(
      referenceTax(threshold, 8_000, 1, "ON", 70) -
        referenceTax(threshold, 0, 1, "ON", 70),
    ).toBeCloseTo(0, 10);

    const above = referenceTax(threshold + 10_000, 8_000, 1, "ON", 70);
    const without = referenceTax(threshold + 10_000, 0, 1, "ON", 70);
    expect(above).toBeGreaterThan(without);

    const capped = referenceTax(1_000_000, 8_000, 1, "ON", 70);
    const uncapped = referenceTax(1_000_000, 0, 1, "ON", 70);
    expect(capped - uncapped).toBeGreaterThan(0);
    expect(capped - uncapped).toBeLessThanOrEqual(8_000 + 1e-9);
  });

  it("matches the engine across the clawback domain", () => {
    for (const province of PROVINCE_CODES) {
      for (const income of [95_323, 95_324, 100_000, 150_000, 300_000]) {
        for (const oas of [0, 1_000, 8_000, 20_000]) {
          assertProofClose(
            taxAt(income, oas, 1, province),
            referenceTax(income, oas, 1, province, 70),
            `${province} clawback at ${income} OAS ${oas}`,
            "tax",
          );
        }
      }
    }
  });
});

describe("tax proof: gross-up solver", () => {
  it("reaches the target net and matches the independent solver", () => {
    const cases: Array<{
      base: number;
      oas: number;
      target: number;
      taxFree: number;
      factor: number;
      province: string;
      age: number;
    }> = [];
    for (const province of ["ON", "QC", "AB", "MB"] as const) {
      for (const base of [0, 50_000, 100_000, 200_000]) {
        for (const target of [0, 30_000, 60_000, 150_000, 500_000]) {
          cases.push({
            base,
            oas: base > 90_000 ? 8_000 : 0,
            target,
            taxFree: target > 100_000 ? 20_000 : 0,
            factor: 1,
            province,
            age: 70,
          });
        }
      }
    }

    for (const testCase of cases) {
      const gross = solveGrossNeededForNet(
        testCase.base,
        testCase.oas,
        testCase.target,
        testCase.taxFree,
        testCase.factor,
        testCase.province,
        testCase.age,
      );
      const reference = referenceSolveGrossNeededForNet(
        testCase.base,
        testCase.oas,
        testCase.target,
        testCase.taxFree,
        testCase.factor,
        testCase.age,
        testCase.province,
      );
      assertProofClose(
        gross,
        reference,
        `gross solver ${testCase.province} base ${testCase.base} target ${testCase.target}`,
        "bisectionNet",
      );

      if (gross > 0) {
        const tax = taxAt(
          testCase.base + gross,
          testCase.oas,
          testCase.factor,
          testCase.province,
          testCase.age,
        );
        const net =
          testCase.base + gross - tax + testCase.taxFree;
        assertProofClose(
          net,
          testCase.target,
          `gross solver net target ${testCase.province}`,
          "bisectionNet",
        );
      }
    }
  });

  it("returns zero when the current net already exceeds the target", () => {
    expect(solveGrossNeededForNet(200_000, 0, 50_000, 0, 1, "ON", 70)).toBe(
      0,
    );
    expect(
      referenceSolveGrossNeededForNet(200_000, 0, 50_000, 0, 1, 70, "ON"),
    ).toBe(0);
  });
});
