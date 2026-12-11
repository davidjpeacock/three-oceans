import { buildCapacityReport, type CapacityReport } from "../../model/capacity";
import { columnsForSection, columnsForSurface } from "../../model/columns";
import type { Column } from "../../model/columns";
import { buildDebtModel, type DebtModel } from "../../model/debt";
import {
  buildDrawdown,
  type DrawdownAccount,
  type DrawdownOneOffExpense,
} from "../../model/drawdown";
import {
  buildHomeModel,
  validateHomeModel,
  type HomePurchaseModel,
} from "../../model/home";
import { buildProjection } from "../../model/projection";
import { validateDatedFlows } from "../../model/dated-flows";
import { ZERO_TOLERANCE } from "../timeline/debtColumnDisplay";
import {
  buildTimeline,
  type TimelineResult,
  type TimelineRow,
} from "../../model/timeline";
import type { ColumnSurface } from "../../model/columns";
import type { Scenario, ValidationProblem } from "../../schema/scenario";

export type Section = "accumulation" | "drawdown";

export type MobilePeriod = {
  readonly key: string;
  readonly section: Section;
  readonly period: string;
  readonly year: number;
  readonly age: number;
  readonly values: Readonly<Record<string, string | number | boolean>>;
  /** After-tax target gap for this year, in today's dollars. */
  readonly shortfall?: number;
  /** One-off retirement expenses in this drawdown year, in today's dollars. */
  readonly oneOffExpenses?: readonly DrawdownOneOffExpense[];
};

export type ScenarioView = {
  readonly scenario: Scenario;
  readonly today: string;
  readonly timeline: TimelineResult;
  readonly monthlyRows: readonly TimelineRow[];
  readonly accumulationYearRows: readonly TimelineRow[];
  readonly annualRows: readonly TimelineRow[];
  readonly drawdownAccounts: readonly DrawdownAccount[];
  readonly hasAccumulation: boolean;
  readonly hasDrawdown: boolean;
  readonly hasDebt: boolean;
  readonly hasHome: boolean;
  readonly hasDbPensions: boolean;
  readonly hasGovernmentBenefits: boolean;
  readonly capacity: CapacityReport | null;
  readonly debt: DebtModel;
  readonly oneOffExpensesByYear: ReadonlyMap<
    number,
    readonly DrawdownOneOffExpense[]
  >;
  readonly home: HomePurchaseModel;
  readonly homeFhsaBalances: Readonly<Record<string, number>>;
  readonly datedFlowProblems: readonly ValidationProblem[];
  readonly lastBalance: number;
};

