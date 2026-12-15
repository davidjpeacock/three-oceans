import type {
  AccountColumnField,
  AccountDrawField,
  Column,
  ColumnGroup,
  CoreColumnKey,
  CoreGroupKey,
  DebtColumnField,
} from "../../model/columns";

export type ColumnMessages = {
  readonly core: Readonly<Record<CoreColumnKey, string>>;
  readonly accountField: Readonly<Record<AccountColumnField, string>>;
  readonly accountDrawField: Readonly<Record<AccountDrawField, string>>;
  readonly loanField: Readonly<Record<DebtColumnField, string>>;
  readonly loanBaselineField: Readonly<Record<DebtColumnField, string>>;
  readonly group: Readonly<Record<CoreGroupKey, string>>;
};

export const COLUMN_MESSAGES_EN = {
  core: {
    "timeline.period": "Period",
    "timeline.year": "Year",
    "timeline.month": "Month",
    "timeline.age": "Age",
    "timeline.age.person2": "Partner age",
    "portfolio.balance": "Portfolio balance",
    "portfolio.netFlow": "Portfolio cash flow",
    "portfolio.growth": "Portfolio growth",
    "summary.netIncome": "After-tax income",
    "series.targetNet": "Target after-tax income",
    "summary.totalGross": "Total gross income",
    "summary.tax": "Estimated tax",
    "summary.portfolioWithdrawal": "Portfolio withdrawal",
    "summary.totalEndBalance": "Remaining portfolio",
    "gov.cpp": "CPP/QPP",
    "gov.oas": "OAS",
    "gov.cppDisability": "CPP/QPP disability",
    "gov.provincialSupport": "Provincial disability support",
    "gov.gis": "GIS",
    "gov.total": "Government benefits",
    "person.1.cpp": "Your CPP/QPP",
    "person.1.oas": "Your OAS",
    "person.1.tax": "Your tax",
    "person.1.netIncome": "Your after-tax income",
    "person.2.cpp": "Partner CPP/QPP",
    "person.2.oas": "Partner OAS",
    "person.2.tax": "Partner tax",
    "person.2.netIncome": "Partner after-tax income",
    "series.government": "Government benefits",
    "series.dbPension": "DB pension",
    "series.lifDraw": "LIF draw",
    "series.rrifDraw": "RRIF draw",
    "series.rrspDraw": "RRSP draw",
    "series.rdspDraw": "RDSP draw",
    "series.unlockedLiraDraw": "Unlocked LIRA draw",
    "series.tfsaDraw": "TFSA draw",
    "series.totalGross": "Total gross",
    "series.tax": "Tax",
    "series.netIncome": "Net income",
    "series.totalEndBalance": "Total ending balance",
    "series.lifEndBalance": "LIF ending balance",
    "series.rrifEndBalance": "RRIF ending balance",
    "series.rrspEndBalance": "RRSP ending balance",
    "series.rdspEndBalance": "RDSP ending balance",
    "series.unlockedLiraEndBalance": "Unlocked LIRA ending balance",
    "series.tfsaEndBalance": "TFSA ending balance",
    "pension.lifetime": "DB lifetime",
    "pension.bridge": "DB bridge",
    "pension.total": "DB pension total",
    "debt.total.remainingDebt": "Debt remaining",
    "debt.total.cumulativeInterest": "Cumulative debt interest",
    "debt.total.payment": "Debt payment",
    "debt.total.principal": "Debt principal",
    "debt.total.interest": "Debt interest",
    "debtBaseline.total.remainingDebt": "Minimums-only remaining debt",
    "debtBaseline.total.payment": "Minimums-only debt payment",
    "debtBaseline.total.principal": "Minimums-only debt principal",
    "debtBaseline.total.interest": "Minimums-only debt interest",
    "debtBaseline.total.cumulativeInterest":
      "Minimums-only cumulative interest",
  },
  accountField: {
    balance: "balance",
    netFlow: "cash flow",
    growth: "growth",
  },
  accountDrawField: {
    startBalance: "Starting balance",
    craMinRate: "CRA minimum %",
    craMin: "CRA minimum",
    ldapMinRate: "LDAP minimum %",
    ldapMin: "LDAP minimum",
    ldapMaxRate: "LDAP maximum %",
    ldapMax: "LDAP maximum",
    lifMaxRate: "LIF maximum %",
    minDraw: "Minimum draw",
    maxDraw: "LIF maximum",
    extraDraw: "Extra draw",
    overflowDraw: "Overflow draw",
    endBalance: "Ending balance",
    withdrawal: "TFSA withdrawal",
  },
  loanField: {
    paid: "paid",
    principal: "principal",
    interest: "interest",
    endBalance: "ending balance",
  },
  loanBaselineField: {
    paid: "minimums-only paid",
    principal: "minimums-only principal",
    interest: "minimums-only interest",
    endBalance: "minimums-only balance",
  },
  group: {
    timeline: "Timeline",
    summary: "Summary",
    preRetirement: "Pre-retirement",
    government: "Government",
    people: "You & partner",
    dbPension: "DB Pension",
    chartSeries: "Chart series",
    debt: "Debt",
    debtBaseline: "Debt baseline",
  },
} satisfies ColumnMessages;

/**
 * The part of a label that names the value. Grouped columns put the account or
 * loan name in the group header, so the column header only needs this part.
 */
export function columnFieldLabel(
  column: Column,
  messages: ColumnMessages = COLUMN_MESSAGES_EN,
): string {
  const label = column.label;
  switch (label.kind) {
    case "core":
      return messages.core[label.key];
    case "account":
      return messages.accountField[label.field];
    case "accountDraw":
      return messages.accountDrawField[label.field];
    case "loan":
      return messages.loanField[label.field];
    case "loanBaseline":
      return messages.loanBaselineField[label.field];
  }
}

/**
 * The full label, including the account or loan name. Use this for print, cards,
 * accessible names, and any surface without a group header.
 */
export function columnLabel(
  column: Column,
  messages: ColumnMessages = COLUMN_MESSAGES_EN,
): string {
  const field = columnFieldLabel(column, messages);
  return column.label.kind === "core"
    ? field
    : `${column.label.name} ${field}`;
}

export function columnGroupLabel(
  group: ColumnGroup,
  messages: ColumnMessages = COLUMN_MESSAGES_EN,
): string {
  return group.kind === "core" ? messages.group[group.key] : group.name;
}
