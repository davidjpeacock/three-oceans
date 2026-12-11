import type { Account, Scenario } from "../schema/scenario";
import { buildDebtModel } from "./debt";
import {
  buildDrawdown,
  type DrawdownResult,
} from "./drawdown";
import { buildHomeModel, type HomePurchaseModel } from "./home";
import { annualDesiredIncome } from "./income";
import {
  accountContributionFlows,
  isContributionAccount,
} from "./contributions";
import { inflationFactorForYear } from "./dates";
import type { OutputValue } from "./output";
import {
  buildProjection,
  type ProjectionResult,
  type ProjectionRolloverPlan,
} from "./projection";

/**
 * Solver policy for the income-capacity report. These values are part of the
 * documented rule in `doc/METHODOLOGY.md`; change them together with the
 * methodology and the proof suite.
 */
export const CAPACITY_SOLVER = {
  /** Safety cap for every bisection; a converged solve stops earlier. */
  maxIterations: 60,
  /** A year meets the target when net income is this close to it. */
  incomeTolerance: 0.5,
  /** Income and monthly-contribution bisections stop within one dollar. */
  moneyPrecision: 1,
  /** Uniform contribution scaling is reported unreachable past this factor. */
  contributionScaleCap: 100,
  /** The return delta is capped at this many percentage points. */
  returnDeltaCap: 0.1,
  /** Return bisections stop within one basis point (0.01 percentage point). */
  returnPrecision: 0.0001,
} as const;

export type CapacityShortfall = {
  readonly year: number;
  readonly age: number;
  /** After-tax gap for the year, in today's dollars. */
  readonly shortfall: number;
  /** One-off expenses in the year, in today's dollars. */
  readonly oneOffExpense: number;
};

export type CapacityContributionSolve = {
  readonly currentMonthly: number;
  readonly requiredMonthly: number;
  readonly extraMonthly: number;
  readonly reachable: boolean;
  readonly hasContributions: boolean;
};

export type CapacityReturnSolve = {
  readonly requiredDelta: number;
  readonly reachable: boolean;
  readonly hasReturns: boolean;
};

export type CapacityReport = {
  readonly planEndAge: number;
  readonly hasTarget: boolean;
  readonly targetIncome: number;
  /** True when the target includes modelled debt payments during drawdown. */
  readonly hasDebtTarget: boolean;
  /** Last drawdown year with a modelled debt payment, or null. */
  readonly debtTargetEndYear: number | null;
  /** True when debt payments continue through the last drawdown year. */
  readonly debtTargetEndsAtPlanEnd: boolean;
  /** Maximum constant after-tax income the current inputs sustain, today's dollars. */
  readonly sustainableIncome: number;
  /** Target minus sustainable income; positive means a capacity gap. */
  readonly targetGap: number;
  readonly meetsTarget: boolean;
  readonly shortfalls: readonly CapacityShortfall[];
  readonly firstShortfall: CapacityShortfall | null;
  /** Terminal portfolio balance in today's dollars. */
  readonly endingBalance: number;
  readonly contributions: CapacityContributionSolve;
  readonly returns: CapacityReturnSolve;
};

export type CapacityBase = {
  readonly projection: ProjectionResult;
  readonly drawdown: DrawdownResult;
  readonly rollover: ProjectionRolloverPlan;
  readonly home?: HomePurchaseModel;
};

