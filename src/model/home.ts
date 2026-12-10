import type {
  Scenario,
  ValidationProblem,
} from "../schema/scenario";
import type { ProjectionResult } from "./projection";
import { primaryPerson } from "./household";
import { entersDrawdown } from "./inclusion";
import { monthKey } from "./dates";
import { parseLocalDate, projectionStartMonth } from "./parse";
import { planSchedule } from "./schedule";
import {
  FHSA_CONFIG,
  HBP_CONFIG,
  hbpRepaymentStartYear,
} from "./home-config";

export type HbpRepaymentMode = "minimum" | "custom" | "none";

export type HbpRepaymentRow = {
  readonly year: number;
  readonly required: number;
  readonly designated: number;
  readonly shortfall: number;
  readonly balanceStart: number;
  readonly balanceEnd: number;
};

export type HbpParticipation = {
  readonly id: string;
  readonly ownerId: string;
  readonly withdrawalIds: readonly string[];
  readonly withdrawalYears: readonly number[];
  readonly accounts: readonly string[];
  readonly totalWithdrawn: number;
  readonly startYear: number;
  readonly mode: HbpRepaymentMode;
  readonly annualAmount: number | null;
  readonly repaymentAccount: string;
  readonly rows: readonly HbpRepaymentRow[];
  readonly endingBalance: number;
  readonly totalDesignated: number;
  readonly totalShortfall: number;
};

export type FhsaWithdrawal = {
  readonly id: string;
  readonly date: string;
  readonly year: number;
  readonly account: string;
  readonly amount: number;
};

export type FhsaDeadline = {
  readonly ownerId: string;
  readonly accounts: readonly string[];
  readonly openedOn: string | null;
  readonly deadlineYear: number;
  readonly reason: "first-withdrawal" | "fifteen-years" | "age-71";
};

export type HomeTransfer = {
  readonly id: string;
  readonly date: string;
  readonly year: number;
  readonly fromAccount: string;
  readonly toAccount: string;
  readonly amount: number;
};

export type HomePurchaseModel = {
  readonly hbp: {
    readonly participations: readonly HbpParticipation[];
    readonly totalWithdrawn: number;
    readonly totalDesignated: number;
    readonly totalShortfall: number;
    readonly endingBalance: number;
  };
  readonly fhsa: {
    readonly withdrawals: readonly FhsaWithdrawal[];
    readonly deadlines: readonly FhsaDeadline[];
  };
  readonly transfers: readonly HomeTransfer[];
  /** Signed account flows keyed by YYYY-MM. */
  readonly flowsByYm: Readonly<
    Record<string, Readonly<Record<string, number>>>
  >;
  /** Account ids touched by the home plan. */
  readonly accounts: ReadonlySet<string>;
  /** HBP cash repayments by calendar year. */
  readonly paymentsByYear: ReadonlyMap<number, number>;
  /** HBP contributions by calendar year and account. */
  readonly contributionsByYear: ReadonlyMap<
    number,
    Readonly<Record<string, number>>
  >;
  /** HBP contributions keyed by the January month and account id. */
  readonly hbpContributionsByYm: Readonly<
    Record<string, Readonly<Record<string, number>>>
  >;
  /** HBP shortfall and age-71 deemed income by calendar year. */
  readonly taxableIncomeByYear: ReadonlyMap<number, number>;
  /** Scenario-level problems that need no projection. */
  readonly problems: readonly ValidationProblem[];
};

type HbpEvent = Extract<
  Scenario["homePurchases"][number],
  { readonly program: "HBP" }
>;

type ParticipationDraft = {
  readonly id: string;
  readonly ownerId: string;
  readonly events: HbpEvent[];
  readonly withdrawalIds: string[];
};

function eventYear(date: string): number {
  return Number(date.slice(0, 4));
}

function repaymentConfig(event: HbpEvent): {
  readonly mode: HbpRepaymentMode;
  readonly annualAmount: number | null;
  readonly repaymentAccount: string;
} {
  return {
    mode: event.repayment.mode,
    annualAmount:
      event.repayment.mode === "custom" ? event.repayment.annualAmount : null,
    repaymentAccount: event.repaymentAccount ?? event.account,
  };
}

