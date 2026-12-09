import fc from "fast-check";
import { describe, it } from "vitest";

import {
  applyBrackets,
  computeCanadianTaxAndClawback,
} from "../../src/model/tax";
import { PROVINCE_CODES } from "../../src/schema/scenario";
import { runProperty } from "./property-helpers";

describe("tax property invariants", () => {
  const province = fc.constantFrom(...PROVINCE_CODES);
  const income = fc.integer({ min: 0, max: 500000 });
  const oas = fc.integer({ min: 0, max: 10000 });
  const inflation = fc.integer({ min: 100, max: 200 }).map((value) => value / 100);

  const tax = (
    value: number,
    provinceCode: string,
    oasReceived: number,
    infFactor: number,
    age = 70,
  ): number =>
    computeCanadianTaxAndClawback({
      netWorldIncome: value,
      oasReceived,
      inflationFactor: infFactor,
      provinceCode,
      age,
    });

  it("is finite, non-negative, and never exceeds income", () => {
    runProperty(
      fc.property(
        province,
        income,
        oas,
        inflation,
        (provinceCode, value, oasReceived, infFactor) => {
          const result = tax(value, provinceCode, oasReceived, infFactor);
          return Number.isFinite(result) && result >= 0 && result <= value + 1e-9;
        },
      ),
    );
  });

  it("is non-decreasing as income rises", () => {
    runProperty(
      fc.property(
        province,
        income,
        income,
        oas,
        inflation,
        (provinceCode, first, second, oasReceived, infFactor) => {
          const low = Math.min(first, second);
          const high = Math.max(first, second);
          return (
            tax(high, provinceCode, oasReceived, infFactor) >=
            tax(low, provinceCode, oasReceived, infFactor) - 1e-6
          );
        },
      ),
    );
  });

  it("does not increase tax when the age credit becomes available", () => {
    runProperty(
      fc.property(
        province,
        income,
        oas,
        inflation,
        (provinceCode, value, oasReceived, infFactor) =>
          tax(value, provinceCode, oasReceived, infFactor, 65) <=
          tax(value, provinceCode, oasReceived, infFactor, 64) + 1e-9,
      ),
    );
  });

  it("never adds more tax than OAS received through clawback", () => {
    runProperty(
      fc.property(
        province,
        income,
        oas,
        inflation,
        (provinceCode, value, oasReceived, infFactor) => {
          const withOas = tax(value, provinceCode, oasReceived, infFactor);
          const withoutOas = tax(value, provinceCode, 0, infFactor);
          const difference = withOas - withoutOas;
          return difference >= -1e-6 && difference <= oasReceived + 1e-6;
        },
      ),
    );
  });

  it("keeps bracketed tax bounded and monotonic", () => {
    const brackets = [
      [50000, 0.1],
      [100000, 0.2],
      [Infinity, 0.3],
    ] as const;

    runProperty(
      fc.property(income, income, inflation, (first, second, infFactor) => {
        const low = Math.min(first, second);
        const high = Math.max(first, second);
        const lowTax = applyBrackets(low, brackets, infFactor);
        const highTax = applyBrackets(high, brackets, infFactor);
        return (
          Number.isFinite(lowTax) &&
          lowTax >= 0 &&
          lowTax <= low * 0.3 + 1e-9 &&
          highTax >= lowTax - 1e-9
        );
      }),
    );
  });
});
