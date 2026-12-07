import type { ColumnFormat } from "../model/columns";
import { DEFAULT_LOCALE, type Locale } from "./i18n/locale";

export type Formatters = {
  readonly money: (value: number) => string;
  readonly compactMoney: (value: number) => string;
  readonly percent: (value: number) => string;
  readonly timestamp: (value: string) => string;
  readonly yearMonth: (ym: string) => string;
  readonly period: (value: string) => string;
  readonly year: (value: number) => string;
  readonly value: (
    value: string | number | boolean | undefined,
    format: ColumnFormat,
  ) => string;
};

function finite(value: number): number {
  return Number.isFinite(value) ? value : 0;
}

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

export function createFormatters(locale: Locale): Formatters {
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "CAD",
    maximumFractionDigits: 0,
  });

  const compactMoney = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "CAD",
    notation: "compact",
    maximumFractionDigits: 1,
  });

  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 2,
  });

  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const longMonthYear = new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const shortMonthYear = new Intl.DateTimeFormat(locale, {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });

  const formatTimestamp = (value: string): string => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : dateTime.format(date);
  };

  const formatMoney = (value: number): string => money.format(finite(value));
  const formatCompactMoney = (value: number): string =>
    compactMoney.format(finite(value));
  const formatPercent = (value: number): string =>
    percent.format(finite(value));

  /** Long month and year for a monthly row; a bare year for an annual row. */
  const formatPeriod = (value: string): string => {
    const parsed = parseYearMonth(value);
    return parsed
      ? longMonthYear.format(utcMonth(parsed.year, parsed.month))
      : value;
  };

  /** Short month and year, used in summaries and captions. */
  const formatYearMonth = (ym: string): string => {
    const parsed = parseYearMonth(ym);
    return parsed
      ? shortMonthYear.format(utcMonth(parsed.year, parsed.month))
      : ym;
  };

  const formatYear = (value: number): string => String(Math.round(value));

  const formatValue = (
    value: string | number | boolean | undefined,
    format: ColumnFormat,
  ): string => {
    if (value === undefined || value === "") return "—";

    if (format === "money") return formatMoney(Number(value));
    if (format === "percent") return formatPercent(Number(value));
    if (format === "age") return String(Math.round(Number(value)));
    if (format === "period") return formatPeriod(String(value));
    return String(value);
  };

  return {
    money: formatMoney,
    compactMoney: formatCompactMoney,
    percent: formatPercent,
    timestamp: formatTimestamp,
    yearMonth: formatYearMonth,
    period: formatPeriod,
    year: formatYear,
    value: formatValue,
  };
}

const FORMATTERS = new Map<Locale, Formatters>();

export function formattersFor(locale: Locale): Formatters {
  const cached = FORMATTERS.get(locale);
  if (cached) return cached;
  const created = createFormatters(locale);
  FORMATTERS.set(locale, created);
  return created;
}

export const DEFAULT_FORMATTERS = formattersFor(DEFAULT_LOCALE);

/*
 * Temporary bound English helpers kept while the UI migrates to useFormatters.
 * New code should take the formatters from the locale context.
 */
export const formatTimestamp = (value: string): string =>
  DEFAULT_FORMATTERS.timestamp(value);

export const formatMoney = (value: number): string =>
  DEFAULT_FORMATTERS.money(value);

export const formatCompactMoney = (value: number): string =>
  DEFAULT_FORMATTERS.compactMoney(value);

export const formatPercent = (value: number): string =>
  DEFAULT_FORMATTERS.percent(value);

export const formatPeriod = (value: string): string =>
  DEFAULT_FORMATTERS.period(value);

export const formatYearMonth = (ym: string): string =>
  DEFAULT_FORMATTERS.yearMonth(ym);

export const formatYear = (value: number): string =>
  DEFAULT_FORMATTERS.year(value);

export function formatValue(
  value: string | number | boolean | undefined,
  format: ColumnFormat,
): string {
  return DEFAULT_FORMATTERS.value(value, format);
}

export function formatAge(age: number): string {
  return `Age ${Math.round(age)}`;
}
