import { describe, expect, it } from "vitest";

import { createRuntime } from "../harness/load-gas.js";
import { formatInTimeZone } from "../harness/time.js";

const TZ = "America/Toronto";

describe("shared helper characterization", () => {
  const runtime = createRuntime();
  const { to, spreadsheet } = runtime;

  it("parses percent inputs consistently", () => {
    expect(to.parsePercentInput_(0.07, 0.5)).toBe(0.07);
    expect(to.parsePercentInput_(7, 0.5)).toBe(0.07);
    expect(to.parsePercentInput_("7%", 0.5)).toBe(0.07);
    expect(to.parsePercentInput_(100, 0.5)).toBe(1);
    expect(to.parsePercentInput_(-0.5, 0.5)).toBe(-0.5);
    expect(to.parsePercentInput_("", 0.5)).toBe(0.5);
    expect(to.parsePercentInput_("abc", 0.5)).toBe(0.5);
    expect(to.parsePercentInput_(150, 0.5)).toBe(0.5);
    expect(to.parsePercentInput_(1.5, 1, 2)).toBe(1.5);
  });

  it("parses currency inputs consistently", () => {
    expect(to.parseCurrencyInput_(1234.56)).toBe(1234.56);
    expect(to.parseCurrencyInput_("$1,234.56")).toBe(1234.56);
    expect(to.parseCurrencyInput_("  -$500 ")).toBe(-500);
    expect(to.parseCurrencyInput_("")).toBe(0);
    expect(to.parseCurrencyInput_("abc")).toBe(0);
    expect(to.parseCurrencyInput_(Number.NaN)).toBe(0);
  });

  it("parses lump-sum year/month values", () => {
    expect(to.parseLumpSumYearMonth_("2028-06", spreadsheet)).toMatchObject({
      year: 2028,
      month: 6,
      ymStr: "2028-06"
    });
    expect(to.parseLumpSumYearMonth_("2028/6", spreadsheet)).toMatchObject({
      year: 2028,
      month: 6,
      ymStr: "2028-06"
    });
    expect(to.parseLumpSumYearMonth_("06/2028", spreadsheet)).toMatchObject({
      year: 2028,
      month: 6,
      ymStr: "2028-06"
    });
    expect(to.parseLumpSumYearMonth_("2028-06-15", spreadsheet)).toMatchObject({
      year: 2028,
      month: 6,
      ymStr: "2028-06"
    });

    const dateValue = to.makeSheetDate_(2028, 6, 1, spreadsheet);
    expect(to.parseLumpSumYearMonth_(dateValue, spreadsheet)).toMatchObject({
      year: 2028,
      month: 6,
      ymStr: "2028-06"
    });

    expect(to.parseLumpSumYearMonth_("2028-13", spreadsheet)).toBeNull();
    expect(to.parseLumpSumYearMonth_("1999-01", spreadsheet)).toBeNull();
    expect(to.parseLumpSumYearMonth_("not a date", spreadsheet)).toBeNull();
    expect(to.parseLumpSumYearMonth_("", spreadsheet)).toBeNull();
  });

  it("parses birth dates and normalizes date overflow", () => {
    const iso = to.parseLocalBirthDate_("1970-06-15", spreadsheet);
    expect(formatInTimeZone(iso, TZ, "yyyy-MM-dd")).toBe("1970-06-15");

    const us = to.parseLocalBirthDate_("06/15/1970", spreadsheet);
    expect(formatInTimeZone(us, TZ, "yyyy-MM-dd")).toBe("1970-06-15");

    expect(to.parseLocalBirthDate_("", spreadsheet)).toBeNull();
    expect(to.parseLocalBirthDate_("not a date", spreadsheet)).toBeNull();

    const monthOverflow = to.makeSheetDate_(2025, 13, 1, spreadsheet);
    expect(formatInTimeZone(monthOverflow, TZ, "yyyy-MM-dd")).toBe("2026-01-01");

    const dayOverflow = to.makeSheetDate_(2025, 2, 31, spreadsheet);
    expect(formatInTimeZone(dayOverflow, TZ, "yyyy-MM-dd")).toBe("2025-03-03");
  });

  it("computes drawdown year and inflation factors", () => {
    expect(to.firstDrawdownYear_({ birthYear: 1980, birthMonth: 1, birthDay: 1, startAge: 55 })).toBe(2035);
    expect(to.firstDrawdownYear_({ birthYear: 1970, birthMonth: 6, birthDay: 15, startAge: 65 })).toBe(2036);
    expect(to.inflationFactorForYear_({ inflationRate: 0.02 }, 2030, 2026)).toBeCloseTo(1.02 ** 4, 10);
    expect(to.inflationFactorForYear_({ inflationRate: 0.02 }, 2020, 2026)).toBe(1);
  });

  it("matches and allocates debt rollover", () => {
    const accounts = [
      { name: "RRSP A", vehicle: "VEQT", startBal: 100000 },
      { name: "TFSA B", vehicle: "XEQT", startBal: 50000 },
      { name: "TFSA C", vehicle: "XEQT", startBal: 50000 }
    ];

    const proportional = to.allocateDebtRollover_(accounts, 1200, {
      account: "Proportional",
      vehicle: "Any"
    });
    expect(proportional[0]).toBeCloseTo(308.333333, 6);
    expect(proportional[1]).toBeCloseTo(445.833333, 6);
    expect(proportional[2]).toBeCloseTo(445.833333, 6);
    expect(proportional.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1200, 6);

    const allTfsa = to.allocateDebtRollover_(
      [
        { name: "TFSA B", vehicle: "XEQT", startBal: 50000 },
        { name: "TFSA C", vehicle: "XEQT", startBal: 50000 }
      ],
      1200,
      { account: "Proportional", vehicle: "Any" }
    );
    expect(allTfsa).toEqual([600, 600]);

    const targeted = to.allocateDebtRollover_(accounts, 1200, {
      account: "RRSP A",
      vehicle: "Any"
    });
    expect(targeted).toEqual([1200, 0, 0]);

    const invalidTarget = to.allocateDebtRollover_(accounts, 1200, {
      account: "Missing Account",
      vehicle: "Any"
    });
    expect(invalidTarget).toEqual([0, 0, 0]);

    expect(to.evaluateRolloverMatch_(accounts, "Proportional", "Any")).toMatchObject({
      isTargeted: false,
      isValid: true
    });
    expect(to.evaluateRolloverMatch_(accounts, "TFSA B", "XEQT")).toMatchObject({
      isTargeted: true,
      isValid: true,
      matchedIndices: [1]
    });
    expect(to.evaluateRolloverMatch_(accounts, "Missing Account", "Any")).toMatchObject({
      isTargeted: true,
      isValid: false,
      matchedIndices: []
    });
  });
});
