import { describe, expect, it } from "vitest";

import { SAMPLE_SCENARIO } from "../../schema/samples";
import { renderWithI18n } from "../i18n/test-support";
import { buildScenarioView, columnsForView } from "../results/buildView";
import { TimelineTable } from "./TimelineTable";

const TODAY = "2026-12-03";

describe("TimelineTable", () => {
  it("marks a one-off expense year for the highlight", () => {
    const view = buildScenarioView(
      {
        ...SAMPLE_SCENARIO,
        oneOffExpenses: [
          { id: "x_1", date: "2050-06-15", amount: 12_000, label: "Roof" },
        ],
      },
      TODAY,
    );
    const { container } = renderWithI18n(
      <TimelineTable
        rows={view.annualRows}
        columns={columnsForView(view, "drawdown", "desktop")}
        caption="Drawdown"
        ariaLabel="Drawdown"
        notes={new Map([[2050, "One-off expense: Roof"]])}
      />,
    );

    const row = container.querySelector("tr[data-one-off-expense]");
    expect(row).not.toBeNull();
  });
});
