import { describe, expect, it } from "vitest";

import { createRuntime } from "../harness/load-gas.js";
import { formatInTimeZone } from "../harness/time.js";

const TZ = "America/Toronto";

describe("parser specification", () => {
  const runtime = createRuntime();
  const { to, spreadsheet } = runtime;

  it("parses percent inputs, including boundaries and invalid values", () => {
    expect(to.parsePercentInput_(0, 0.5)).toBe(0);
    expect(to.parsePercentInput_(0.07, 0.5)).toBe(0.07);
    expect(to.parsePercentInput_("0.07", 0.5)).toBe(0.07);
    expect(to.parsePercentInput_(7, 0.5)).toBe(0.07);
    expect(to.parsePercentInput_("7%", 0.5)).toBe(0.07);
    expect(to.parsePercentInput_(" 7 % ", 0.5)).toBe(0.07);
    expect(to.parsePercentInput_(100, 0.5)).toBe(1);
    expect(to.parsePercentInput_(101, 0.5)).toBe(0.5);
    expect(to.parsePercentInput_(100.5, 0.5)).toBe(0.5);
    expect(to.parsePercentInput_(-1, 0.5)).toBe(-1);
    expect(to.parsePercentInput_(-1.01, 0.5)).toBe(0.5);
    expect(to.parsePercentInput_(null, 0.5)).toBe(0.5);
    expect(to.parsePercentInput_(undefined, 0.5)).toBe(0.5);
    expect(to.parsePercentInput_("", 0.5)).toBe(0.5);
    expect(to.parsePercentInput_("abc", 0.5)).toBe(0.5);
    expect(to.parsePercentInput_(1.5, 1, 2)).toBe(1.5);
  });

  it("parses currency inputs, including separators and invalid values", () => {
    expect(to.parseCurrencyInput_(1234.56)).toBe(1234.56);
    expect(to.parseCurrencyInput_("$1,234.56")).toBe(1234.56);
    expect(to.parseCurrencyInput_("$ 1 234.56")).toBe(1234.56);
    expect(to.parseCurrencyInput_("  -$500 ")).toBe(-500);
    expect(to.parseCurrencyInput_("")).toBe(0);
    expect(to.parseCurrencyInput_(null)).toBe(0);
    expect(to.parseCurrencyInput_(undefined)).toBe(0);
    expect(to.parseCurrencyInput_("abc")).toBe(0);
    expect(to.parseCurrencyInput_(Number.NaN)).toBe(0);
  });

  it("parses lump-sum dates through explicit and fallback formats", () => {
    const cases = [
      ["2028-06", 2028, 6],
      ["2028/6", 2028, 6],
      ["06/2028", 2028, 6],
      ["2028-06-15", 2028, 6],
      ["June 2028", 2028, 6],
      ["2028-06-15T12:00:00Z", 2028, 6]
    ];

    for (const [input, year, month] of cases) {
      const parsed = to.parseLumpSumYearMonth_(input, spreadsheet);
      expect(parsed).toMatchObject({ year, month, ymStr: `${year}-06` });
      expect(formatInTimeZone(parsed.dateObj, TZ, "yyyy-MM-dd")).toBe(`${year}-06-01`);
    }

    const dateValue = to.makeSheetDate_(2028, 6, 1, spreadsheet);
    expect(to.parseLumpSumYearMonth_(dateValue, spreadsheet)).toMatchObject({
      year: 2028,
      month: 6,
      ymStr: "2028-06"
    });

    expect(to.parseLumpSumYearMonth_("2028-13", spreadsheet)).toBeNull();
    expect(to.parseLumpSumYearMonth_("2028-0", spreadsheet)).toBeNull();
    expect(to.parseLumpSumYearMonth_("1999-12", spreadsheet)).toBeNull();
    expect(to.parseLumpSumYearMonth_("2151-06", spreadsheet)).toBeNull();
    expect(to.parseLumpSumYearMonth_("not a date", spreadsheet)).toBeNull();
    expect(to.parseLumpSumYearMonth_("", spreadsheet)).toBeNull();
  });

  it("parses birth dates through explicit and fallback formats", () => {
    const cases = [
      ["1970-06-15", "1970-06-15"],
      ["06/15/1970", "1970-06-15"],
      ["June 15, 1970", "1970-06-15"],
      ["1970-06-15T12:00:00Z", "1970-06-15"]
    ];

    for (const [input, expected] of cases) {
      const parsed = to.parseLocalBirthDate_(input, spreadsheet);
      expect(formatInTimeZone(parsed, TZ, "yyyy-MM-dd")).toBe(expected);
    }

    const dateValue = to.makeSheetDate_(1970, 6, 15, spreadsheet);
    expect(formatInTimeZone(to.parseLocalBirthDate_(dateValue, spreadsheet), TZ, "yyyy-MM-dd")).toBe(
      "1970-06-15"
    );

    expect(to.parseLocalBirthDate_("June 15, 1919", spreadsheet)).toBeNull();
    expect(to.parseLocalBirthDate_("", spreadsheet)).toBeNull();
    expect(to.parseLocalBirthDate_("not a date", spreadsheet)).toBeNull();
  });

  it("normalizes date overflow instead of rejecting it", () => {
    const cases = [
      [[2025, 13, 1], "2026-01-01"],
      [[2025, 0, 1], "2024-12-01"],
      [[2025, 3, 0], "2025-02-28"],
      [[2024, 3, 0], "2024-02-29"],
      [[2025, 2, 31], "2025-03-03"]
    ];

    for (const [[year, month, day], expected] of cases) {
      const parsed = to.makeSheetDate_(year, month, day, spreadsheet);
      expect(formatInTimeZone(parsed, TZ, "yyyy-MM-dd")).toBe(expected);
    }
  });
});
