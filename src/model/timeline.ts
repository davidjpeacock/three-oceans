import type { Scenario } from "../schema/scenario";
import { householdProvince, primaryPerson } from "./household";
import type { OutputValue } from "./output";
import type { Column } from "./columns";
import { buildColumnRegistry } from "./columns";
import type { DebtModel } from "./debt";
import type { DrawdownResult } from "./drawdown";
import type { ProjectionResult } from "./projection";
import { parseLocalDate } from "./parse";
import { ageOnJanuaryFirst } from "./dates";
import {
  monthlyPaymentEquivalent,
  type PaymentFrequency,
} from "./payments";
import {
  CRA_MINIMUM_TABLE_VERSION,
  GIS_2026,
  OAS_CLAWBACK_2026,
  TAX_CONFIG_2026,
} from "./tax-config";
import { ENGINE_VERSION } from "./version";

export type TimelineResolution = "monthly" | "annual";

export type TimelineRow = {
  readonly key: string;
  readonly resolution: TimelineResolution;
  readonly values: Readonly<Record<string, OutputValue>>;
};

export type TimelineMarker = {
  readonly year: number;
  readonly age: number;
  readonly period: string;
  readonly ym?: string;
};

export type TimelineChartPoint = {
  readonly year: number;
  readonly age: number;
  readonly netWorth: number;
};

export type DebtLoanPoint = {
  readonly loanId: string;
  readonly remainingDebt: number;
  readonly cumulativeInterest: number;
};

export type DebtChartPoint = {
  readonly ym: string;
  readonly year: number;
  readonly age: number;
  readonly remainingDebt: number;
  readonly baselineRemainingDebt: number;
  readonly cumulativeInterest: number;
  readonly loans: readonly DebtLoanPoint[];
};

export type DebtLoanSummary = {
  readonly loanId: string;
  readonly name: string;
  readonly startingBalance: number;
  readonly rate: number;
  readonly paymentMode: "Payment" | "Term";
  readonly paymentAmount: number;
  readonly paymentFrequency: PaymentFrequency;
  readonly amortizationTerm?: number;
  readonly termUnit?: "Years" | "Months";
  readonly monthlyMinimum: number;
  readonly payoffYm: string | null;
  readonly payoffOrder: number | null;
  readonly totalInterest: number;
};

export type TimelineAssumptions = {
  readonly province: string;
  readonly taxYear: number;
  readonly taxRuleVersion: string;
  readonly craMinimumTableVersion: string;
  readonly oasClawbackThresholdYear: number;
  readonly oasClawbackThreshold: number;
  readonly gisYear: number;
  readonly gisVersion: string;
  readonly engineVersion: string;
  readonly schemaVersion: number;
};

export type TimelineSummary = {
  readonly debtFree: TimelineMarker | null;
  readonly retirementBalance: number;
  readonly firstDrawdownTargetIncome: number | null;
  readonly firstDrawdownProjectedIncome: number | null;
};

export type TimelineResult = {
  readonly rows: readonly TimelineRow[];
  readonly columns: readonly Column[];
  readonly overviewSeries: readonly TimelineChartPoint[];
  readonly debtSeries: readonly DebtChartPoint[];
  readonly debtLoans: readonly DebtLoanSummary[];
  readonly markers: {
    readonly retirement: TimelineMarker;
    readonly firstDeath: TimelineMarker | null;
    readonly debtFree: TimelineMarker | null;
    readonly planEnd: TimelineMarker;
  };
  readonly summary: TimelineSummary;
  readonly assumptions: TimelineAssumptions;
  readonly retired: boolean;
};

type TimelineInput = {
  readonly scenario: Scenario;
  readonly projection: ProjectionResult;
  readonly drawdown: DrawdownResult;
  readonly debt: DebtModel;
};

function integerValue(value: OutputValue | undefined): number {
  return typeof value === "number" ? value : 0;
}

function ageAtMonth(
  birthYear: number,
  birthMonth: number,
  birthDay: number,
  year: number,
  month: number,
): number {
  const beforeBirthday =
    month < birthMonth || (month === birthMonth && 1 < birthDay);
  return year - birthYear - (beforeBirthday ? 1 : 0);
}

function yearMonthParts(ym: string): { year: number; month: number } {
  return {
    year: Number(ym.slice(0, 4)),
    month: Number(ym.slice(5, 7)),
  };
}

