import { describe, expect, it } from "vitest";

import {
  addMonths,
  firstDrawdownYear,
  formatLocalDate,
  inflationFactorForYear,
  isBornJanuaryFirst,
  isValidLocalDate,
  localDate,
  monthKey,
  monthsBetween,
  turnedAgeForYear,
  yearMonth,
} from "../../src/model/dates";
import {
  projectionStartMonth,
  todayYearMonth,
} from "../../src/model/parse";

describe("date helpers", () => {
  it("takes the month key from a full date", () => {
    expect(monthKey("2026-02-15")).toBe("2026-02");
  });

  it("normalizes month arithmetic across year boundaries", () => {
    expect(addMonths(yearMonth(2026, 1), 1).ym).toBe("2026-02");
    expect(addMonths(yearMonth(2026, 12), 1).ym).toBe("2027-01");
    expect(addMonths(yearMonth(2026, 1), -1).ym).toBe("2025-12");
    expect(addMonths(yearMonth(2026, 1), -13).ym).toBe("2024-12");
    expect(monthsBetween(yearMonth(2026, 1), yearMonth(2027, 3))).toBe(14);
    expect(monthsBetween(yearMonth(2027, 3), yearMonth(2026, 1))).toBe(-14);
  });

  it("builds the projection start month from today", () => {
    expect(todayYearMonth("2026-01-15").ym).toBe("2026-01");
    expect(projectionStartMonth("2026-01-15").ym).toBe("2026-02");
    expect(projectionStartMonth("2026-12-31").ym).toBe("2027-01");
  });

  it("rejects an invalid today value", () => {
    expect(() => todayYearMonth("2026-02-30")).toThrow();
    expect(() => todayYearMonth("not-a-date")).toThrow();
  });

  it("validates calendar dates and leap years", () => {
    expect(isValidLocalDate(2024, 2, 29)).toBe(true);
    expect(isValidLocalDate(2025, 2, 29)).toBe(false);
    expect(isValidLocalDate(2000, 2, 29)).toBe(true);
    expect(isValidLocalDate(1900, 2, 29)).toBe(false);
    expect(formatLocalDate(2026, 1, 5)).toBe("2026-01-05");
  });

  it("applies the January 1 age-turn rule", () => {
    const januaryFirst = localDate(1970, 1, 1);
    const decemberThirtyFirst = localDate(1970, 12, 31);

    expect(isBornJanuaryFirst(januaryFirst)).toBe(true);
    expect(isBornJanuaryFirst(decemberThirtyFirst)).toBe(false);
    expect(turnedAgeForYear(januaryFirst, 65)).toBe(65);
    expect(turnedAgeForYear(decemberThirtyFirst, 65)).toBe(66);
    expect(firstDrawdownYear(januaryFirst, 65)).toBe(2035);
    expect(firstDrawdownYear(decemberThirtyFirst, 65)).toBe(2036);
  });

  it("computes the indexed inflation factor without a clock", () => {
    expect(inflationFactorForYear(0.02, 2026, 2026)).toBe(1);
    expect(inflationFactorForYear(0.02, 2036, 2026)).toBeCloseTo(
      Math.pow(1.02, 10),
      12,
    );
    expect(inflationFactorForYear(0.02, 2020, 2026)).toBe(1);
  });
});
