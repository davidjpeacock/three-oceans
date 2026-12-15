import type { Account, Person } from "../schema/scenario";
import type { DebtLoan } from "./debt";
import type { DrawdownAccount } from "./drawdown";
import { annualCpp, annualOas } from "./income";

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
 * Stable identities for columns that exist regardless of the scenario shape.
 * The id doubles as the translation key; the UI catalogue owns the text.
 */
export type CoreColumnKey =
  | "timeline.period"
  | "timeline.year"
  | "timeline.month"
  | "timeline.age"
  | "timeline.age.person2"
  | "portfolio.balance"
  | "portfolio.netFlow"
  | "portfolio.growth"
  | "summary.netIncome"
  | "series.targetNet"
  | "summary.totalGross"
  | "summary.tax"
  | "summary.portfolioWithdrawal"
  | "summary.totalEndBalance"
  | "gov.cpp"
  | "gov.oas"
  | "gov.cppDisability"
  | "gov.provincialSupport"
  | "gov.gis"
  | "gov.total"
  | "person.1.cpp"
  | "person.1.oas"
  | "person.1.tax"
  | "person.1.netIncome"
  | "person.2.cpp"
  | "person.2.oas"
  | "person.2.tax"
  | "person.2.netIncome"
  | "series.government"
  | "series.dbPension"
  | "series.lifDraw"
  | "series.rrifDraw"
  | "series.rrspDraw"
  | "series.rdspDraw"
  | "series.unlockedLiraDraw"
  | "series.tfsaDraw"
  | "series.totalGross"
  | "series.tax"
  | "series.netIncome"
  | "series.totalEndBalance"
  | "series.lifEndBalance"
  | "series.rrifEndBalance"
  | "series.rrspEndBalance"
  | "series.rdspEndBalance"
  | "series.unlockedLiraEndBalance"
  | "series.tfsaEndBalance"
  | "pension.lifetime"
  | "pension.bridge"
  | "pension.total"
  | "debt.total.remainingDebt"
  | "debt.total.cumulativeInterest"
  | "debt.total.payment"
  | "debt.total.principal"
  | "debt.total.interest"
  | "debtBaseline.total.remainingDebt"
  | "debtBaseline.total.payment"
  | "debtBaseline.total.principal"
  | "debtBaseline.total.interest"
  | "debtBaseline.total.cumulativeInterest";

export type AccountColumnField = "balance" | "netFlow" | "growth";

export type AccountDrawField =
  | "startBalance"
  | "craMinRate"
  | "craMin"
  | "ldapMinRate"
  | "ldapMin"
  | "ldapMaxRate"
  | "ldapMax"
  | "lifMaxRate"
  | "minDraw"
  | "maxDraw"
  | "extraDraw"
  | "overflowDraw"
  | "endBalance"
  | "withdrawal";

export type DebtColumnField =
  | "paid"
  | "principal"
  | "interest"
  | "endBalance";

/**
 * Groups have a stable key so filtering and grouping never depend on display
 * text. Account groups keep the account data that the label needs.
 */
export type CoreGroupKey =
  | "timeline"
  | "summary"
  | "preRetirement"
  | "government"
  | "people"
  | "dbPension"
  | "chartSeries"
  | "debt"
  | "debtBaseline";

export type ColumnGroup =
  | { readonly kind: "core"; readonly key: CoreGroupKey }
  | { readonly kind: "account"; readonly id: string; readonly name: string };

export type ColumnLabel =
  | { readonly kind: "core"; readonly key: CoreColumnKey }
  | {
      readonly kind: "account";
      readonly name: string;
      readonly field: AccountColumnField;
    }
  | {
      readonly kind: "accountDraw";
      readonly name: string;
      readonly field: AccountDrawField;
    }
  | {
      readonly kind: "loan";
      readonly name: string;
      readonly field: DebtColumnField;
    }
  | {
      readonly kind: "loanBaseline";
      readonly name: string;
      readonly field: DebtColumnField;
    };

/**
 * The column registry owns every column position and output key. Desktop grids,
 * mobile cards, print, chart series, and CSV all filter and render from this one
 * description.
 */
export type Column = {
  readonly id: string;
  readonly label: ColumnLabel;
  readonly group: ColumnGroup;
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
  readonly persons: readonly Pick<Person, "id" | "cpp" | "oas">[];
  readonly loans: readonly DebtLoan[];
  readonly hasDbPensions: boolean;
};

