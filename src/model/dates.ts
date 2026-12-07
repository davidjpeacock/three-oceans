export type YearMonth = {
  readonly year: number;
  readonly month: number;
  readonly ym: string;
};

export type LocalDate = {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly iso: string;
};

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export function monthLabel(value: YearMonth): string {
  return `${MONTH_NAMES[value.month - 1] ?? ""} ${value.year}`;
}

export function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

export function isValidLocalDate(
  year: number,
  month: number,
  day: number,
): boolean {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}

export function formatYearMonth(year: number, month: number): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
}

export function formatLocalDate(
  year: number,
  month: number,
  day: number,
): string {
  return `${formatYearMonth(year, month)}-${String(day).padStart(2, "0")}`;
}

export function yearMonth(year: number, month: number): YearMonth {
  return { year, month, ym: formatYearMonth(year, month) };
}

export function localDate(year: number, month: number, day: number): LocalDate {
  return { year, month, day, iso: formatLocalDate(year, month, day) };
}

export function monthIndex(value: YearMonth): number {
  return value.year * 12 + (value.month - 1);
}

export function addMonths(value: YearMonth, months: number): YearMonth {
  const total = monthIndex(value) + months;
  const year = Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12 + 1;
  return yearMonth(year, month);
}

export function monthsBetween(from: YearMonth, to: YearMonth): number {
  return monthIndex(to) - monthIndex(from);
}

export function isBornJanuaryFirst(birthDate: LocalDate): boolean {
  return birthDate.month === 1 && birthDate.day === 1;
}

/** Age on a specific calendar date, using birthdays as the age boundary. */
export function ageOnDate(birthDate: LocalDate, date: LocalDate): number {
  const beforeBirthday =
    date.month < birthDate.month ||
    (date.month === birthDate.month && date.day < birthDate.day);
  return date.year - birthDate.year - (beforeBirthday ? 1 : 0);
}

/** Age on January 1 of a calendar year. */
export function ageOnJanuaryFirst(
  birthDate: LocalDate,
  calendarYear: number,
): number {
  return calendarYear - birthDate.year - (isBornJanuaryFirst(birthDate) ? 0 : 1);
}

export function turnedAgeForYear(birthDate: LocalDate, age: number): number {
  return age + (isBornJanuaryFirst(birthDate) ? 0 : 1);
}

export function firstDrawdownYear(
  birthDate: LocalDate,
  startAge: number,
): number {
  return birthDate.year + startAge + (isBornJanuaryFirst(birthDate) ? 0 : 1);
}

export function inflationFactorForYear(
  inflationRate: number,
  calendarYear: number,
  baseCalendarYear: number,
): number {
  return Math.pow(1 + inflationRate, Math.max(0, calendarYear - baseCalendarYear));
}
