import type { Account } from "../schema/scenario";
import type { DebtLoan } from "./debt";
import type { DrawdownAccount } from "./drawdown";

export type ColumnFormat = "money" | "percent" | "age" | "period" | "text";
export type ColumnChart = "line" | "bar" | "area";
export type ColumnSection = "accumulation" | "drawdown" | "all";
export type ColumnSurface = "desktop" | "mobile" | "print";

/**
 * 0 = always visible on mobile, 1 = primary mobile column, 2 = visible in the
 * mobile summary or print, 3 = desktop only.
 */
export type MobilePriority = 0 | 1 | 2 | 3;

/**
 * 0 = always in the print projection, 1 = preferred when the page allows it,
 * 2 = component column omitted from print in favour of its total. When a
 * column omits this field, print falls back to the mobile priority: columns
 * ranked 0-2 print, desktop-only columns do not.
 */
export type PrintPriority = 0 | 1 | 2;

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
  readonly print?: PrintPriority;
  readonly defaultVisible: boolean;
};

export type ColumnRegistryInput = {
  readonly accounts: readonly Account[];
  readonly drawdownAccounts: readonly DrawdownAccount[];
  readonly loans: readonly DebtLoan[];
  readonly hasDbPensions: boolean;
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
    id: "timeline.period",
    label: "Period",
    group: "Timeline",
    section: "all",
    format: "period",
    mobile: 0,
    print: 0,
    defaultVisible: true,
  },
  {
    id: "timeline.year",
    label: "Year",
    group: "Timeline",
    section: "all",
    format: "text",
    mobile: 3,
    defaultVisible: true,
  },
  {
    // Chart coordinate for monthly overview points, not a table column.
    id: "timeline.month",
    label: "Month",
    group: "Timeline",
    section: "all",
    format: "text",
    mobile: 3,
    defaultVisible: false,
  },
  {
    id: "timeline.age",
    label: "Age",
    group: "Timeline",
    section: "all",
    format: "age",
    mobile: 0,
    print: 0,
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
    print: 0,
    defaultVisible: true,
  },
  {
    id: "portfolio.netFlow",
    label: "Portfolio cash flow",
    group: "Pre-retirement",
    section: "accumulation",
    format: "money",
    mobile: 3,
    defaultVisible: false,
  },
  {
    id: "portfolio.growth",
    label: "Portfolio growth",
    group: "Pre-retirement",
    section: "accumulation",
    format: "money",
    mobile: 3,
    defaultVisible: false,
  },
  {
    id: "summary.netIncome",
    label: "After-tax income",
    group: "Summary",
    section: "drawdown",
    format: "money",
    chart: "line",
    mobile: 1,
    print: 0,
    defaultVisible: true,
  },
  {
    id: "series.targetNet",
    label: "Target after-tax income",
    group: "Summary",
    section: "drawdown",
    format: "money",
    chart: "line",
    mobile: 2,
    print: 0,
    defaultVisible: true,
  },
  {
    id: "summary.totalGross",
    label: "Total gross income",
    group: "Summary",
    section: "drawdown",
    format: "money",
    mobile: 2,
    print: 0,
    defaultVisible: true,
  },
  {
    id: "summary.tax",
    label: "Estimated tax",
    group: "Summary",
    section: "drawdown",
    format: "money",
    mobile: 2,
    print: 0,
    defaultVisible: true,
  },
  {
    id: "summary.portfolioWithdrawal",
    label: "Portfolio withdrawal",
    group: "Summary",
    section: "drawdown",
    format: "money",
    mobile: 3,
    defaultVisible: false,
  },
  {
    id: "summary.totalEndBalance",
    label: "Remaining portfolio",
    group: "Summary",
    section: "drawdown",
    format: "money",
    mobile: 3,
    defaultVisible: false,
  },
  {
    id: "gov.cpp",
    label: "CPP/QPP",
    group: "Government",
    section: "drawdown",
    format: "money",
    mobile: 2,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "gov.oas",
    label: "OAS",
    group: "Government",
    section: "drawdown",
    format: "money",
    mobile: 2,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "gov.total",
    label: "Government benefits",
    group: "Government",
    section: "drawdown",
    format: "money",
    mobile: 2,
    print: 0,
    defaultVisible: true,
  },
];

