import { primaryPerson } from "../../model/household";
import type { Formatters } from "../format";
import type { Messages } from "../i18n/messages";
import { isDebtOnlyScenario, type ScenarioView } from "./buildView";

export type CoverFigure = {
  readonly label: string;
  readonly value: string;
  readonly sub: string;
};

export type CoverModel = {
  readonly primary: CoverFigure;
  readonly secondary: CoverFigure | null;
  readonly sparkline: readonly number[];
  readonly tone: "default" | "debt";
  /** Summary cards promoted into the cover and hidden on phones. */
  readonly duplicateCardIds: readonly string[];
};

function startingDebt(view: ScenarioView): number {
  return view.scenario.debts.loans.reduce(
    (sum, loan) => sum + loan.balance,
    0,
  );
}

/**
 * The mobile cover leads with the plan's destination. A retirement plan shows
 * the portfolio at retirement and the debt-free milestone; a debt-only plan
 * shows the payoff date and the starting balance.
 */
export function buildCover(
  view: ScenarioView,
  messages: Messages,
  format: Formatters,
): CoverModel | null {
  const { summary, markers } = view.timeline;
  const copy = messages.cover;

  if (isDebtOnlyScenario(view.scenario)) {
    const lastDebt = view.timeline.debtSeries.at(-1)?.remainingDebt ?? 0;
    const debtFree = summary.debtFree;

    return {
      primary: debtFree
        ? {
            label: copy.debtFree,
            value: format.yearMonth(debtFree.period),
            sub: messages.common.age(debtFree.age),
          }
        : {
            label: copy.debtRemaining,
            value: format.money(lastDebt),
            sub: copy.endOfHorizon,
          },
      secondary: {
        label: copy.startingDebt,
        value: format.money(startingDebt(view)),
        sub: copy.loans(view.scenario.debts.loans.length),
      },
      sparkline: view.timeline.debtSeries.map((point) => point.remainingDebt),
      tone: "debt",
      duplicateCardIds: debtFree
        ? ["debt-free", "starting-debt"]
        : ["starting-debt"],
    };
  }

  if (view.hasDrawdown) {
    const debtFree = summary.debtFree;
    const retired = view.timeline.retired;

    return {
      primary: {
        label: retired ? copy.portfolioToday : copy.portfolioAtRetirement,
        value: format.money(summary.retirementBalance),
        sub: retired
          ? copy.retiredAt(primaryPerson(view.scenario).planStartAge)
          : copy.atAge(primaryPerson(view.scenario).planStartAge),
      },
      secondary: debtFree
        ? {
            label: copy.debtFree,
            value: format.yearMonth(debtFree.period),
            sub: messages.common.age(debtFree.age),
          }
        : null,
      sparkline: view.timeline.overviewSeries.map((point) => point.netWorth),
      tone: "default",
      duplicateCardIds: debtFree
        ? ["retirement-balance", "debt-free"]
        : ["retirement-balance"],
    };
  }

  const lastRow = view.timeline.rows.at(-1);
  if (!lastRow) return null;

  const lastYear = Number(
    lastRow.values["timeline.year"] ?? markers.planEnd.year,
  );

  return {
    primary: {
      label: copy.projectedBalance,
      value: format.money(view.lastBalance),
      sub: copy.atYear(format.year(lastYear)),
    },
    secondary: null,
    sparkline: view.timeline.overviewSeries.map((point) => point.netWorth),
    tone: "default",
    duplicateCardIds: ["projected-balance"],
  };
}