function numeric(value: OutputValue | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function withTarget(scenario: Scenario, target: number): Scenario {
  return {
    ...scenario,
    assumptions: {
      ...scenario.assumptions,
      desiredAfterTaxIncome: target,
      desiredIncomeUnit: "Annual",
    },
  };
}

function withContributionTotal(
  scenario: Scenario,
  totalMonthly: number,
  currentMonthly: number,
): Scenario {
  if (currentMonthly <= 0) return scenario;
  const factor = totalMonthly / currentMonthly;
  return {
    ...scenario,
    accounts: scenario.accounts.map((account) => {
      if (!isContributionAccount(account)) return account;
      if (
        account.type === "DC" &&
        account.contributionBasis === "Percent"
      ) {
        return {
          ...account,
          employeeContributionPercent:
            (account.employeeContributionPercent ?? 0) * factor,
        };
      }
      return {
        ...account,
        contributionAmount: account.contributionAmount * factor,
      };
    }),
  };
}

function withReturnDelta(scenario: Scenario, delta: number): Scenario {
  return {
    ...scenario,
    accounts: scenario.accounts.map((account): Account => {
      const annualReturn = Math.min(1, account.annualReturn + delta);
      if ("retirementAllocation" in account && account.retirementAllocation) {
        return {
          ...account,
          annualReturn,
          retirementAllocation: {
            ...account.retirementAllocation,
            annualReturn: Math.min(
              1,
              account.retirementAllocation.annualReturn + delta,
            ),
          },
        };
      }
      return { ...account, annualReturn };
    }),
  };
}

/**
 * Highest modelled return for an account, including the moved share. The
 * capacity solver uses it to keep one uniform delta under the schema maximum.
 */
function highestAccountReturn(account: Account): number {
  const allocation =
    "retirementAllocation" in account
      ? account.retirementAllocation
      : undefined;
  return allocation
    ? Math.max(account.annualReturn, allocation.annualReturn)
    : account.annualReturn;
}

function rebuild(
  scenario: Scenario,
  today: string,
  rollover: ProjectionRolloverPlan,
  debtPayments: ReadonlyMap<number, number>,
  home: HomePurchaseModel,
): DrawdownResult {
  const projection = buildProjection(scenario, today, rollover, home);
  return buildDrawdown(scenario, today, projection, debtPayments, home);
}

function drawdownAt(
  scenario: Scenario,
  today: string,
  projection: ProjectionResult,
  target: number,
  debtPayments: ReadonlyMap<number, number>,
  home: HomePurchaseModel,
): DrawdownResult {
  return buildDrawdown(
    withTarget(scenario, target),
    today,
    projection,
    debtPayments,
    home,
  );
}

/** The shared criterion: every drawdown year reaches its indexed target. */
function meetsTarget(drawdown: DrawdownResult): boolean {
  return drawdown.rows.every((row) => {
    const net = numeric(row.values["summary.netIncome"]);
    const target = numeric(row.values["series.targetNet"]);
    return target - net <= CAPACITY_SOLVER.incomeTolerance;
  });
}

function shortfallsFor(
  drawdown: DrawdownResult,
  inflationRate: number,
): CapacityShortfall[] {
  const shortfalls: CapacityShortfall[] = [];
  drawdown.rows.forEach((row) => {
    const net = numeric(row.values["summary.netIncome"]);
    const target = numeric(row.values["series.targetNet"]);
    const gap = target - net;
    if (gap <= CAPACITY_SOLVER.incomeTolerance) return;
    const year = numeric(row.values["timeline.year"]);
    const factor = inflationFactorForYear(
      inflationRate,
      year,
      drawdown.baseCalendarYear,
    );
    const oneOffExpense = (drawdown.oneOffExpensesByYear.get(year) ?? []).reduce(
      (sum, expense) => sum + expense.amount,
      0,
    );
    shortfalls.push({
      year,
      age: numeric(row.values["timeline.age"]),
      shortfall: gap / factor,
      oneOffExpense,
    });
  });
  return shortfalls;
}

function totalDrawdownBalance(drawdown: DrawdownResult): number {
  return drawdown.accounts.reduce(
    (total, account) => total + account.initialBalance,
    0,
  );
}

function debtPhaseFor(drawdown: DrawdownResult): {
  readonly hasDebtTarget: boolean;
  readonly debtTargetEndYear: number | null;
  readonly debtTargetEndsAtPlanEnd: boolean;
} {
  let lastYear: number | null = null;
  let debtTargetEndYear: number | null = null;

  drawdown.rows.forEach((row) => {
    const year = numeric(row.values["timeline.year"]);
    lastYear = year;
    if ((drawdown.debtPaymentsByYear.get(year) ?? 0) > 0.005) {
      debtTargetEndYear = year;
    }
  });

  return {
    hasDebtTarget: debtTargetEndYear !== null,
    debtTargetEndYear,
    debtTargetEndsAtPlanEnd:
      debtTargetEndYear !== null && debtTargetEndYear === lastYear,
  };
}

/**
 * Maximum constant target that still satisfies the criterion. The upper bound
 * is provably infeasible: no drawdown year can pay more than its opening
 * balance plus government and DB income, and tax is non-negative.
 */
function solveSustainableIncome(
  scenario: Scenario,
  today: string,
  projection: ProjectionResult,
  drawdown: DrawdownResult,
  debtPayments: ReadonlyMap<number, number>,
  home: HomePurchaseModel,
): number {
  const firstRow = drawdown.rows[0];
  const firstYear = numeric(firstRow?.values["timeline.year"]);
  const firstFactor = inflationFactorForYear(
    scenario.assumptions.inflationRate,
    firstYear,
    drawdown.baseCalendarYear,
  );
  // Benefits are highest at a zero target because GIS tapers with income.
  // Using that benefit level keeps the upper bound infeasible when GIS is in
  // the model.
  const zeroTarget = drawdownAt(
    scenario,
    today,
    projection,
    0,
    debtPayments,
    home,
  );
  const firstBenefits =
    numeric(zeroTarget.rows[0]?.values["gov.total"]) +
    numeric(zeroTarget.rows[0]?.values["pension.total"]);
  const upper =
    (totalDrawdownBalance(drawdown) + firstBenefits) / firstFactor +
    CAPACITY_SOLVER.moneyPrecision;

  const met = (target: number): boolean =>
    meetsTarget(
      drawdownAt(scenario, today, projection, target, debtPayments, home),
    );

  if (!met(0)) return 0;
  if (met(upper)) return Math.floor(upper);

  let low = 0;
  let high = upper;
  for (
    let iteration = 0;
    iteration < CAPACITY_SOLVER.maxIterations &&
    high - low > CAPACITY_SOLVER.moneyPrecision;
    iteration += 1
  ) {
    const mid = (low + high) / 2;
    if (met(mid)) low = mid;
    else high = mid;
  }
  return Math.max(0, Math.floor(low));
}

function solveContributions(
  scenario: Scenario,
  today: string,
  rollover: ProjectionRolloverPlan,
  currentMonthly: number,
  debtPayments: ReadonlyMap<number, number>,
  home: HomePurchaseModel,
): CapacityContributionSolve {
  if (currentMonthly <= 0) {
    return {
      currentMonthly: 0,
      requiredMonthly: 0,
      extraMonthly: 0,
      reachable: false,
      hasContributions: false,
    };
  }

  const metAt = (totalMonthly: number): boolean =>
    meetsTarget(
      rebuild(
        withContributionTotal(scenario, totalMonthly, currentMonthly),
        today,
        rollover,
        debtPayments,
        home,
      ),
    );

  const unchanged: CapacityContributionSolve = {
    currentMonthly,
    requiredMonthly: currentMonthly,
    extraMonthly: 0,
    reachable: true,
    hasContributions: true,
  };
  if (metAt(currentMonthly)) return unchanged;

  const cap = currentMonthly * CAPACITY_SOLVER.contributionScaleCap;
  if (!metAt(cap)) {
    return {
      currentMonthly,
      requiredMonthly: 0,
      extraMonthly: 0,
      reachable: false,
      hasContributions: true,
    };
  }

  let low = currentMonthly;
  let high = cap;
  for (
    let iteration = 0;
    iteration < CAPACITY_SOLVER.maxIterations &&
    high - low > CAPACITY_SOLVER.moneyPrecision;
    iteration += 1
  ) {
    const mid = (low + high) / 2;
    if (metAt(mid)) high = mid;
    else low = mid;
  }

  const requiredMonthly = Math.ceil(high);
  return {
    currentMonthly,
    requiredMonthly,
    extraMonthly: Math.max(0, requiredMonthly - currentMonthly),
    reachable: true,
    hasContributions: true,
  };
}

function solveReturns(
  scenario: Scenario,
  today: string,
  rollover: ProjectionRolloverPlan,
  debtPayments: ReadonlyMap<number, number>,
  home: HomePurchaseModel,
): CapacityReturnSolve {
  if (scenario.accounts.length === 0) {
    return { requiredDelta: 0, reachable: false, hasReturns: false };
  }

  const highestReturn = Math.max(
    ...scenario.accounts.map(highestAccountReturn),
  );
  const cap = Math.min(
    CAPACITY_SOLVER.returnDeltaCap,
    Math.max(0, 1 - highestReturn),
  );
  if (cap <= 0) {
    return { requiredDelta: 0, reachable: false, hasReturns: true };
  }

  const metAt = (delta: number): boolean =>
    meetsTarget(
      rebuild(
        withReturnDelta(scenario, delta),
        today,
        rollover,
        debtPayments,
        home,
      ),
    );

  if (metAt(0)) {
    return { requiredDelta: 0, reachable: true, hasReturns: true };
  }
  if (!metAt(cap)) {
    return { requiredDelta: 0, reachable: false, hasReturns: true };
  }

  let low = 0;
  let high = cap;
  for (
    let iteration = 0;
    iteration < CAPACITY_SOLVER.maxIterations &&
    high - low > CAPACITY_SOLVER.returnPrecision;
    iteration += 1
  ) {
    const mid = (low + high) / 2;
    if (metAt(mid)) high = mid;
    else low = mid;
  }

  const requiredDelta =
    Math.ceil(high / CAPACITY_SOLVER.returnPrecision) *
    CAPACITY_SOLVER.returnPrecision;
  return { requiredDelta, reachable: true, hasReturns: true };
}

/**
 * Derived output over the existing projection and drawdown. It never changes an
 * existing financial result: the criterion is the documented indexed target
 * checked in every drawdown year, and the solves rerun the same pure engine
 * with one input changed at a time.
 *
 * Returns `null` when the plan has no drawdown.
 */
export function buildCapacityReport(
  scenario: Scenario,
  today: string,
  base?: CapacityBase,
): CapacityReport | null {
  const rollover =
    base?.rollover ?? buildDebtModel(scenario, today).rollover.projection;
  const home = base?.home ?? buildHomeModel(scenario, today);
  const projection =
    base?.projection ?? buildProjection(scenario, today, rollover, home);
  const drawdown =
    base?.drawdown ??
    buildDrawdown(scenario, today, projection, undefined, home);

  if (drawdown.empty) return null;

  const debtPayments = drawdown.debtPaymentsByYear;
  const debtPhase = debtPhaseFor(drawdown);
  const targetIncome = Math.max(
    0,
    annualDesiredIncome(scenario.assumptions),
  );
  const hasTarget = targetIncome > 0;
  const shortfalls = hasTarget
    ? shortfallsFor(drawdown, scenario.assumptions.inflationRate)
    : [];
  const meets = shortfalls.length === 0;

  const lastRow = drawdown.rows[drawdown.rows.length - 1];
  const lastYear = numeric(lastRow?.values["timeline.year"]);
  const lastFactor = inflationFactorForYear(
    scenario.assumptions.inflationRate,
    lastYear,
    drawdown.baseCalendarYear,
  );
  const endingBalance =
    numeric(lastRow?.values["summary.totalEndBalance"]) / lastFactor;

  const sustainableIncome = solveSustainableIncome(
    scenario,
    today,
    projection,
    drawdown,
    debtPayments,
    home,
  );

  const currentMonthly = scenario.accounts.reduce(
    (total, account) =>
      total + accountContributionFlows(account).employeeMonthly,
    0,
  );

  let contributions: CapacityContributionSolve = {
    currentMonthly,
    requiredMonthly: currentMonthly,
    extraMonthly: 0,
    reachable: true,
    hasContributions: currentMonthly > 0,
  };
  let returns: CapacityReturnSolve = {
    requiredDelta: 0,
    reachable: true,
    hasReturns: scenario.accounts.length > 0,
  };

  if (hasTarget && !meets) {
    contributions = solveContributions(
      scenario,
      today,
      rollover,
      currentMonthly,
      debtPayments,
      home,
    );
    returns = solveReturns(
      scenario,
      today,
      rollover,
      debtPayments,
      home,
    );
  }

  return {
    planEndAge: drawdown.endAge,
    hasTarget,
    targetIncome,
    hasDebtTarget: debtPhase.hasDebtTarget,
    debtTargetEndYear: debtPhase.debtTargetEndYear,
    debtTargetEndsAtPlanEnd: debtPhase.debtTargetEndsAtPlanEnd,
    sustainableIncome,
    targetGap: hasTarget ? targetIncome - sustainableIncome : 0,
    meetsTarget: meets,
    shortfalls,
    firstShortfall: shortfalls[0] ?? null,
    endingBalance,
    contributions,
    returns,
  };
}