function debtRowAtOrBefore(
  debt: DebtModel,
  ym: string,
): { values: Readonly<Record<string, OutputValue>>; ym: string } | null {
  let result: { values: Readonly<Record<string, OutputValue>>; ym: string } | null =
    null;
  for (const row of debt.rows) {
    if (row.ym <= ym) {
      result = { values: row.values, ym: row.ym };
    } else {
      break;
    }
  }
  return result;
}

function baselineRowAtOrBefore(
  debt: DebtModel,
  ym: string,
): { values: Readonly<Record<string, OutputValue>>; ym: string } | null {
  let result: { values: Readonly<Record<string, OutputValue>>; ym: string } | null =
    null;
  for (const row of debt.baselineRows) {
    if (row.ym <= ym) {
      result = { values: row.values, ym: row.ym };
    } else {
      break;
    }
  }
  return result;
}

function baselineRemainingAt(debt: DebtModel, ym: string): number {
  const row = baselineRowAtOrBefore(debt, ym);
  return row
    ? integerValue(row.values["debtBaseline.total.remainingDebt"])
    : 0;
}

function isAfterFinalRow(
  rows: readonly { readonly ym: string }[],
  ym: string,
): boolean {
  const last = rows[rows.length - 1];
  return last !== undefined && ym > last.ym;
}

function isCarryForwardDebtValue(key: string): boolean {
  return key.endsWith(".remainingDebt") || key.endsWith(".cumulativeInterest");
}

/**
 * Copy a debt row into a timeline row. Once a series has ended, only the
 * remaining balance and cumulative interest carry forward; payment, principal,
 * interest, and ending balances stop at the final row.
 */
function assignDebtValues(
  values: Record<string, OutputValue>,
  rowValues: Readonly<Record<string, OutputValue>>,
  afterEnd: boolean,
): void {
  for (const [key, value] of Object.entries(rowValues)) {
    values[key] = afterEnd && !isCarryForwardDebtValue(key) ? 0 : value;
  }
}

function addDebtValues(
  values: Record<string, OutputValue>,
  debt: DebtModel,
  ym: string,
  hasDebt: boolean,
): void {
  if (!hasDebt) return;
  const row = debtRowAtOrBefore(debt, ym);
  if (row) {
    assignDebtValues(values, row.values, isAfterFinalRow(debt.rows, ym));
  }
  const baselineRow = baselineRowAtOrBefore(debt, ym);
  if (baselineRow) {
    assignDebtValues(
      values,
      baselineRow.values,
      isAfterFinalRow(debt.baselineRows, ym),
    );
  }
  values["debt.total.remainingDebt"] = row
    ? integerValue(row.values["debt.total.remainingDebt"])
    : 0;
  values["debt.total.cumulativeInterest"] = row
    ? integerValue(row.values["debt.total.cumulativeInterest"])
    : 0;
  values["debtBaseline.total.remainingDebt"] = baselineRow
    ? integerValue(baselineRow.values["debtBaseline.total.remainingDebt"])
    : 0;
}

/**
 * Merge projection, drawdown, and debt into one story:
 *
 * - monthly projection rows through the month before retirement;
 * - annual drawdown rows from retirement to plan end;
 * - debt values aligned to the same periods but kept out of the net-worth
 *   series, where they belong to a separate panel.
 */
