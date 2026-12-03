import { describe, expect, it } from "vitest";

import {
  parseCurrencyInput,
  parseLocalDate,
  parsePercentInput,
  parseYearMonth,
} from "../../src/model/parse";

describe("parser specification", () => {
  it("parses percent inputs, including boundaries and invalid values", () => {
    expect(parsePercentInput(0, 0.5)).toBe(0);
    expect(parsePercentInput(0.07, 0.5)).toBe(0.07);
    expect(parsePercentInput("0.07", 0.5)).toBe(0.07);
    expect(parsePercentInput(7, 0.5)).toBe(0.07);
    expect(parsePercentInput("7%", 0.5)).toBe(0.07);
    expect(parsePercentInput(" 7 % ", 0.5)).toBe(0.07);
    expect(parsePercentInput(100, 0.5)).toBe(1);
    expect(parsePercentInput(101, 0.5)).toBe(0.5);
    expect(parsePercentInput(100.5, 0.5)).toBe(0.5);
    expect(parsePercentInput(-1, 0.5)).toBe(-1);
    expect(parsePercentInput(-1.01, 0.5)).toBe(0.5);
    expect(parsePercentInput(null, 0.5)).toBe(0.5);
    expect(parsePercentInput(undefined, 0.5)).toBe(0.5);
    expect(parsePercentInput("", 0.5)).toBe(0.5);
    expect(parsePercentInput("abc", 0.5)).toBe(0.5);
    expect(parsePercentInput(1.5, 1, 2)).toBe(1.5);
    expect(parsePercentInput("abc")).toBeUndefined();
  });

  it("parses currency inputs, including separators and invalid values", () => {
    expect(parseCurrencyInput(1234.56)).toBe(1234.56);
    expect(parseCurrencyInput("$1,234.56")).toBe(1234.56);
    expect(parseCurrencyInput("$ 1 234.56")).toBe(1234.56);
    expect(parseCurrencyInput("  -$500 ")).toBe(-500);
    expect(parseCurrencyInput("")).toBe(0);
    expect(parseCurrencyInput(null)).toBe(0);
    expect(parseCurrencyInput(undefined)).toBe(0);
    expect(parseCurrencyInput("abc")).toBe(0);
    expect(parseCurrencyInput(Number.NaN)).toBe(0);
  });

  it("parses lump-sum months through explicit string formats", () => {
    const cases: Array<[string, number, number]> = [
      ["2028-06", 2028, 6],
      ["2028/6", 2028, 6],
      ["06/2028", 2028, 6],
      ["2028-06-15", 2028, 6],
      ["June 2028", 2028, 6],
      ["2028-06-15T12:00:00Z", 2028, 6],
    ];

    for (const [input, year, month] of cases) {
      expect(parseYearMonth(input)).toEqual({
        year,
        month,
        ym: `${year}-06`,
      });
    }

    expect(parseYearMonth("2028-13")).toBeNull();
    expect(parseYearMonth("2028-0")).toBeNull();
    expect(parseYearMonth("1999-12")).toBeNull();
    expect(parseYearMonth("2151-06")).toBeNull();
    expect(parseYearMonth("not a date")).toBeNull();
    expect(parseYearMonth("")).toBeNull();
  });

  it("parses birth dates without a timezone-dependent Date fallback", () => {
    const cases: Array<[string, string]> = [
      ["1970-06-15", "1970-06-15"],
      ["06/15/1970", "1970-06-15"],
      ["June 15, 1970", "1970-06-15"],
      ["1970-06-15T12:00:00Z", "1970-06-15"],
    ];

    for (const [input, expected] of cases) {
      expect(parseLocalDate(input)?.iso).toBe(expected);
    }

    expect(parseLocalDate("June 15, 1919")).toBeNull();
    expect(parseLocalDate("")).toBeNull();
    expect(parseLocalDate("not a date")).toBeNull();
  });

  it("rejects invalid calendar dates instead of normalizing overflow", () => {
    expect(parseLocalDate("2025-02-29")).toBeNull();
    expect(parseLocalDate("2024-02-29")?.iso).toBe("2024-02-29");
    expect(parseLocalDate("2025-02-31")).toBeNull();
    expect(parseLocalDate("2025-13-01")).toBeNull();
    expect(parseLocalDate("2025-00-01")).toBeNull();
  });
});
