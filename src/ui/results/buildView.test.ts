import { describe, expect, it } from "vitest";

import type { Column } from "../../model/columns";
import type { TimelineRow } from "../../model/timeline";
import { SAMPLE_SCENARIO, SAMPLE_SCENARIOS } from "../../schema/samples";
import {
  buildScenarioView,
  columnsForView,
  type ScenarioView,
} from "./buildView";

const TODAY = "2026-12-03";
const CAR_LOAN = SAMPLE_SCENARIOS.find(
  (sample) => sample.id === "renter-car-loan",
);
if (!CAR_LOAN) throw new Error("Missing renter-car-loan sample");

function ids(
  view: ScenarioView,
  section: "accumulation" | "drawdown",
): string[] {
  return columnsForView(view, section, "desktop").map((column) => column.id);
}

function row(
  key: string,
  resolution: TimelineRow["resolution"],
  values: Record<string, number>,
): TimelineRow {
  return {
    key,
    resolution,
    values: {
      "timeline.year": Number(key.slice(0, 4)),
      ...values,
    },
  };
}

/**
 * Force every registry column visible so the test observes the section filter,
 * including the minimums-only columns that are hidden by default.
 */
function viewWithRows(rows: {
  readonly monthlyRows?: readonly TimelineRow[];
  readonly accumulationYearRows?: readonly TimelineRow[];
  readonly annualRows?: readonly TimelineRow[];
}): ScenarioView {
  const base = buildScenarioView(SAMPLE_SCENARIO, TODAY);
  const columns: Column[] = base.timeline.columns.map((column) => ({
    ...column,
    defaultVisible: true,
  }));
  return {
    ...base,
    timeline: { ...base.timeline, columns },
    monthlyRows: rows.monthlyRows ?? [],
    accumulationYearRows: rows.accumulationYearRows ?? [],
    annualRows: rows.annualRows ?? [],
  };
}

describe("columnsForView debt visibility", () => {
  it("hides zero-only debt columns from the retirement section", () => {
    const view = buildScenarioView(CAR_LOAN.scenario, TODAY);
    const drawdown = ids(view, "drawdown");

    expect(drawdown).toContain("debt.total.cumulativeInterest");
    expect(drawdown).not.toContain("debt.l_car.paid");
    expect(drawdown).not.toContain("debt.l_car.principal");
    expect(drawdown).not.toContain("debt.l_car.interest");
    expect(drawdown).not.toContain("debt.l_car.endBalance");
    expect(drawdown).not.toContain("debt.total.remainingDebt");
  });

  it("keeps accumulation debt columns while the monthly rows have activity", () => {
    const view = buildScenarioView(CAR_LOAN.scenario, TODAY);
    const accumulation = ids(view, "accumulation");

    expect(accumulation).toEqual(
      expect.arrayContaining([
        "debt.l_car.paid",
        "debt.l_car.principal",
        "debt.l_car.interest",
        "debt.l_car.endBalance",
        "debt.total.remainingDebt",
        "debt.total.cumulativeInterest",
      ]),
    );
  });

  it("drops every debt column from a zero-only section", () => {
    const debtIds = [
      "debt.l_car.paid",
      "debt.l_car.principal",
      "debt.l_car.interest",
      "debt.l_car.endBalance",
      "debt.total.remainingDebt",
      "debt.total.cumulativeInterest",
      "debtBaseline.l_car.paid",
      "debtBaseline.l_car.endBalance",
      "debtBaseline.total.remainingDebt",
      "debtBaseline.total.cumulativeInterest",
    ];
    const zeroRow = row(
      "2048",
      "annual",
      Object.fromEntries(debtIds.map((id) => [id, 0])),
    );
    const view = viewWithRows({ annualRows: [zeroRow] });
    const drawdown = ids(view, "drawdown");

    for (const id of debtIds) {
      expect(drawdown).not.toContain(id);
    }
  });

  it("keeps only the debt columns with a nonzero value in a mixed section", () => {
    const view = viewWithRows({
      annualRows: [
        row("2048", "annual", {
          "debt.l_car.paid": 100,
          "debt.total.cumulativeInterest": 10,
        }),
        row("2049", "annual", {
          "debt.l_car.paid": 0,
          "debt.total.cumulativeInterest": 10,
        }),
      ],
    });
    const drawdown = ids(view, "drawdown");

    expect(drawdown).toContain("debt.l_car.paid");
    expect(drawdown).toContain("debt.total.cumulativeInterest");
    expect(drawdown).not.toContain("debt.l_car.principal");
    expect(drawdown).not.toContain("debt.l_car.interest");
    expect(drawdown).not.toContain("debt.l_car.endBalance");
    expect(drawdown).not.toContain("debt.total.remainingDebt");
  });

  it("keeps a minimums-only column when only the baseline has activity", () => {
    const view = viewWithRows({
      annualRows: [
        row("2048", "annual", {
          "debtBaseline.l_car.paid": 100,
          "debtBaseline.total.cumulativeInterest": 10,
        }),
      ],
    });
    const drawdown = ids(view, "drawdown");

    expect(drawdown).toContain("debtBaseline.l_car.paid");
    expect(drawdown).toContain("debtBaseline.total.cumulativeInterest");
    expect(drawdown).not.toContain("debt.l_car.paid");
  });

  it("uses monthly activity for accumulation even when the December rows are zero", () => {
    const zeroValues = {
      "debt.l_car.paid": 0,
      "debt.l_car.principal": 0,
      "debt.l_car.interest": 0,
      "debt.l_car.endBalance": 0,
      "debt.total.remainingDebt": 0,
      "debt.total.cumulativeInterest": 10,
    };
    const december = row("2026-12", "monthly", zeroValues);
    const view = viewWithRows({
      monthlyRows: [
        row("2026-02", "monthly", {
          "debt.l_car.paid": 100,
          "debt.l_car.principal": 90,
          "debt.l_car.interest": 10,
          "debt.l_car.endBalance": 900,
          "debt.total.remainingDebt": 900,
          "debt.total.cumulativeInterest": 10,
        }),
        december,
      ],
      accumulationYearRows: [december],
      annualRows: [row("2048", "annual", zeroValues)],
    });
    const accumulation = ids(view, "accumulation");
    const drawdown = ids(view, "drawdown");

    expect(accumulation).toContain("debt.l_car.paid");
    expect(accumulation).toContain("debt.total.remainingDebt");
    expect(drawdown).not.toContain("debt.l_car.paid");
    expect(drawdown).toContain("debt.total.cumulativeInterest");
  });
});