const DRAW_FIELD_LABELS: Readonly<Record<string, string>> = {
  startBalance: "Starting balance",
  craMinRate: "CRA minimum %",
  craMin: "CRA minimum",
  lifMaxRate: "LIF maximum %",
  minDraw: "Minimum draw",
  maxDraw: "LIF maximum",
  extraDraw: "Extra draw",
  overflowDraw: "Overflow draw",
  endBalance: "Ending balance",
  withdrawal: "TFSA withdrawal",
};

function drawFields(type: DrawdownAccount["type"]): string[] {
  if (type === "RRSP" || type === "RRIF") {
    return [
      "startBalance",
      "craMinRate",
      "craMin",
      "extraDraw",
      "overflowDraw",
      "endBalance",
    ];
  }
  if (type === "LIF" || type === "LIRA") {
    return [
      "startBalance",
      "craMinRate",
      "lifMaxRate",
      "minDraw",
      "maxDraw",
      "extraDraw",
      "overflowDraw",
      "endBalance",
    ];
  }
  return ["startBalance", "withdrawal", "endBalance"];
}

export function buildColumnRegistry(input: ColumnRegistryInput): Column[] {
  const columns: Column[] = [];
  const seen = new Set<string>();
  const add = (column: Column) => {
    if (seen.has(column.id)) return;
    seen.add(column.id);
    columns.push(column);
  };

  CORE_COLUMNS.forEach(add);

  const hasDrawdown =
    input.drawdownAccounts.length > 0 || input.hasDbPensions;

  if (hasDrawdown) {
    const series: Array<[string, string, ColumnChart | undefined]> = [
      ["series.government", "Government benefits", "bar"],
      ["series.dbPension", "DB pension", "bar"],
      ["series.lifDraw", "LIF draw", "bar"],
      ["series.rrifDraw", "RRIF draw", "bar"],
      ["series.rrspDraw", "RRSP draw", "bar"],
      ["series.tfsaDraw", "TFSA draw", "bar"],
      ["series.totalGross", "Total gross", "bar"],
      ["series.tax", "Tax", "bar"],
      ["series.netIncome", "Net income", "line"],
      ["series.targetNet", "Target net income", "line"],
      ["series.totalEndBalance", "Total ending balance", "line"],
      ["series.lifEndBalance", "LIF ending balance", "line"],
      ["series.rrifEndBalance", "RRIF ending balance", "line"],
      ["series.rrspEndBalance", "RRSP ending balance", "line"],
      ["series.tfsaEndBalance", "TFSA ending balance", "line"],
    ];

    series.forEach(([id, label, chart]) => {
      if (id === "series.dbPension" && !input.hasDbPensions) return;
      add({
        id,
        label,
        group: "Chart series",
        section: "drawdown",
        format: "money",
        ...(chart ? { chart } : {}),
        mobile: 3,
        defaultVisible: false,
      });
    });
  }

  if (input.hasDbPensions) {
    add({
      id: "pension.lifetime",
      label: "DB lifetime",
      group: "DB Pension",
      section: "drawdown",
      format: "money",
      mobile: 2,
      print: 2,
      defaultVisible: true,
    });
    add({
      id: "pension.bridge",
      label: "DB bridge",
      group: "DB Pension",
      section: "drawdown",
      format: "money",
      mobile: 2,
      print: 2,
      defaultVisible: true,
    });
    add({
      id: "pension.total",
      label: "DB pension total",
      group: "DB Pension",
      section: "drawdown",
      format: "money",
      mobile: 2,
      print: 0,
      defaultVisible: true,
    });
  }

  input.accounts.forEach((account) => {
    add({
      id: accountColumnId(account.id, "balance"),
      label: `${account.name} balance`,
      group: "Pre-retirement",
      section: "accumulation",
      format: "money",
      chart: "line",
      mobile: 3,
      defaultVisible: true,
    });
    add({
      id: accountColumnId(account.id, "netFlow"),
      label: `${account.name} cash flow`,
      group: "Pre-retirement",
      section: "accumulation",
      format: "money",
      mobile: 3,
      defaultVisible: true,
    });
    add({
      id: accountColumnId(account.id, "growth"),
      label: `${account.name} growth`,
      group: "Pre-retirement",
      section: "accumulation",
      format: "money",
      mobile: 3,
      defaultVisible: true,
    });
  });

  input.drawdownAccounts.forEach((account) => {
    drawFields(account.type).forEach((field) => {
      add({
        id: `account.${account.key}.${field}`,
        label: `${account.name} ${DRAW_FIELD_LABELS[field] ?? field}`,
        group: account.name,
        section: "drawdown",
        format:
          field === "craMinRate" || field === "lifMaxRate"
            ? "percent"
            : "money",
        ...(field === "endBalance" ? { chart: "line" as const } : {}),
        mobile: 3,
        defaultVisible: true,
      });
    });
  });

  if (input.loans.length > 0) {
    input.loans.forEach((loan) => {
      const fields = ["paid", "principal", "interest", "endBalance"] as const;
      fields.forEach((field) => {
        add({
          id: debtColumnId(loan.id, field),
          label: `${loan.name} ${field === "endBalance" ? "ending balance" : field}`,
          group: "Debt",
          section: "all",
          format: "money",
          mobile: 3,
          defaultVisible: true,
        });
      });
      fields.forEach((field) => {
        add({
          id: baselineDebtColumnId(loan.id, field),
          label: `${loan.name} minimums-only ${field === "endBalance" ? "balance" : field}`,
          group: "Debt baseline",
          section: "all",
          format: "money",
          ...(field === "endBalance" ? { chart: "line" as const } : {}),
          mobile: 3,
          defaultVisible: false,
        });
      });
    });

    add({
      id: "debt.total.remainingDebt",
      label: "Debt remaining",
      group: "Debt",
      section: "all",
      format: "money",
      chart: "area",
      mobile: 2,
      print: 0,
      defaultVisible: true,
    });
    add({
      id: "debt.total.cumulativeInterest",
      label: "Cumulative debt interest",
      group: "Debt",
      section: "all",
      format: "money",
      chart: "line",
      mobile: 2,
      print: 0,
      defaultVisible: true,
    });
    add({
      id: "debt.total.payment",
      label: "Debt payment",
      group: "Debt",
      section: "all",
      format: "money",
      mobile: 3,
      defaultVisible: false,
    });
    add({
      id: "debt.total.principal",
      label: "Debt principal",
      group: "Debt",
      section: "all",
      format: "money",
      mobile: 3,
      defaultVisible: false,
    });
    add({
      id: "debt.total.interest",
      label: "Debt interest",
      group: "Debt",
      section: "all",
      format: "money",
      mobile: 3,
      defaultVisible: false,
    });
    add({
      id: "debtBaseline.total.remainingDebt",
      label: "Minimums-only remaining debt",
      group: "Debt baseline",
      section: "all",
      format: "money",
      chart: "line",
      mobile: 3,
      defaultVisible: false,
    });
    add({
      id: "debtBaseline.total.payment",
      label: "Minimums-only debt payment",
      group: "Debt baseline",
      section: "all",
      format: "money",
      mobile: 3,
      defaultVisible: false,
    });
    add({
      id: "debtBaseline.total.principal",
      label: "Minimums-only debt principal",
      group: "Debt baseline",
      section: "all",
      format: "money",
      mobile: 3,
      defaultVisible: false,
    });
    add({
      id: "debtBaseline.total.interest",
      label: "Minimums-only debt interest",
      group: "Debt baseline",
      section: "all",
      format: "money",
      mobile: 3,
      defaultVisible: false,
    });
    add({
      id: "debtBaseline.total.cumulativeInterest",
      label: "Minimums-only cumulative interest",
      group: "Debt baseline",
      section: "all",
      format: "money",
      mobile: 3,
      defaultVisible: false,
    });
  }

  return columns;
}

export function columnsForSection(
  columns: readonly Column[],
  section: Exclude<ColumnSection, "all">,
): Column[] {
  return columns.filter(
    (column) => column.section === "all" || column.section === section,
  );
}

function printPriorityFor(column: Column): PrintPriority {
  return column.print ?? (column.mobile <= 2 ? 0 : 2);
}

export function columnsForSurface(
  columns: readonly Column[],
  surface: ColumnSurface,
): Column[] {
  const visible = columns.filter((column) => column.defaultVisible);
  if (surface === "desktop") return visible;
  if (surface === "mobile") {
    return visible.filter((column) => column.mobile <= 1);
  }
  return visible.filter((column) => printPriorityFor(column) < 2);
}
