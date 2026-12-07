import { formatMoney, formatYear, formatYearMonth } from "../format";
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
export function buildCover(view: ScenarioView): CoverModel | null {
  const { summary, markers } = view.timeline;

  if (isDebtOnlyScenario(view.scenario)) {
    const lastDebt = view.timeline.debtSeries.at(-1)?.remainingDebt ?? 0;
    const debtFree = summary.debtFree;

    return {
      primary: debtFree
        ? {
            label: "Debt-free",
            value: formatYearMonth(debtFree.period),
            sub: `Age ${Math.round(debtFree.age)}`,
          }
        : {
            label: "Debt remaining",
            value: formatMoney(lastDebt),
            sub: "At the end of the horizon",
          },
      secondary: {
        label: "Starting debt",
        value: formatMoney(startingDebt(view)),
        sub: `${view.scenario.debts.loans.length} ${
          view.scenario.debts.loans.length === 1 ? "loan" : "loans"
        }`,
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
        label: retired ? "Portfolio today" : "Portfolio at retirement",
        value: formatMoney(summary.retirementBalance),
        sub: retired
          ? `Retired at ${view.scenario.you.planStartAge}`
          : `At age ${view.scenario.you.planStartAge}`,
      },
      secondary: debtFree
        ? {
            label: "Debt-free",
            value: formatYearMonth(debtFree.period),
            sub: `Age ${Math.round(debtFree.age)}`,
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
      label: "Projected balance",
      value: formatMoney(view.lastBalance),
      sub: `At ${formatYear(lastYear)}`,
    },
    secondary: null,
    sparkline: view.timeline.overviewSeries.map((point) => point.netWorth),
    tone: "default",
    duplicateCardIds: ["projected-balance"],
  };
}