function numeric(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/**
 * A debt-only plan has no investment or pension timeline. The results surface
 * still shows the debt panel, but the retirement-oriented summary cards and
 * hero copy do not apply.
 */
export function isDebtOnlyScenario(scenario: Scenario): boolean {
  return (
    scenario.accounts.length === 0 &&
    scenario.pensions.length === 0 &&
    scenario.debts.loans.length > 0
  );
}

function yearEndRows(
  rows: readonly TimelineRow[],
): readonly TimelineRow[] {
  const byYear = new Map<number, TimelineRow>();
  rows.forEach((row) => {
    byYear.set(numeric(row.values["timeline.year"]), row);
  });
  return [...byYear.values()];
}

/**
 * Build every model output the results view needs. This is UI orchestration
 * only: the financial rules stay in `src/model/`.
 */
export function buildScenarioView(
  scenario: Scenario,
  today: string,
): ScenarioView {
  const debt = buildDebtModel(scenario, today);
  const home = buildHomeModel(scenario, today);
  const baseProjection = buildProjection(
    scenario,
    today,
    debt.rollover.projection,
  );
  const projection = buildProjection(
    scenario,
    today,
    debt.rollover.projection,
    home,
  );
  const homeProblems = validateHomeModel(
    scenario,
    today,
    baseProjection,
    projection,
  );
  const datedFlowProblems = validateDatedFlows(scenario, today);
  const drawdown = buildDrawdown(
    scenario,
    today,
    projection,
    undefined,
    home,
  );
  const capacity = buildCapacityReport(scenario, today, {
    projection,
    drawdown,
    rollover: debt.rollover.projection,
    home,
  });
  const timeline = buildTimeline({ scenario, projection, drawdown, debt });
  const lastProjectionIndex = projection.months.length - 1;
  const homeFhsaBalances = Object.fromEntries(
    scenario.accounts
      .filter((account) => account.type === "FHSA")
      .map((account) => [
        account.id,
        projection.accountBalances.get(account.id)?.[lastProjectionIndex] ??
          projection.openingBalances[account.id] ??
          0,
      ]),
  );

  const monthlyRows = timeline.rows.filter(
    (row) => row.resolution === "monthly",
  );
  const annualRows = timeline.rows.filter(
    (row) => row.resolution === "annual",
  );
  const lastRow = timeline.rows[timeline.rows.length - 1];

  return {
    scenario,
    today,
    timeline,
    monthlyRows,
    accumulationYearRows: yearEndRows(monthlyRows),
    annualRows,
    drawdownAccounts: drawdown.accounts,
    hasAccumulation: monthlyRows.length > 0,
    hasDrawdown: annualRows.length > 0,
    hasDebt: timeline.debtSeries.length > 0,
    hasHome:
      home.hbp.participations.length > 0 ||
      home.fhsa.withdrawals.length > 0 ||
      home.transfers.length > 0 ||
      scenario.accounts.some((account) => account.type === "FHSA"),
    hasDbPensions: drawdown.hasDbPensions,
    hasGovernmentBenefits: scenario.household.persons.some(
      (person) => person.cpp.baseAt65 > 0 || person.oas.baseAt65 > 0,
    ),
    capacity,
    debt,
    oneOffExpensesByYear: drawdown.oneOffExpensesByYear,
    home: { ...home, problems: [...home.problems, ...homeProblems] },
    homeFhsaBalances,
    datedFlowProblems,
    lastBalance: numeric(lastRow?.values["portfolio.balance"]),
  };
}

/**
 * Registry columns that apply to a section and actually contain values. Columns
 * for absent plan parts (no debt, no government benefits, no drawdown) never
 * reach the rendered surfaces. A debt column is kept only when the section has
 * nonzero debt activity; the accumulation section checks every monthly row so
 * a loan paid off before December still keeps its columns in the detail.
 */
export function columnsForView(
  view: ScenarioView,
  section: Section,
  surface: ColumnSurface,
): Column[] {
  const sectionColumns = columnsForSurface(
    columnsForSection(view.timeline.columns, section),
    surface,
  );
  const sectionRows =
    section === "accumulation" ? view.accumulationYearRows : view.annualRows;
  const debtRows =
    section === "accumulation" ? view.monthlyRows : view.annualRows;

  return sectionColumns.filter((column) => {
    const groupKey =
      column.group.kind === "core" ? column.group.key : null;
    if (groupKey === "government" && !view.hasGovernmentBenefits) {
      return false;
    }

    if (groupKey === "debt" || groupKey === "debtBaseline") {
      return debtRows.some((row) => {
        const value = row.values[column.id];
        return (
          typeof value === "number" &&
          Number.isFinite(value) &&
          Math.abs(value) > ZERO_TOLERANCE
        );
      });
    }

    const optionalGroup =
      groupKey === "government" || groupKey === "dbPension";
    if (optionalGroup) {
      return sectionRows.some((row) => {
        const value = row.values[column.id];
        return (
          typeof value === "number" &&
          Math.abs(value) > ZERO_TOLERANCE
        );
      });
    }

    return sectionRows.some((row) => {
      const value = row.values[column.id];
      return value !== undefined && value !== "";
    });
  });
}

/**
 * Mobile cards show one period per year: the December row during accumulation
 * and the annual row during drawdown. This keeps the phone surface short enough
 * to read without turning it into a horizontal grid.
 */
export function mobilePeriods(view: ScenarioView): MobilePeriod[] {
  const accumulation = view.accumulationYearRows.map((row) => ({
    key: `m-${row.key}`,
    section: "accumulation" as const,
    period: String(numeric(row.values["timeline.year"])),
    year: numeric(row.values["timeline.year"]),
    age: numeric(row.values["timeline.age"]),
    values: row.values,
  }));

  const shortfallByYear = new Map(
    (view.capacity?.shortfalls ?? []).map((entry) => [
      entry.year,
      entry.shortfall,
    ]),
  );

  const drawdown = view.annualRows.map((row) => {
    const year = numeric(row.values["timeline.year"]);
    const shortfall = shortfallByYear.get(year);
    const oneOffExpenses = view.oneOffExpensesByYear.get(year);
    return {
      key: `a-${row.key}`,
      section: "drawdown" as const,
      period: String(year),
      year,
      age: numeric(row.values["timeline.age"]),
      values: row.values,
      ...(shortfall === undefined ? {} : { shortfall }),
      ...(oneOffExpenses === undefined ? {} : { oneOffExpenses }),
    };
  });

  return [...accumulation, ...drawdown];
}
