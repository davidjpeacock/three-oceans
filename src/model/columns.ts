export type ColumnFormat = "money" | "percent" | "age" | "text";
export type ColumnChart = "line" | "bar" | "area";
export type ColumnSection = "accumulation" | "drawdown" | "all";

/**
 * 0 = always visible on mobile, 1 = primary mobile column, 2 = visible in the
 * mobile summary, 3 = desktop only.
 */
export type MobilePriority = 0 | 1 | 2 | 3;

/**
 * The column registry replaces every positional `startCol` / `balCol` /
 * `chartDataStartColumn` in the old workbook code. Desktop grids, mobile cards,
 * print, chart series, and CSV all filter and render from this one description.
 */
export type Column = {
  readonly id: string;
  readonly label: string;
  readonly group: string;
  readonly section: ColumnSection;
  readonly format: ColumnFormat;
  readonly chart?: ColumnChart;
  readonly mobile: MobilePriority;
  readonly defaultVisible: boolean;
};

export function accountColumnId(accountId: string, field: string): string;
export function accountColumnId(
  accountId: string,
  field: string,
  qualifier: string,
): string;
export function accountColumnId(
  accountId: string,
  field: string,
  qualifier?: string,
): string {
  const prefix = qualifier
    ? `account.${accountId}.${qualifier}`
    : `account.${accountId}`;
  return `${prefix}.${field}`;
}

export function debtColumnId(loanId: string, field: string): string {
  return `debt.${loanId}.${field}`;
}

export function baselineDebtColumnId(loanId: string, field: string): string {
  return `debtBaseline.${loanId}.${field}`;
}

export const CORE_COLUMNS: readonly Column[] = [
  {
    id: "timeline.year",
    label: "Year",
    group: "Timeline",
    section: "all",
    format: "text",
    mobile: 0,
    defaultVisible: true,
  },
  {
    id: "timeline.age",
    label: "Age",
    group: "Timeline",
    section: "all",
    format: "age",
    mobile: 0,
    defaultVisible: true,
  },
  {
    id: "portfolio.balance",
    label: "Net worth",
    group: "Summary",
    section: "all",
    format: "money",
    chart: "line",
    mobile: 1,
    defaultVisible: true,
  },
  {
    id: "summary.afterTaxIncome",
    label: "After-tax income",
    group: "Summary",
    section: "drawdown",
    format: "money",
    chart: "line",
    mobile: 1,
    defaultVisible: true,
  },
  {
    id: "debt.remaining",
    label: "Debt remaining",
    group: "Debt",
    section: "all",
    format: "money",
    chart: "area",
    mobile: 2,
    defaultVisible: true,
  },
];