export function columnGroupKey(group: ColumnGroup): string {
  return group.kind === "core" ? `core:${group.key}` : `account:${group.id}`;
}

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

type CoreColumnSpec = Omit<Column, "label" | "group"> & {
  readonly id: CoreColumnKey;
  readonly group: CoreGroupKey;
};

function coreColumn(spec: CoreColumnSpec): Column {
  return {
    ...spec,
    label: { kind: "core", key: spec.id },
    group: { kind: "core", key: spec.group },
  };
}

function addCoreColumn(
  add: (column: Column) => void,
  spec: CoreColumnSpec,
): void {
  add(coreColumn(spec));
}

const CORE_COLUMN_SPECS: readonly CoreColumnSpec[] = [
  {
    id: "timeline.period",
    group: "timeline",
    section: "accumulation",
    format: "period",
    mobile: 0,
    print: 0,
    defaultVisible: true,
  },
  {
    id: "timeline.year",
    group: "timeline",
    section: "drawdown",
    format: "text",
    mobile: 3,
    print: 0,
    defaultVisible: true,
  },
  {
    // Chart coordinate for monthly overview points, not a table column.
    id: "timeline.month",
    group: "timeline",
    section: "all",
    format: "text",
    mobile: 3,
    defaultVisible: false,
  },
  {
    // The frozen period/year column is its own group, so the group boundary in
    // the header row is also the frozen-pane edge. The ages belong with the
    // summary columns.
    id: "timeline.age",
    group: "summary",
    section: "all",
    format: "age",
    mobile: 0,
    print: 0,
    defaultVisible: true,
  },
  {
    // Only added for two-person plans; both ages scroll with the summary.
    id: "timeline.age.person2",
    group: "summary",
    section: "all",
    format: "age",
    mobile: 3,
    print: 1,
    defaultVisible: true,
  },
  {
    id: "portfolio.balance",
    group: "summary",
    section: "all",
    format: "money",
    chart: "line",
    mobile: 1,
    print: 0,
    defaultVisible: true,
  },
  {
    id: "portfolio.netFlow",
    group: "preRetirement",
    section: "accumulation",
    format: "money",
    mobile: 3,
    defaultVisible: false,
  },
  {
    id: "portfolio.growth",
    group: "preRetirement",
    section: "accumulation",
    format: "money",
    mobile: 3,
    defaultVisible: false,
  },
  {
    id: "summary.netIncome",
    group: "summary",
    section: "drawdown",
    format: "money",
    chart: "line",
    mobile: 1,
    print: 0,
    defaultVisible: true,
  },
  {
    id: "series.targetNet",
    group: "summary",
    section: "drawdown",
    format: "money",
    chart: "line",
    mobile: 2,
    print: 0,
    defaultVisible: true,
  },
  {
    id: "summary.totalGross",
    group: "summary",
    section: "drawdown",
    format: "money",
    mobile: 2,
    print: 0,
    defaultVisible: true,
  },
  {
    id: "summary.tax",
    group: "summary",
    section: "drawdown",
    format: "money",
    mobile: 2,
    print: 0,
    defaultVisible: true,
  },
  {
    id: "summary.portfolioWithdrawal",
    group: "summary",
    section: "drawdown",
    format: "money",
    mobile: 3,
    defaultVisible: false,
  },
  {
    id: "summary.totalEndBalance",
    group: "summary",
    section: "drawdown",
    format: "money",
    mobile: 3,
    defaultVisible: false,
  },
  {
    id: "gov.cpp",
    group: "government",
    section: "drawdown",
    format: "money",
    mobile: 2,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "gov.oas",
    group: "government",
    section: "drawdown",
    format: "money",
    mobile: 2,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "gov.cppDisability",
    group: "government",
    section: "drawdown",
    format: "money",
    mobile: 2,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "gov.provincialSupport",
    group: "government",
    section: "drawdown",
    format: "money",
    mobile: 2,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "gov.gis",
    group: "government",
    section: "drawdown",
    format: "money",
    mobile: 2,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "gov.total",
    group: "government",
    section: "drawdown",
    format: "money",
    mobile: 2,
    print: 0,
    defaultVisible: true,
  },
  {
    id: "person.1.cpp",
    group: "people",
    section: "drawdown",
    format: "money",
    mobile: 3,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "person.1.oas",
    group: "people",
    section: "drawdown",
    format: "money",
    mobile: 3,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "person.1.tax",
    group: "people",
    section: "drawdown",
    format: "money",
    mobile: 3,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "person.1.netIncome",
    group: "people",
    section: "drawdown",
    format: "money",
    mobile: 3,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "person.2.cpp",
    group: "people",
    section: "drawdown",
    format: "money",
    mobile: 3,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "person.2.oas",
    group: "people",
    section: "drawdown",
    format: "money",
    mobile: 3,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "person.2.tax",
    group: "people",
    section: "drawdown",
    format: "money",
    mobile: 3,
    print: 2,
    defaultVisible: true,
  },
  {
    id: "person.2.netIncome",
    group: "people",
    section: "drawdown",
    format: "money",
    mobile: 3,
    print: 2,
    defaultVisible: true,
  },
];