export function buildTimeline(input: TimelineInput): TimelineResult {
  const { scenario, projection, drawdown, debt } = input;
  const person = primaryPerson(scenario);
  const birthDate = parseLocalDate(person.birthDate);
  if (!birthDate) {
    throw new Error(`Invalid birthDate: ${person.birthDate}`);
  }

  const drawdownStartYm = `${drawdown.firstDrawdownCalendarYear}-01`;
  const hasDebt = debt.sim.loans.length > 0;
  const firstDrawdownRow = drawdown.rows[0];
  const retirementBalance =
    scenario.household.persons.length > 1 && firstDrawdownRow
      ? drawdown.accounts.reduce(
          (sum, account) =>
            sum +
            integerValue(
              firstDrawdownRow.values[`account.${account.key}.startBalance`],
            ),
          0,
        )
      : Object.values(projection.openingBalances).reduce(
          (sum, value) => sum + value,
          0,
        );
  const rows: TimelineRow[] = [];
  const overviewSeries: TimelineChartPoint[] = [];

  projection.months
    .filter((month) => drawdown.empty || month.ym < drawdownStartYm)
    .forEach((month) => {
      const { year, month: monthNumber } = yearMonthParts(month.ym);
      const age = ageAtMonth(
        birthDate.year,
        birthDate.month,
        birthDate.day,
        year,
        monthNumber,
      );
      const values: Record<string, OutputValue> = {
        ...month.row.values,
        "timeline.period": month.ym,
        "timeline.year": year,
        "timeline.month": monthNumber,
        "timeline.age": age,
      };
      addDebtValues(values, debt, month.ym, hasDebt);
      rows.push({
        key: month.ym,
        resolution: "monthly",
        values,
      });
      overviewSeries.push({
        year,
        age,
        netWorth: integerValue(values["portfolio.balance"]),
      });
    });

  if (!drawdown.empty) {
    overviewSeries.push({
      year: drawdown.firstDrawdownCalendarYear,
      age: drawdown.startAge,
      netWorth: retirementBalance,
    });

    drawdown.rows.forEach((row) => {
      const year = integerValue(row.values["timeline.year"]);
      const age = integerValue(row.values["timeline.age"]);
      const values: Record<string, OutputValue> = {
        ...row.values,
        "portfolio.balance": row.values["summary.totalEndBalance"] ?? 0,
        "timeline.period": String(year),
        "timeline.year": year,
        "timeline.age": age,
      };
      addDebtValues(values, debt, `${year}-12`, hasDebt);
      rows.push({
        key: String(year),
        resolution: "annual",
        values,
      });
      overviewSeries.push({
        year,
        age,
        netWorth: integerValue(row.values["summary.totalEndBalance"]),
      });
    });
  }

  const debtFreeRow =
    debt.paidOffMonthIdx >= 0 ? debt.rows[debt.paidOffMonthIdx] : undefined;
  const debtFree = debtFreeRow
    ? {
        year: yearMonthParts(debtFreeRow.ym).year,
        age: ageAtMonth(
          birthDate.year,
          birthDate.month,
          birthDate.day,
          yearMonthParts(debtFreeRow.ym).year,
          yearMonthParts(debtFreeRow.ym).month,
        ),
        period: debtFreeRow.ym,
        ym: debtFreeRow.ym,
      }
    : null;

  const firstDrawdown = drawdown.rows[0]?.values;
  const retirement: TimelineMarker = {
    year: drawdown.firstDrawdownCalendarYear,
    age: drawdown.startAge,
    period: String(drawdown.firstDrawdownCalendarYear),
  };
  const planEndYear =
    drawdown.firstDrawdownCalendarYear +
    (drawdown.endAge - drawdown.startAge);
  const planEnd: TimelineMarker = {
    year: planEndYear,
    age: drawdown.endAge,
    period: String(planEndYear),
  };
  const firstDeath: TimelineMarker | null =
    drawdown.firstDeathCalendarYear === null
      ? null
      : {
          year: drawdown.firstDeathCalendarYear,
          age: ageOnJanuaryFirst(
            birthDate,
            drawdown.firstDeathCalendarYear,
          ),
          period: String(drawdown.firstDeathCalendarYear),
        };

  const cumulativeInterestByLoan = new Map<string, number>();
  const debtSeries: DebtChartPoint[] = debt.sim.rows.map((row) => {
    const { year, month } = yearMonthParts(row.ym);
    const loans: DebtLoanPoint[] = row.perLoan.map((payment) => {
      const cumulativeInterest =
        (cumulativeInterestByLoan.get(payment.loanId) ?? 0) +
        payment.interestPaid;
      cumulativeInterestByLoan.set(payment.loanId, cumulativeInterest);
      return {
        loanId: payment.loanId,
        remainingDebt: payment.endBalance,
        cumulativeInterest,
      };
    });

    return {
      ym: row.ym,
      year,
      age: ageAtMonth(
        birthDate.year,
        birthDate.month,
        birthDate.day,
        year,
        month,
      ),
      remainingDebt: row.remainingDebt,
      baselineRemainingDebt: baselineRemainingAt(debt, row.ym),
      cumulativeInterest: row.cumulativeInterest,
      loans,
    };
  });

  // A loan is paid off in the first month its balance reaches zero. Ordering
  // falls back to the strategy-sorted loan order when several loans settle in
  // the same month, so the displayed order matches the payment focus.
  const payoffByLoan = new Map<
    string,
    { readonly monthIndex: number; readonly loanIndex: number }
  >();
  debt.sim.rows.forEach((row, monthIndex) => {
    row.perLoan.forEach((payment, loanIndex) => {
      if (payment.endBalance <= 0.005 && !payoffByLoan.has(payment.loanId)) {
        payoffByLoan.set(payment.loanId, { monthIndex, loanIndex });
      }
    });
  });

  const finalDebtPoint = debtSeries[debtSeries.length - 1];
  const orderedLoans = debt.sim.loans.map((loan, loanIndex) => {
    const payoff = payoffByLoan.get(loan.id);
    const finalLoanPoint = finalDebtPoint?.loans.find(
      (entry) => entry.loanId === loan.id,
    );
    return {
      loanId: loan.id,
      name: loan.name,
      startingBalance: loan.initialBalance,
      rate: loan.rate,
      paymentMode: loan.paymentMode,
      paymentAmount: loan.paymentAmount,
      paymentFrequency: loan.paymentFrequency,
      ...(loan.paymentMode === "Term"
        ? {
            amortizationTerm: loan.amortizationTerm,
            termUnit: loan.termUnit,
          }
        : {}),
      monthlyMinimum: monthlyPaymentEquivalent(
        loan.paymentAmount,
        loan.paymentFrequency,
      ),
      payoffYm: payoff
        ? (debt.sim.rows[payoff.monthIndex]?.ym ?? null)
        : null,
      totalInterest: finalLoanPoint?.cumulativeInterest ?? 0,
      sortMonth: payoff?.monthIndex ?? Number.POSITIVE_INFINITY,
      sortLoan: payoff?.loanIndex ?? loanIndex,
    };
  });
  orderedLoans.sort(
    (a, b) => a.sortMonth - b.sortMonth || a.sortLoan - b.sortLoan,
  );
  const debtLoans: DebtLoanSummary[] = orderedLoans.map((loan, index) => ({
    loanId: loan.loanId,
    name: loan.name,
    startingBalance: loan.startingBalance,
    rate: loan.rate,
    paymentMode: loan.paymentMode,
    paymentAmount: loan.paymentAmount,
    paymentFrequency: loan.paymentFrequency,
    ...(loan.paymentMode === "Term"
      ? {
          amortizationTerm: loan.amortizationTerm,
          termUnit: loan.termUnit,
        }
      : {}),
    monthlyMinimum: loan.monthlyMinimum,
    payoffYm: loan.payoffYm,
    payoffOrder: loan.payoffYm === null ? null : index + 1,
    totalInterest: loan.totalInterest,
  }));

  const columns = buildColumnRegistry({
    accounts: scenario.accounts,
    drawdownAccounts: drawdown.accounts,
    persons: scenario.household.persons,
    loans: debt.sim.loans,
    hasDbPensions: drawdown.hasDbPensions,
  });

  return {
    rows,
    columns,
    overviewSeries,
    debtSeries,
    debtLoans,
    markers: { retirement, firstDeath, debtFree, planEnd },
    summary: {
      debtFree,
      retirementBalance,
      firstDrawdownTargetIncome: firstDrawdown
        ? integerValue(firstDrawdown["series.targetNet"])
        : null,
      firstDrawdownProjectedIncome: firstDrawdown
        ? integerValue(firstDrawdown["summary.netIncome"])
        : null,
    },
    assumptions: {
      province: householdProvince(scenario),
      taxYear: TAX_CONFIG_2026.year,
      taxRuleVersion: TAX_CONFIG_2026.ruleVersion,
      craMinimumTableVersion: CRA_MINIMUM_TABLE_VERSION,
      oasClawbackThresholdYear: OAS_CLAWBACK_2026.year,
      oasClawbackThreshold: OAS_CLAWBACK_2026.threshold,
      gisYear: GIS_2026.year,
      gisVersion: GIS_2026.version,
      engineVersion: ENGINE_VERSION,
      schemaVersion: scenario.schemaVersion,
    },
    retired: drawdown.retired,
  };
}
