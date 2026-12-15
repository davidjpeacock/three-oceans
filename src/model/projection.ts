import type { Account, Scenario } from "../schema/scenario";
import type { MonthlyOutputRow, OutputValue } from "./output";
import { addMonths, monthKey, monthsBetween, yearMonth } from "./dates";
import { entersDrawdown } from "./inclusion";
import { householdSchedule } from "./household";
import { projectionStartMonth, parseLocalDate } from "./parse";
import { addContribution } from "./spousal";
import { accountContributionFlows } from "./contributions";

export type ProjectionRolloverPlan = {
  readonly hasAnyRollover: boolean;
  /**
   * Debt rollover allocations keyed by month and account id. The debt engine
   * supplies this at the projection boundary; projection itself has no debt
   * knowledge.
   */
  readonly allocationsByYm: Readonly<
    Record<string, Readonly<Record<string, number>>>
  >;
  /**
   * Accounts that receive a rollover at some point. Used only to decide whether
   * a net-cash-flow column exists.
   */
  readonly receivesRollover: ReadonlySet<string>;
};

export const NO_PROJECTION_ROLLOVER: ProjectionRolloverPlan = {
  hasAnyRollover: false,
  allocationsByYm: {},
  receivesRollover: new Set(),
};

/** Signed home-purchase and transfer flows, keyed by month and account id. */
export type ProjectionHomePlan = {
  readonly flowsByYm: Readonly<
    Record<string, Readonly<Record<string, number>>>
  >;
  readonly accounts: ReadonlySet<string>;
  /** HBP repayments keyed by the January month and account id. */
  readonly hbpContributionsByYm?: Readonly<
    Record<string, Readonly<Record<string, number>>>
  >;
};

export const NO_PROJECTION_HOME: ProjectionHomePlan = {
  flowsByYm: {},
  accounts: new Set(),
};

export type ProjectionMonth = {
  readonly ym: string;
  readonly balances: Readonly<Record<string, number>>;
  readonly netFlows: Readonly<Record<string, number>>;
  readonly growth: Readonly<Record<string, number>>;
  readonly portfolioBalance: number;
  readonly portfolioNetFlow: number;
  readonly portfolioGrowth: number;
  readonly row: MonthlyOutputRow;
};

export type OpeningBalanceSource =
  | "today"
  | "drawdown"
  | "horizon-end"
  | "none";