function simulateRows(
  totalWithdrawn: number,
  startYear: number,
  mode: HbpRepaymentMode,
  annualAmount: number | null,
  age71Year: number,
): HbpRepaymentRow[] {
  const endYear = startYear + HBP_CONFIG.repaymentYears - 1;
  const rows: HbpRepaymentRow[] = [];
  let balance = totalWithdrawn;

  for (let year = startYear; year <= endYear; year += 1) {
    if (balance <= 0.0000001) break;
    const yearsRemaining = endYear - year + 1;
    const required = balance / yearsRemaining;
    const before = balance;

    if (year >= age71Year) {
      // No RRSP contribution is possible after the year you turn 71. Spread
      // the remaining balance over the years left in the repayment period.
      const shortfall = Math.min(required, balance);
      balance = Math.max(0, balance - shortfall);
      rows.push({
        year,
        required,
        designated: 0,
        shortfall,
        balanceStart: before,
        balanceEnd: balance,
      });
      continue;
    }

    const designated =
      mode === "none"
        ? 0
        : mode === "custom"
          ? Math.min(annualAmount ?? required, balance)
          : required;
    const shortfall = Math.max(0, required - designated);
    balance = Math.max(0, balance - Math.max(designated, required));
    rows.push({
      year,
      required,
      designated,
      shortfall,
      balanceStart: before,
      balanceEnd: balance,
    });
  }

  return rows;
}

function rowsForDraft(
  draft: ParticipationDraft,
  age71Year: number,
): HbpRepaymentRow[] {
  const first = draft.events[0];
  if (!first) return [];
  const config = repaymentConfig(first);
  const total = draft.events.reduce((sum, event) => sum + event.amount, 0);
  const startYear = hbpRepaymentStartYear(eventYear(first.date));
  return simulateRows(
    total,
    startYear,
    config.mode,
    config.annualAmount,
    age71Year,
  );
}

function balanceAtYear(
  draft: ParticipationDraft,
  year: number,
  age71Year: number,
): number {
  const first = draft.events[0];
  if (!first) return 0;
  const total = draft.events.reduce((sum, event) => sum + event.amount, 0);
  const startYear = hbpRepaymentStartYear(eventYear(first.date));
  if (year < startYear) return total;
  const rows = rowsForDraft(draft, age71Year);
  const row = rows.find((entry) => entry.year === year);
  if (row) return row.balanceStart;
  const last = rows[rows.length - 1];
  return last ? last.balanceEnd : total;
}

function participationFromDraft(
  draft: ParticipationDraft,
  age71Year: number,
): HbpParticipation {
  const first = draft.events[0];
  if (!first) {
    throw new Error("An HBP participation needs at least one event.");
  }
  const config = repaymentConfig(first);
  const totalWithdrawn = draft.events.reduce(
    (sum, event) => sum + event.amount,
    0,
  );
  const startYear = hbpRepaymentStartYear(eventYear(first.date));
  const rows = simulateRows(
    totalWithdrawn,
    startYear,
    config.mode,
    config.annualAmount,
    age71Year,
  );
  const totalDesignated = rows.reduce((sum, row) => sum + row.designated, 0);
  const totalShortfall = rows.reduce((sum, row) => sum + row.shortfall, 0);
  return {
    id: draft.id,
    ownerId: draft.ownerId,
    withdrawalIds: [...draft.withdrawalIds],
    withdrawalYears: draft.events.map((event) => eventYear(event.date)),
    accounts: [...new Set(draft.events.map((event) => event.account))],
    totalWithdrawn,
    startYear,
    mode: config.mode,
    annualAmount: config.annualAmount,
    repaymentAccount: config.repaymentAccount,
    rows,
    endingBalance: rows[rows.length - 1]?.balanceEnd ?? totalWithdrawn,
    totalDesignated,
    totalShortfall,
  };
}

function addFlow(
  flows: Map<string, Map<string, number>>,
  ym: string,
  account: string,
  amount: number,
): void {
  const month = flows.get(ym) ?? new Map<string, number>();
  month.set(account, (month.get(account) ?? 0) + amount);
  flows.set(ym, month);
}

function addContribution(
  contributions: Map<number, Record<string, number>>,
  year: number,
  account: string,
  amount: number,
): void {
  if (amount <= 0) return;
  const row = contributions.get(year) ?? {};
  row[account] = (row[account] ?? 0) + amount;
  contributions.set(year, row);
}

function addTaxable(
  taxable: Map<number, number>,
  year: number,
  amount: number,
): void {
  if (amount <= 0) return;
  taxable.set(year, (taxable.get(year) ?? 0) + amount);
}

/**
 * Build the home-purchase schedule and the flows that projection and drawdown
 * consume. Legal eligibility and contribution room are user assertions; this
 * function only computes the arithmetic consequences of the entered events.
 */
