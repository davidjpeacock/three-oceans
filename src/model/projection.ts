import type { Scenario } from "../schema/scenario";
import type { MonthlyOutputRow, OutputValue } from "./output";
import {
  addMonths,
  firstDrawdownYear,
  monthsBetween,
  yearMonth,
  type YearMonth,
} from "./dates";
import { parseLocalDate, projectionStartMonth } from "./parse";

export type ProjectionRolloverPlan = {
  readonly hasAnyRollover: boolean;
  /**
   * Debt rollover allocations keyed by month and account id. The debt engine
   * supplies this in Phase 1 step 4; projection itself has no debt knowledge.
   */
  readonly allocationsByYm: Readonly<
    Record<string, Readonly<Record<string, number>>>
  >;
  /**
   * Accounts that receive a rollover at some point. Used only to decide whether
   * a net-cash-flow column exists, mirroring the old $1,000 sample allocation.
   */
  readonly receivesRollover: ReadonlySet<string>;
};

export const NO_PROJECTION_ROLLOVER: ProjectionRolloverPlan = {
  hasAnyRollover: false,
  allocationsByYm: {},
  receivesRollover: new Set(),
};

export type ProjectionMonth = {
  readonly ym: string;
  readonly label: string;
  readonly balances: Readonly<Record<string, number>>;
  readonly netFlows: Readonly<Record<string, number>>;
  readonly growth: Readonly<Record<string, number>>;
  readonly portfolioBalance: number;
  readonly portfolioNetFlow: number;
  readonly portfolioGrowth: number;
  readonly row: MonthlyOutputRow;
};

export type ProjectionResult = {
  readonly empty: boolean;
  readonly months: readonly ProjectionMonth[];
  readonly rows: readonly MonthlyOutputRow[];
  readonly scalars: Readonly<Record<string, OutputValue>>;
  /** Balances by account id, aligned with `months`. */
  readonly accountBalances: ReadonlyMap<string, readonly number[]>;
  readonly ymIndex: ReadonlyMap<string, number>;
  /** Balances at the drawdown opening month (the first January, or the last month). */
  readonly openingBalances: Readonly<Record<string, number>>;
  readonly firstDrawdownYear: number;
  readonly monthsToDrawdown: number;
  readonly matchingJanIndex: number;
  readonly totalMonths: number;
};

export function projectionBalanceAt(
  projection: ProjectionResult,
  accountId: string,
  ym: string,
): number | undefined {
  const index = projection.ymIndex.get(ym);
  if (index === undefined) return undefined;
  return projection.accountBalances.get(accountId)?.[index];
}

