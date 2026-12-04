import type { ColumnFormat } from "../model/columns";
import { MONTH_NAMES } from "../model/dates";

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

export function formatYearMonth(ym: string): string {
  const [year, month] = ym.split("-");
  const monthName = MONTH_NAMES[Number(month) - 1];
  return monthName ? `${monthName.slice(0, 3)} ${year}` : ym;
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
  return String(value);
}

export function formatAge(age: number): string {
  return `Age ${Math.round(age)}`;
}