export function buildHomeModel(
  scenario: Scenario,
  today: string,
): HomePurchaseModel {
  const person = primaryPerson(scenario);
  const personById = new Map(
    scenario.household.persons.map((entry) => [entry.id, entry]),
  );
  const accountOwnerById = new Map(
    scenario.accounts.map((entry) => [entry.id, entry.owner]),
  );
  const age71YearFor = (ownerId: string): number => {
    const owner = personById.get(ownerId) ?? person;
    const ownerBirthDate = parseLocalDate(owner.birthDate);
    if (!ownerBirthDate) {
      throw new Error(`Invalid birthDate: ${owner.birthDate}`);
    }
    return ownerBirthDate.year + 71;
  };
  const startYm = projectionStartMonth(today).ym;
  const hasDrawdown =
    scenario.accounts.some(entersDrawdown) || scenario.pensions.length > 0;
  const schedule = planSchedule(scenario, today);
  const drawdownYear = schedule.firstDrawdownYear;
  const drawdownYm = hasDrawdown ? `${drawdownYear}-01` : null;
  const problems: ValidationProblem[] = [];

  if (
    schedule.retired &&
    hasDrawdown &&
    (scenario.homePurchases.length > 0 || scenario.transfers.length > 0)
  ) {
    problems.push({
      path: "homePurchases",
      message:
        "Home purchases are modelled in the accumulation phase; this plan is already retired.",
      code: "homeRetired",
    });
  }

  const hbpEvents = scenario.homePurchases
    .filter((purchase): purchase is HbpEvent => purchase.program === "HBP")
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  const drafts: ParticipationDraft[] = [];
  hbpEvents.forEach((event) => {
    const ownerId = accountOwnerById.get(event.account) ?? person.id;
    const ownerAge71Year = age71YearFor(ownerId);
    const active = drafts.find(
      (draft) =>
        draft.ownerId === ownerId &&
        balanceAtYear(
          draft,
          eventYear(event.date),
          ownerAge71Year,
        ) > 0.0000001,
    );
    if (active) {
      const first = active.events[0];
      if (first) {
        const firstConfig = repaymentConfig(first);
        const nextConfig = repaymentConfig(event);
        if (
          firstConfig.mode !== nextConfig.mode ||
          firstConfig.annualAmount !== nextConfig.annualAmount ||
          firstConfig.repaymentAccount !== nextConfig.repaymentAccount
        ) {
          problems.push({
            path: "homePurchases",
            message:
              "HBP events in the same participation use the first event's repayment settings.",
            code: "homeModeConflict",
            params: { id: first.id },
          });
        }
      }
      active.events.push(event);
      active.withdrawalIds.push(event.id);
      return;
    }
    drafts.push({
      id: event.id,
      ownerId,
      events: [event],
      withdrawalIds: [event.id],
    });
  });

  const participations = drafts.map((draft) =>
    participationFromDraft(draft, age71YearFor(draft.ownerId)),
  );

  const flows = new Map<string, Map<string, number>>();
  const hbpFlows = new Map<string, Map<string, number>>();
  const accounts = new Set<string>();
  const paymentsByYear = new Map<number, number>();
  const contributionsByYear = new Map<number, Record<string, number>>();
  const taxableIncomeByYear = new Map<number, number>();

  scenario.homePurchases.forEach((purchase) => {
    accounts.add(purchase.account);
    addFlow(flows, monthKey(purchase.date), purchase.account, -purchase.amount);
    if (monthKey(purchase.date) < startYm) {
      problems.push({
        path: "homePurchases",
        message:
          "A home-purchase event must be on or after the projection start month.",
        code: "homeDate",
        params: { date: purchase.date },
      });
    }
    if (drawdownYm && monthKey(purchase.date) >= drawdownYm) {
      problems.push({
        path: "homePurchases",
        message:
          "Home purchases must happen before drawdown starts.",
        code: "homeBeforeDrawdown",
        params: { year: drawdownYear },
      });
    }
    if (purchase.program === "HBP") {
      const repaymentAccount = purchase.repaymentAccount ?? purchase.account;
      accounts.add(repaymentAccount);
    }
  });

  participations.forEach((participation) => {
    participation.rows.forEach((row) => {
      paymentsByYear.set(
        row.year,
        (paymentsByYear.get(row.year) ?? 0) + row.designated,
      );
      addContribution(
        contributionsByYear,
        row.year,
        participation.repaymentAccount,
        row.designated,
      );
      addTaxable(taxableIncomeByYear, row.year, row.shortfall);
      if (row.designated > 0) {
        addFlow(
          flows,
          `${row.year}-01`,
          participation.repaymentAccount,
          row.designated,
        );
        addFlow(
          hbpFlows,
          `${row.year}-01`,
          participation.repaymentAccount,
          row.designated,
        );
      }
    });
  });

  const fhsaAccounts = scenario.accounts.filter(
    (account) => account.type === "FHSA",
  );
  const fhsaWithdrawals: FhsaWithdrawal[] = scenario.homePurchases
    .filter((purchase) => purchase.program === "FHSA")
    .map((purchase) => ({
      id: purchase.id,
      date: purchase.date,
      year: eventYear(purchase.date),
      account: purchase.account,
      amount: purchase.amount,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));

  const fhsaAccountsByOwner = new Map<string, typeof fhsaAccounts>();
  fhsaAccounts.forEach((account) => {
    const ownerId = accountOwnerById.get(account.id) ?? person.id;
    const group = fhsaAccountsByOwner.get(ownerId) ?? [];
    group.push(account);
    fhsaAccountsByOwner.set(ownerId, group);
  });

  const deadlines: FhsaDeadline[] = [];
  fhsaAccountsByOwner.forEach((accounts, ownerId) => {
    const openedOn =
      accounts
        .map((account) =>
          "openedOn" in account ? account.openedOn : undefined,
        )
        .filter((value): value is string => value !== undefined)
        .sort()[0] ?? null;
    const ownerWithdrawals = fhsaWithdrawals.filter(
      (withdrawal) =>
        (accountOwnerById.get(withdrawal.account) ?? person.id) === ownerId,
    );
    const candidates: Array<{
      readonly year: number;
      readonly reason: FhsaDeadline["reason"];
    }> = [{ year: age71YearFor(ownerId), reason: "age-71" }];
    if (openedOn) {
      candidates.push({
        year: Number(openedOn.slice(0, 4)) + FHSA_CONFIG.maxParticipationYears,
        reason: "fifteen-years",
      });
    }
    const firstWithdrawal = ownerWithdrawals[0];
    if (firstWithdrawal) {
      candidates.push({
        year:
          firstWithdrawal.year + FHSA_CONFIG.closeYearsAfterFirstWithdrawal,
        reason: "first-withdrawal",
      });
    }
    const earliest = candidates.reduce((a, b) => (a.year <= b.year ? a : b));
    deadlines.push({
      ownerId,
      accounts: accounts.map((account) => account.id),
      openedOn,
      deadlineYear: earliest.year,
      reason: earliest.reason,
    });

    ownerWithdrawals.forEach((withdrawal) => {
      if (withdrawal.year > earliest.year) {
        problems.push({
          path: "homePurchases",
          message:
            "This FHSA withdrawal is after the maximum participation period.",
          code: "fhsaAfterWithdrawal",
          params: {
            year: withdrawal.year,
            deadline: earliest.year,
          },
        });
      }
    });
  });
  deadlines.sort(
    (a, b) =>
      a.deadlineYear - b.deadlineYear || a.ownerId.localeCompare(b.ownerId),
  );

  const transfers: HomeTransfer[] = scenario.transfers.map((transfer) => {
    accounts.add(transfer.fromAccount);
    accounts.add(transfer.toAccount);
    addFlow(flows, monthKey(transfer.date), transfer.fromAccount, -transfer.amount);
    addFlow(flows, monthKey(transfer.date), transfer.toAccount, transfer.amount);
    return {
      id: transfer.id,
      date: transfer.date,
      year: eventYear(transfer.date),
      fromAccount: transfer.fromAccount,
      toAccount: transfer.toAccount,
      amount: transfer.amount,
    };
  });
  scenario.transfers.forEach((transfer) => {
    if (monthKey(transfer.date) < startYm) {
      problems.push({
        path: "transfers",
        message:
          "A transfer must be on or after the projection start month.",
        code: "homeDate",
        params: { date: transfer.date },
      });
    }
    if (drawdownYm && monthKey(transfer.date) >= drawdownYm) {
      problems.push({
        path: "transfers",
        message:
          "Transfers must happen before drawdown starts.",
        code: "homeBeforeDrawdown",
        params: { year: drawdownYear },
      });
    }
  });

  // The projection carries home flows only up to the month before drawdown.
  // A repayment in the drawdown January is applied by the drawdown engine, so
  // including it here would double-count it.
  const flowsByYm: Record<string, Record<string, number>> = {};
  [...flows.entries()]
    .filter(([ym]) => drawdownYm === null || ym < drawdownYm)
    .sort(([a], [b]) => a.localeCompare(b))
    .forEach(([ym, month]) => {
      flowsByYm[ym] = Object.fromEntries(
        [...month.entries()].sort(([a], [b]) => a.localeCompare(b)),
      );
    });
  const hbpContributionsByYm: Record<string, Record<string, number>> = {};
  [...hbpFlows.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .forEach(([ym, month]) => {
      hbpContributionsByYm[ym] = Object.fromEntries(
        [...month.entries()].sort(([a], [b]) => a.localeCompare(b)),
      );
    });

  return {
    hbp: {
      participations,
      totalWithdrawn: participations.reduce(
        (sum, participation) => sum + participation.totalWithdrawn,
        0,
      ),
      totalDesignated: participations.reduce(
        (sum, participation) => sum + participation.totalDesignated,
        0,
      ),
      totalShortfall: participations.reduce(
        (sum, participation) => sum + participation.totalShortfall,
        0,
      ),
      endingBalance: participations.reduce(
        (sum, participation) => sum + participation.endingBalance,
        0,
      ),
    },
    fhsa: {
      withdrawals: fhsaWithdrawals,
      deadlines,
    },
    transfers,
    flowsByYm,
    accounts,
    paymentsByYear,
    contributionsByYear,
    hbpContributionsByYm,
    taxableIncomeByYear,
    problems,
  };
}

/**
 * Balance available for the home flow in a month, including that month's
 * contributions and lump sums but not the home flow itself. The base
 * projection's end-of-month balance minus growth is the effective base after
 * every non-home flow.
 */
function balanceBeforeHomeFlow(
  projection: ProjectionResult,
  accountId: string,
  ym: string,
): number {
  const index = projection.ymIndex.get(monthKey(ym));
  if (index === undefined) return 0;
  const month = projection.months[index];
  if (!month) return 0;
  return (month.balances[accountId] ?? 0) - (month.growth[accountId] ?? 0);
}

function pushBalanceProblem(
  problems: ValidationProblem[],
  accountId: string,
  ym: string,
  amount: number,
  available: number,
): void {
  if (amount <= available + 0.005) return;
  problems.push({
    path: "homePurchases",
    message: `The withdrawal or transfer from ${accountId} in ${ym} exceeds the projected balance.`,
    code: "homeSourceBalance",
    params: {
      account: accountId,
      date: ym,
      requested: Math.round(amount),
      available: Math.round(available),
    },
  });
}

/**
 * Projection-aware checks that cannot live in the scenario schema: source
 * balances and an FHSA that is still open when drawdown starts.
 */
export function validateHomeModel(
  scenario: Scenario,
  today: string,
  projection: ProjectionResult,
  finalProjection: ProjectionResult = projection,
): ValidationProblem[] {
  const problems: ValidationProblem[] = [];

  scenario.homePurchases.forEach((purchase) => {
    const available = balanceBeforeHomeFlow(
      projection,
      purchase.account,
      purchase.date,
    );
    pushBalanceProblem(
      problems,
      purchase.account,
      purchase.date,
      purchase.amount,
      available,
    );
  });

  scenario.transfers.forEach((transfer) => {
    const available = balanceBeforeHomeFlow(
      projection,
      transfer.fromAccount,
      transfer.date,
    );
    pushBalanceProblem(
      problems,
      transfer.fromAccount,
      transfer.date,
      transfer.amount,
      available,
    );
  });

  const fhsaAccounts = scenario.accounts.filter(
    (account) => account.type === "FHSA",
  );
  const hasDrawdown =
    scenario.accounts.some(entersDrawdown) || scenario.pensions.length > 0;
  if (fhsaAccounts.length > 0 && hasDrawdown) {
    const drawdownYear = planSchedule(scenario, today).firstDrawdownYear;
    const drawdownYm = `${drawdownYear}-01`;
    const drawdownIndex = finalProjection.ymIndex.get(drawdownYm);
    const remaining = fhsaAccounts.reduce((sum, account) => {
      const atDrawdown =
        drawdownIndex === undefined
          ? undefined
          : finalProjection.accountBalances.get(account.id)?.[drawdownIndex];
      return (
        sum +
        (atDrawdown ?? finalProjection.openingBalances[account.id] ?? 0)
      );
    }, 0);
    if (remaining > 0.005) {
      problems.push({
        path: "homePurchases",
        message:
          "The FHSA still has a balance. Schedule a rollover or withdrawal before drawdown.",
        code: "fhsaAtDrawdown",
        params: { year: drawdownYear },
      });
    }
  }

  return problems;
}