function drawFields(type: DrawdownAccount["type"]): AccountDrawField[] {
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
  if (type === "RDSP") {
    return [
      "startBalance",
      "ldapMinRate",
      "ldapMin",
      "ldapMaxRate",
      "ldapMax",
      "extraDraw",
      "overflowDraw",
      "endBalance",
    ];
  }
  return ["startBalance", "withdrawal", "endBalance"];
}

const SERIES_COLUMNS: ReadonlyArray<
  readonly [CoreColumnKey, ColumnChart | undefined]
> = [
  ["series.government", "bar"],
  ["series.dbPension", "bar"],
  ["series.lifDraw", "bar"],
  ["series.rrifDraw", "bar"],
  ["series.rrspDraw", "bar"],
  ["series.unlockedLiraDraw", "bar"],
  ["series.rdspDraw", "bar"],
  ["series.tfsaDraw", "bar"],
  ["series.totalGross", "bar"],
  ["series.tax", "bar"],
  ["series.netIncome", "line"],
  ["series.targetNet", "line"],
  ["series.totalEndBalance", "line"],
  ["series.lifEndBalance", "line"],
  ["series.rrifEndBalance", "line"],
  ["series.rrspEndBalance", "line"],
  ["series.unlockedLiraEndBalance", "line"],
  ["series.rdspEndBalance", "line"],
  ["series.tfsaEndBalance", "line"],
];

const DEBT_FIELDS: readonly DebtColumnField[] = [
  "paid",
  "principal",
  "interest",
  "endBalance",
];

