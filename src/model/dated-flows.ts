import type {
  Scenario,
  ValidationProblem,
} from "../schema/scenario";
import {
  addMonths,
  yearMonth,
  type YearMonth,
} from "./dates";
import { simulateDebtPayoff, type DebtLumpSum } from "./debt";
import { monthlyDebtTopUp } from "./income";
import { entersDrawdown } from "./inclusion";
import { parseYearMonth, projectionStartMonth } from "./parse";
import { projectionMonthCount } from "./projection";
import { planSchedule } from "./schedule";

/**
 * Warn when a dated one-off amount falls outside the window its engine reads.
 * The row is retained so a later plan-date change can bring it back; nothing is
 * applied in the meantime. The warnings are deliberately model-aware because
 * the projection start, drawdown year, and debt payoff month depend on `today`.
 */
export function validateDatedFlows(
  scenario: Scenario,
  today: string,
): ValidationProblem[] {
  const problems: ValidationProblem[] = [];
  const start = projectionStartMonth(today);
  const schedule = planSchedule(scenario, today);
  const hasDrawdown =
    scenario.accounts.some(entersDrawdown) || scenario.pensions.length > 0;

  let lastProjection: YearMonth | null = null;
  if (scenario.accounts.length > 0) {
    if (hasDrawdown && schedule.retired) {
      lastProjection = null;
    } else if (hasDrawdown) {
      lastProjection = yearMonth(schedule.firstDrawdownYear, 1);
    } else {
      lastProjection = addMonths(
        start,
        Math.max(0, projectionMonthCount(scenario) - 1),
      );
    }
  }

  scenario.events.forEach((event, index) => {
    const parsed = parseYearMonth(event.date);
    if (!parsed) return;
    if (
      lastProjection === null ||
      parsed.ym < start.ym ||
      parsed.ym > lastProjection.ym
    ) {
      problems.push({
        path: `events.${index}.date`,
        message: `The dated amount in ${parsed.ym} is outside the accumulation projection and is not applied.`,
        code: "eventOutsideProjection",
        params: { date: parsed.ym },
      });
    }
  });

  const firstExpenseYear = hasDrawdown ? schedule.firstDrawdownYear : null;
  const lastExpenseYear = hasDrawdown
    ? schedule.firstDrawdownYear + schedule.yearCount - 1
    : null;

  scenario.oneOffExpenses.forEach((expense, index) => {
    if (expense.amount <= 0.005) return;
    const year = Number(expense.date.slice(0, 4));
    if (
      firstExpenseYear === null ||
      lastExpenseYear === null ||
      year < firstExpenseYear ||
      year > lastExpenseYear
    ) {
      problems.push({
        path: `oneOffExpenses.${index}.date`,
        message: `The one-off expense in ${expense.date.slice(0, 7)} is outside the drawdown years and is not applied.`,
        code: "expenseOutsideDrawdown",
        params: { date: expense.date.slice(0, 7) },
      });
    }
  });

  const lumpSums: DebtLumpSum[] = scenario.debts.lumpSums.map((entry) => ({
    id: entry.id,
    date: entry.date,
    amount: entry.amount,
    target: entry.target,
  }));

  if (lumpSums.length > 0) {
    const sim = simulateDebtPayoff(
      scenario.debts.loans,
      scenario.debts.strategy,
      Math.max(0, monthlyDebtTopUp(scenario.debts)),
      lumpSums,
      today,
    );

    sim.unappliedEntries.forEach((entry) => {
      const index = scenario.debts.lumpSums.findIndex(
        (lumpSum) => lumpSum.id === entry.id,
      );
      problems.push({
        path: `debts.lumpSums.${index}.date`,
        message: `The lump sum in ${entry.ym} is not applied by the debt simulation.`,
        code: "lumpSumOutsideSimulation",
        params: { date: entry.ym, reason: entry.reason },
      });
    });
  }

  return problems;
}