export type ProjectionResult = {
  readonly empty: boolean;
  readonly months: readonly ProjectionMonth[];
  readonly rows: readonly MonthlyOutputRow[];
  readonly scalars: Readonly<Record<string, OutputValue>>;
  /** Balances by account id, aligned with `months`. */
  readonly accountBalances: ReadonlyMap<string, readonly number[]>;
  /**
   * RDSP contribution-basis balances by account id, aligned with `months`.
   * Only RDSP accounts have entries.
   */
  readonly accountBasisBalances: ReadonlyMap<string, readonly number[]>;
  /**
   * Positive contributions by RRSP account id and calendar year. This is the
   * spousal-attribution ledger; it is derived from monthly, dated, rollover,
   * and HBP repayment inflows.
   */
  readonly contributionsByAccountYear: ReadonlyMap<
    string,
    ReadonlyMap<number, number>
  >;
  readonly ymIndex: ReadonlyMap<string, number>;
  /**
   * Balances used to open drawdown: today's start balances for a retired plan,
   * the drawdown January, or the last projected month when the horizon ends
   * first.
   */
  readonly openingBalances: Readonly<Record<string, number>>;
  /** RDSP contribution basis at the opening date, by account id. */
  readonly openingBasisBalances: Readonly<Record<string, number>>;
  readonly openingBalanceSource: OpeningBalanceSource;
  readonly firstDrawdownYear: number;
  readonly monthsToDrawdown: number;
  readonly matchingJanIndex: number;
  readonly totalMonths: number;
  /** True when the person's age on `today` has reached `planStartAge`. */
  readonly retired: boolean;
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

export function projectionBasisAt(
  projection: ProjectionResult,
  accountId: string,
  ym: string,
): number | undefined {
  const index = projection.ymIndex.get(ym);
  if (index === undefined) return undefined;
  return projection.accountBasisBalances.get(accountId)?.[index];
}

type RdspAccount = Extract<Account, { type: "RDSP" }>;

function isRdspAccount(account: Account): account is RdspAccount {
  return account.type === "RDSP";
}

export function projectionMonthCount(scenario: Scenario): number {
  return scenario.assumptions.horizon.unit === "Years"
    ? scenario.assumptions.horizon.length * 12
    : scenario.assumptions.horizon.length;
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
  home: ProjectionHomePlan = NO_PROJECTION_HOME,
): ProjectionResult {
  const accounts = scenario.accounts;
  const startMonth = projectionStartMonth(today);
  const household = householdSchedule(scenario, today);
  const drawdownYear = Math.max(
    ...household.persons.map((person) => person.firstYear),
  );
  const hasDrawdown =
    scenario.accounts.some(entersDrawdown) || scenario.pensions.length > 0;

  if (accounts.length === 0) {
    return {
      empty: true,
      months: [],
      rows: [],
      scalars: { "projection.empty": true },
      accountBalances: new Map(),
      accountBasisBalances: new Map(),
      contributionsByAccountYear: new Map(),
      ymIndex: new Map(),
      openingBalances: {},
      openingBasisBalances: {},
      openingBalanceSource: "none",
      firstDrawdownYear: drawdownYear,
      monthsToDrawdown: 0,
      matchingJanIndex: -1,
      totalMonths: 0,
      retired: household.retired,
    };
  }

  if (household.retired && hasDrawdown) {
    return {
      empty: false,
      months: [],
      rows: [],
      scalars: {
        "projection.empty": false,
        "projection.totalMonths": 0,
        "projection.monthsToDrawdown": 0,
        "projection.firstDrawdownYear": drawdownYear,
        "projection.matchingJanIndex": -1,
      },
      accountBalances: new Map(
        accounts.map((account) => [account.id, []]),
      ),
      accountBasisBalances: new Map(
        accounts
          .filter(isRdspAccount)
          .map((account) => [account.id, []]),
      ),
      contributionsByAccountYear: new Map(),
      ymIndex: new Map(),
      openingBalances: Object.fromEntries(
        accounts.map((account) => [account.id, account.startBalance]),
      ),
      openingBasisBalances: Object.fromEntries(
        accounts
          .filter(isRdspAccount)
          .map((account) => [
            account.id,
            account.startingContributionBasis,
          ]),
      ),
      openingBalanceSource: "today",
      firstDrawdownYear: drawdownYear,
      monthsToDrawdown: 0,
      matchingJanIndex: -1,
      totalMonths: 0,
      retired: true,
    };
  }

  const monthsToDrawdown = hasDrawdown
    ? Math.max(0, monthsBetween(startMonth, yearMonth(drawdownYear, 1)))
    : 0;
  const totalMonths = hasDrawdown
    ? Math.max(projectionMonthCount(scenario), monthsToDrawdown + 1)
    : projectionMonthCount(scenario);

  const lumpByYm = new Map<string, Map<string, number>>();
  scenario.events.forEach((event) => {
    const ym = monthKey(event.date);
    const month = lumpByYm.get(ym) ?? new Map<string, number>();
    month.set(event.account, (month.get(event.account) ?? 0) + event.amount);
    lumpByYm.set(ym, month);
  });
  const accountsWithLumps = new Set(
    scenario.events.map((event) => event.account),
  );
  const personById = new Map(
    scenario.household.persons.map((person) => [person.id, person]),
  );
  const accountContributionStop = new Map<
    string,
    { year: number; throughDecember: boolean }
  >();
  accounts.forEach((account) => {
    const owner = personById.get(account.owner);
    if (!owner) return;
    if (account.type === "RRSP") {
      const birthDate = parseLocalDate(owner.birthDate);
      if (!birthDate) return;
      accountContributionStop.set(account.id, {
        year: birthDate.year + owner.rrspConversionAge,
        throughDecember: true,
      });
      return;
    }
    if (account.type === "RDSP") {
      const birthDate = parseLocalDate(owner.birthDate);
      if (!birthDate) return;
      accountContributionStop.set(account.id, {
        year: birthDate.year + 59,
        throughDecember: true,
      });
      return;
    }
    if (scenario.household.persons.length > 1) {
      const scheduleEntry = household.persons.find(
        (entry) => entry.person.id === owner.id,
      );
      if (scheduleEntry) {
        accountContributionStop.set(account.id, {
          year: scheduleEntry.firstYear,
          throughDecember: false,
        });
      }
    }
  });

  const hasCashFlow = new Map<string, boolean>();
  accounts.forEach((account) => {
    const flows = accountContributionFlows(account);
    const hasEmployerFlow =
      flows.employerMonthly > 0 &&
      (flows.employerAnnualCap === null || flows.employerAnnualCap > 0);
    const rdspDepositCashFlow = (() => {
      if (!isRdspAccount(account)) return false;
      if (account.annualGrantAmount + account.annualBondAmount <= 0) {
        return false;
      }
      const owner = personById.get(account.owner);
      const birthDate = owner ? parseLocalDate(owner.birthDate) : null;
      return birthDate !== null && startMonth.year <= birthDate.year + 49;
    })();
    hasCashFlow.set(
      account.id,
      flows.employeeMonthly > 0 ||
        hasEmployerFlow ||
        rdspDepositCashFlow ||
        accountsWithLumps.has(account.id) ||
        rollover.receivesRollover.has(account.id) ||
        home.accounts.has(account.id),
    );
  });

  const runningBalances = accounts.map((account) => account.startBalance);
  const runningBasis = accounts.map((account) =>
    isRdspAccount(account) ? account.startingContributionBasis : 0,
  );
  const monthlyRates = accounts.map(
    (account) => Math.pow(1 + account.annualReturn, 1 / 12) - 1,
  );
  const accountBalances = new Map<string, number[]>(
    accounts.map((account) => [account.id, []]),
  );
  const accountBasisBalances = new Map<string, number[]>(
    accounts
      .filter(isRdspAccount)
      .map((account) => [account.id, []]),
  );
  const contributionsByAccountYear = new Map<
    string,
    Map<number, number>
  >();
  const employerCapUsedByAccount = new Map<
    string,
    { year: number; used: number }
  >();

  const months: ProjectionMonth[] = [];
  const rows: MonthlyOutputRow[] = [];

  for (let index = 0; index < totalMonths; index += 1) {
    const month = addMonths(startMonth, index);
    const ym = month.ym;
    const lumps = lumpByYm.get(ym);
    const rolloverAllocations = rollover.allocationsByYm[ym] ?? {};
    const homeAllocations = home.flowsByYm[ym] ?? {};

    const balances: Record<string, number> = {};
    const netFlows: Record<string, number> = {};
    const growthValues: Record<string, number> = {};
    const values: Record<string, OutputValue> = {};

    let portfolioBalance = 0;
    let portfolioNetFlow = 0;
    let portfolioGrowth = 0;

    accounts.forEach((account, accountIndex) => {
      const startBalance = runningBalances[accountIndex] ?? 0;
      const startBasis = runningBasis[accountIndex] ?? 0;
      const contributionStop = accountContributionStop.get(account.id);
      const contributionsAllowed =
        contributionStop === undefined ||
        (contributionStop.throughDecember
          ? month.year <= contributionStop.year
          : month.year < contributionStop.year ||
            (month.year === contributionStop.year && month.month === 1));
      const flows = accountContributionFlows(account);
      let employeeContribution = flows.employeeMonthly;
      let employerContribution = 0;
      if (contributionsAllowed) {
        employerContribution = flows.employerMonthly;
        if (flows.employerAnnualCap !== null) {
          const state = employerCapUsedByAccount.get(account.id);
          const used =
            state !== undefined && state.year === month.year
              ? state.used
              : 0;
          employerContribution = Math.min(
            flows.employerMonthly,
            Math.max(0, flows.employerAnnualCap - used),
          );
          employerCapUsedByAccount.set(account.id, {
            year: month.year,
            used: used + employerContribution,
          });
        }
      }
      if (!contributionsAllowed) {
        employeeContribution = 0;
        employerContribution = 0;
      }
      const contribution =
        employeeContribution +
        employerContribution +
        (rolloverAllocations[account.id] ?? 0) +
        (homeAllocations[account.id] ?? 0);
      const lumpDelta = lumps?.get(account.id) ?? 0;
      let grantBond = 0;
      if (account.type === "RDSP") {
        const owner = personById.get(account.owner);
        const birthDate = owner ? parseLocalDate(owner.birthDate) : null;
        if (birthDate !== null && month.year <= birthDate.year + 49) {
          grantBond =
            (account.annualGrantAmount + account.annualBondAmount) / 12;
        }
      }

      if (account.type === "RRSP") {
        const history =
          contributionsByAccountYear.get(account.id) ??
          new Map<number, number>();
        contributionsByAccountYear.set(account.id, history);
        const totalContribution = contributionsAllowed
          ? employeeContribution +
            Math.max(0, rolloverAllocations[account.id] ?? 0) +
            Math.max(0, lumpDelta) +
            (home.hbpContributionsByYm?.[ym]?.[account.id] ?? 0)
          : 0;
        if (totalContribution > 0) {
          addContribution(history, month.year, totalContribution);
        }
      }
      const effectiveBase = Math.max(
        0,
        startBalance + contribution + lumpDelta + grantBond,
      );
      const netFlow = effectiveBase - startBalance;
      const growth = effectiveBase * (monthlyRates[accountIndex] ?? 0);
      const endBalance = effectiveBase + growth;

      let basisAfter = startBasis;
      if (account.type === "RDSP") {
        const withdrawal = Math.max(0, -lumpDelta);
        const balanceBeforeWithdrawal =
          startBalance +
          contribution +
          Math.max(0, lumpDelta) +
          grantBond;
        const basisBeforeWithdrawal = Math.min(
          balanceBeforeWithdrawal,
          startBasis +
            Math.max(0, contribution) +
            Math.max(0, lumpDelta),
        );
        const reducedBasis =
          withdrawal > 0 && balanceBeforeWithdrawal > 0
            ? basisBeforeWithdrawal *
              Math.max(0, 1 - withdrawal / balanceBeforeWithdrawal)
            : basisBeforeWithdrawal;
        basisAfter = Math.max(0, Math.min(reducedBasis, endBalance));
      }

      runningBalances[accountIndex] = endBalance;
      runningBasis[accountIndex] = basisAfter;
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
      if (account.type === "RDSP") {
        accountBasisBalances.get(account.id)?.push(basisAfter);
      }
    });

    values["portfolio.balance"] = portfolioBalance;
    values["portfolio.netFlow"] = portfolioNetFlow;
    values["portfolio.growth"] = portfolioGrowth;

    const row: MonthlyOutputRow = { ym, values };
    rows.push(row);
    months.push({
      ym,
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
    hasDrawdown && matchingJanIndex >= 0
      ? matchingJanIndex
      : Math.max(0, months.length - 1);
  const openingBalances = months[openingMonthIndex]?.balances ?? {};
  const openingBasisBalances = Object.fromEntries(
    accounts
      .filter(isRdspAccount)
      .map((account) => [
        account.id,
        accountBasisBalances.get(account.id)?.[openingMonthIndex] ?? 0,
      ]),
  );
  const openingBalanceSource: OpeningBalanceSource = hasDrawdown
    ? matchingJanIndex >= 0
      ? "drawdown"
      : "horizon-end"
    : "horizon-end";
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
    accountBasisBalances,
    contributionsByAccountYear,
    ymIndex,
    openingBalances,
    openingBasisBalances,
    openingBalanceSource,
    firstDrawdownYear: drawdownYear,
    monthsToDrawdown,
    matchingJanIndex,
    totalMonths,
    retired: household.retired,
  };
}
