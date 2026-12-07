import type { ColumnFormat } from "../model/columns";

const money = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  maximumFractionDigits: 0,
});

const compactMoney = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
  notation: "compact",
  maximumFractionDigits: 1,
});

const percent = new Intl.NumberFormat("en-CA", {
  style: "percent",
  maximumFractionDigits: 2,
});

const dateTime = new Intl.DateTimeFormat("en-CA", {
  dateStyle: "medium",
  timeStyle: "short",
});

const monthYear = new Intl.DateTimeFormat("en-CA", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const shortMonthYear = new Intl.DateTimeFormat("en-CA", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function parseYearMonth(value: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  return { year, month };
}

function utcMonth(year: number, month: number): Date {
  return new Date(Date.UTC(year, month - 1, 1));
}

export function formatTimestamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateTime.format(date);
}

export function formatMoney(value: number): string {
  return money.format(Number.isFinite(value) ? value : 0);
}

export function formatCompactMoney(value: number): string {
  return compactMoney.format(Number.isFinite(value) ? value : 0);
}

export function formatPercent(value: number): string {
  return percent.format(Number.isFinite(value) ? value : 0);
}

/** Long month and year for a monthly row; a bare year for an annual row. */
export function formatPeriod(value: string): string {
  const parsed = parseYearMonth(value);
  return parsed ? monthYear.format(utcMonth(parsed.year, parsed.month)) : value;
}

/** Short month and year, used in summaries and captions. */
export function formatYearMonth(ym: string): string {
  const parsed = parseYearMonth(ym);
  return parsed
    ? shortMonthYear.format(utcMonth(parsed.year, parsed.month))
    : ym;
}

export function formatYear(value: number): string {
  return String(Math.round(value));
}

export function formatValue(
  value: string | number | boolean | undefined,
  format: ColumnFormat,
): string {
  if (value === undefined || value === "") return "—";

  if (format === "money") {
    return formatMoney(Number(value));
  }
  if (format === "percent") {
    return formatPercent(Number(value));
  }
  if (format === "age") {
    return String(Math.round(Number(value)));
  }
  if (format === "period") {
    return formatPeriod(String(value));
  }
  return String(value);
}

export function formatAge(age: number): string {
  return `Age ${Math.round(age)}`;
}