const MONTH_NAMES = [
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

function projectionMonthCount(scenario: Scenario): number {
  return scenario.assumptions.horizon.unit === "Years"
    ? scenario.assumptions.horizon.length * 12
    : scenario.assumptions.horizon.length;
}

function monthLabel(value: YearMonth): string {
  return `${MONTH_NAMES[value.month - 1] ?? ""} ${value.year}`;
}

/**
 * Pure month-by-month accumulation model. Cash flows are applied at the start of
 * the month; each account's balance is floored at zero. `today` is a required
 * input, so the model never reads the wall clock.
 */
export function buildProjection(
  scenario: Scenario,
  today: string,
  rollover: ProjectionRolloverPlan = NO_PROJECTION_ROLLOVER,
): ProjectionResult {
  const accounts = scenario.accounts;
  const startMonth = projectionStartMonth(today);
  const birthDate = parseLocalDate(scenario.you.birthDate);
  if (!birthDate) {
    throw new Error(`Invalid birthDate: ${scenario.you.birthDate}`);
  }

  const drawdownYear = firstDrawdownYear(
    birthDate,
    scenario.you.planStartAge,
  );
  const monthsToDrawdown = Math.max(
    0,
    monthsBetween(startMonth, yearMonth(drawdownYear, 1)),
  );
  const totalMonths = Math.max(
    projectionMonthCount(scenario),
    monthsToDrawdown + 1,
  );

  if (accounts.length === 0) {
    return {
      empty: true,
      months: [],
      rows: [],
      scalars: { "projection.empty": true },
      accountBalances: new Map(),
      ymIndex: new Map(),
      openingBalances: {},
      firstDrawdownYear: drawdownYear,
      monthsToDrawdown,
      matchingJanIndex: -1,
      totalMonths: 0,
    };
  }

  const lumpByYm = new Map<string, Map<string, number>>();
  scenario.events.forEach((event) => {
    const month = lumpByYm.get(event.date) ?? new Map<string, number>();
    month.set(event.account, (month.get(event.account) ?? 0) + event.amount);
    lumpByYm.set(event.date, month);
  });
  const accountsWithLumps = new Set(
    scenario.events.map((event) => event.account),
  );

  const hasCashFlow = new Map<string, boolean>();
  accounts.forEach((account) => {
    hasCashFlow.set(
      account.id,
      account.monthlyContribution > 0 ||
        accountsWithLumps.has(account.id) ||
        rollover.receivesRollover.has(account.id),
    );
  });

  const runningBalances = accounts.map((account) => account.startBalance);
  const monthlyRates = accounts.map(
    (account) => Math.pow(1 + account.annualReturn, 1 / 12) - 1,
  );
  const accountBalances = new Map<string, number[]>(
    accounts.map((account) => [account.id, []]),
  );

  const months: ProjectionMonth[] = [];
  const rows: MonthlyOutputRow[] = [];

  for (let index = 0; index < totalMonths; index += 1) {
    const month = addMonths(startMonth, index);
    const ym = month.ym;
    const lumps = lumpByYm.get(ym);
    const rolloverAllocations = rollover.allocationsByYm[ym] ?? {};

    const balances: Record<string, number> = {};
    const netFlows: Record<string, number> = {};
    const growthValues: Record<string, number> = {};
    const values: Record<string, OutputValue> = {};

    let portfolioBalance = 0;
    let portfolioNetFlow = 0;
    let portfolioGrowth = 0;

    accounts.forEach((account, accountIndex) => {
      const startBalance = runningBalances[accountIndex] ?? 0;
      const contribution =
        account.monthlyContribution + (rolloverAllocations[account.id] ?? 0);
      const lumpDelta = lumps?.get(account.id) ?? 0;
      const effectiveBase = Math.max(
        0,
        startBalance + contribution + lumpDelta,
      );
      const netFlow = effectiveBase - startBalance;
      const growth = effectiveBase * (monthlyRates[accountIndex] ?? 0);
      const endBalance = effectiveBase + growth;

      runningBalances[accountIndex] = endBalance;
      balances[account.id] = endBalance;
      netFlows[account.id] = netFlow;
      growthValues[account.id] = growth;

      portfolioBalance += endBalance;
      portfolioNetFlow += netFlow;
      portfolioGrowth += growth;

      values[`account.${account.id}.balance`] = endBalance;
      if (hasCashFlow.get(account.id)) {
        values[`account.${account.id}.netFlow`] = netFlow;
      }
      values[`account.${account.id}.growth`] = growth;

      accountBalances.get(account.id)?.push(endBalance);
    });

    values["portfolio.balance"] = portfolioBalance;
    values["portfolio.netFlow"] = portfolioNetFlow;
    values["portfolio.growth"] = portfolioGrowth;

    const row: MonthlyOutputRow = { ym, values };
    rows.push(row);
    months.push({
      ym,
      label: monthLabel(month),
      balances,
      netFlows,
      growth: growthValues,
      portfolioBalance,
      portfolioNetFlow,
      portfolioGrowth,
      row,
    });
  }

  const matchingJanIndex = months.findIndex(
    (month) => month.ym === `${drawdownYear}-01`,
  );
  const openingMonthIndex =
    matchingJanIndex >= 0 ? matchingJanIndex : Math.max(0, months.length - 1);
  const openingBalances = months[openingMonthIndex]?.balances ?? {};
  const ymIndex = new Map(months.map((month, index) => [month.ym, index]));

  return {
    empty: false,
    months,
    rows,
    scalars: {
      "projection.empty": false,
      "projection.totalMonths": totalMonths,
      "projection.monthsToDrawdown": monthsToDrawdown,
      "projection.firstDrawdownYear": drawdownYear,
      "projection.matchingJanIndex": matchingJanIndex,
    },
    accountBalances,
    ymIndex,
    openingBalances,
    firstDrawdownYear: drawdownYear,
    monthsToDrawdown,
    matchingJanIndex,
    totalMonths,
  };
}
