import {
  addMonths,
  isValidLocalDate,
  localDate,
  yearMonth,
  type LocalDate,
  type YearMonth,
} from "./dates";

const MONTH_NAMES: Readonly<Record<string, number>> = {
  january: 1,
  jan: 1,
  february: 2,
  feb: 2,
  march: 3,
  mar: 3,
  april: 4,
  apr: 4,
  may: 5,
  june: 6,
  jun: 6,
  july: 7,
  jul: 7,
  august: 8,
  aug: 8,
  september: 9,
  sep: 9,
  sept: 9,
  october: 10,
  oct: 10,
  november: 11,
  nov: 11,
  december: 12,
  dec: 12,
};

function monthFromName(name: string): number | null {
  return MONTH_NAMES[name.toLowerCase().replace(/\.$/, "")] ?? null;
}

function validYearMonth(year: number, month: number): YearMonth | null {
  if (!Number.isInteger(year) || !Number.isInteger(month)) return null;
  if (year < 2000 || year > 2150 || month < 1 || month > 12) return null;
  return yearMonth(year, month);
}

/**
 * Parse a lump-sum month at the input boundary. Dates are strings end to end;
 * there is deliberately no `new Date(str)` fallback, which is timezone
 * dependent. Supported shapes are `YYYY-MM`, `YYYY/MM`, `YYYY-MM-DD`,
 * `MM/YYYY`, month-name forms such as `June 2028`, and ISO timestamps whose
 * date part is used.
 */
export function parseYearMonth(rawValue: unknown): YearMonth | null {
  if (rawValue === undefined || rawValue === null || rawValue === "") return null;
  const value = String(rawValue).trim();
  if (!value) return null;

  const yearFirst = /^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?(?:[T ].*)?$/.exec(
    value,
  );
  if (yearFirst) {
    return validYearMonth(Number(yearFirst[1]), Number(yearFirst[2]));
  }

  const monthFirst = /^(\d{1,2})[-/](\d{4})$/.exec(value);
  if (monthFirst) {
    return validYearMonth(Number(monthFirst[2]), Number(monthFirst[1]));
  }

  const named = /^([A-Za-z]+)\.?\s+(\d{4})$/.exec(value);
  if (named) {
    const month = monthFromName(named[1] ?? "");
    if (month !== null) {
      return validYearMonth(Number(named[2]), month);
    }
  }

  return null;
}

/**
 * Parse a birth date at the input boundary. Returns a real calendar date and
 * rejects invalid dates instead of normalizing overflow.
 */
export function parseLocalDate(rawValue: unknown): LocalDate | null {
  if (rawValue === undefined || rawValue === null || rawValue === "") return null;
  const value = String(rawValue).trim();
  if (!value) return null;

  let year: number | null = null;
  let month: number | null = null;
  let day: number | null = null;

  const yearFirst = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ].*)?$/.exec(
    value,
  );
  if (yearFirst) {
    year = Number(yearFirst[1]);
    month = Number(yearFirst[2]);
    day = Number(yearFirst[3]);
  } else {
    const monthFirst = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/.exec(value);
    if (monthFirst) {
      month = Number(monthFirst[1]);
      day = Number(monthFirst[2]);
      year = Number(monthFirst[3]);
    } else {
      const named = /^([A-Za-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(value);
      if (named) {
        month = monthFromName(named[1] ?? "");
        day = Number(named[2]);
        year = Number(named[3]);
      }
    }
  }

  if (year === null || month === null || day === null) return null;
  if (!isValidLocalDate(year, month, day)) return null;
  if (year < 1920 || year > 2150) return null;
  return localDate(year, month, day);
}

export function parseCurrencyInput(rawValue: unknown): number {
  if (rawValue === undefined || rawValue === null || rawValue === "") return 0;
  if (typeof rawValue === "number") {
    return Number.isNaN(rawValue) ? 0 : rawValue;
  }
  const cleaned = String(rawValue).replace(/[$,\s]/g, "");
  const value = Number(cleaned);
  return Number.isNaN(value) ? 0 : value;
}

export function parsePercentInput(
  rawValue: unknown,
  defaultValue?: number,
  maxDecimal = 1,
): number | undefined {
  if (rawValue === undefined || rawValue === null || rawValue === "") {
    return defaultValue;
  }
  let value =
    typeof rawValue === "string"
      ? Number(rawValue.replace("%", "").trim())
      : Number(rawValue);
  if (Number.isNaN(value)) return defaultValue;
  if (value > maxDecimal && Math.abs(value) <= 100) value /= 100;
  return value >= -1 && value <= maxDecimal ? value : defaultValue;
}

export function todayYearMonth(today: string): YearMonth {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
  if (!match) {
    throw new Error(`today must be a YYYY-MM-DD string, got ${today}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidLocalDate(year, month, day)) {
    throw new Error(`today is not a real calendar date: ${today}`);
  }
  return yearMonth(year, month);
}

export function projectionStartMonth(today: string): YearMonth {
  return addMonths(todayYearMonth(today), 1);
}