export function buildColumnRegistry(input: ColumnRegistryInput): Column[] {
  const columns: Column[] = [];
  const seen = new Set<string>();
  const add = (column: Column) => {
    if (seen.has(column.id)) return;
    seen.add(column.id);
    columns.push(column);
  };

  const hasDrawdown =
    input.drawdownAccounts.length > 0 || input.hasDbPensions;
  const hasPartner = input.persons.length > 1;

  CORE_COLUMN_SPECS.forEach((spec) => {
    if (spec.id === "timeline.age.person2" && !hasPartner) return;
    if (spec.id.startsWith("person.")) {
      if (!hasPartner || !hasDrawdown) return;
      const person = input.persons[spec.id.startsWith("person.1") ? 0 : 1];
      if (!person) return;
      if (spec.id.endsWith(".cpp") && annualCpp(person) <= 0) return;
      if (spec.id.endsWith(".oas") && annualOas(person) <= 0) return;
    }
    addCoreColumn(add, spec);
  });

  const hasUnlockedLira = input.drawdownAccounts.some(
    (account) => account.qualifier === "unlocked",
  );

  if (hasDrawdown) {
    SERIES_COLUMNS.forEach(([id, chart]) => {
      if (id === "series.dbPension" && !input.hasDbPensions) return;
      if (id.startsWith("series.unlockedLira") && !hasUnlockedLira) return;
      addCoreColumn(add, {
        id,
        group: "chartSeries",
        section: "drawdown",
        format: "money",
        ...(chart ? { chart } : {}),
        mobile: 3,
        defaultVisible: false,
      });
    });
  }

  if (input.hasDbPensions) {
    addCoreColumn(add, {
      id: "pension.lifetime",
      group: "dbPension",
      section: "drawdown",
      format: "money",
      mobile: 2,
      print: 2,
      defaultVisible: true,
    });
    addCoreColumn(add, {
      id: "pension.bridge",
      group: "dbPension",
      section: "drawdown",
      format: "money",
      mobile: 2,
      print: 2,
      defaultVisible: true,
    });
    addCoreColumn(add, {
      id: "pension.total",
      group: "dbPension",
      section: "drawdown",
      format: "money",
      mobile: 2,
      print: 0,
      defaultVisible: true,
    });
  }

  input.accounts.forEach((account) => {
    const group: ColumnGroup = {
      kind: "account",
      id: account.id,
      name: account.name,
    };
    add({
      id: accountColumnId(account.id, "balance"),
      label: { kind: "account", name: account.name, field: "balance" },
      group,
      section: "accumulation",
      format: "money",
      chart: "line",
      mobile: 3,
      defaultVisible: true,
    });
    add({
      id: accountColumnId(account.id, "netFlow"),
      label: { kind: "account", name: account.name, field: "netFlow" },
      group,
      section: "accumulation",
      format: "money",
      mobile: 3,
      defaultVisible: true,
    });
    add({
      id: accountColumnId(account.id, "growth"),
      label: { kind: "account", name: account.name, field: "growth" },
      group,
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
        label: { kind: "accountDraw", name: account.name, field },
        group: { kind: "account", id: account.key, name: account.name },
        section: "drawdown",
        format:
          field === "craMinRate" ||
          field === "lifMaxRate" ||
          field === "ldapMinRate" ||
          field === "ldapMaxRate"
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
      DEBT_FIELDS.forEach((field) => {
        add({
          id: debtColumnId(loan.id, field),
          label: { kind: "loan", name: loan.name, field },
          group: { kind: "core", key: "debt" },
          section: "all",
          format: "money",
          mobile: 3,
          defaultVisible: true,
        });
      });
      DEBT_FIELDS.forEach((field) => {
        add({
          id: baselineDebtColumnId(loan.id, field),
          label: { kind: "loanBaseline", name: loan.name, field },
          group: { kind: "core", key: "debtBaseline" },
          section: "all",
          format: "money",
          ...(field === "endBalance" ? { chart: "line" as const } : {}),
          mobile: 3,
          defaultVisible: false,
        });
      });
    });

    addCoreColumn(add, {
      id: "debt.total.remainingDebt",
      group: "debt",
      section: "all",
      format: "money",
      chart: "area",
      mobile: 2,
      print: 0,
      defaultVisible: true,
    });
    addCoreColumn(add, {
      id: "debt.total.cumulativeInterest",
      group: "debt",
      section: "all",
      format: "money",
      chart: "line",
      mobile: 2,
      print: 0,
      defaultVisible: true,
    });
    addCoreColumn(add, {
      id: "debt.total.payment",
      group: "debt",
      section: "all",
      format: "money",
      mobile: 3,
      defaultVisible: false,
    });
    addCoreColumn(add, {
      id: "debt.total.principal",
      group: "debt",
      section: "all",
      format: "money",
      mobile: 3,
      defaultVisible: false,
    });
    addCoreColumn(add, {
      id: "debt.total.interest",
      group: "debt",
      section: "all",
      format: "money",
      mobile: 3,
      defaultVisible: false,
    });
    addCoreColumn(add, {
      id: "debtBaseline.total.remainingDebt",
      group: "debtBaseline",
      section: "all",
      format: "money",
      chart: "line",
      mobile: 3,
      defaultVisible: false,
    });
    addCoreColumn(add, {
      id: "debtBaseline.total.payment",
      group: "debtBaseline",
      section: "all",
      format: "money",
      mobile: 3,
      defaultVisible: false,
    });
    addCoreColumn(add, {
      id: "debtBaseline.total.principal",
      group: "debtBaseline",
      section: "all",
      format: "money",
      mobile: 3,
      defaultVisible: false,
    });
    addCoreColumn(add, {
      id: "debtBaseline.total.interest",
      group: "debtBaseline",
      section: "all",
      format: "money",
      mobile: 3,
      defaultVisible: false,
    });
    addCoreColumn(add, {
      id: "debtBaseline.total.cumulativeInterest",
      group: "debtBaseline",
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
