import { describe, expect, it } from "vitest";

import { SAMPLE_SCENARIO } from "../../schema/samples";
import { renderWithI18n } from "../i18n/test-support";
import { buildScenarioView, columnsForView } from "../results/buildView";
import { TimelineTable } from "./TimelineTable";

const TODAY = "2026-12-03";

describe("TimelineTable", () => {
  it("names an account once in the group row and only the field in its columns", () => {
    const view = buildScenarioView(SAMPLE_SCENARIO, TODAY);
    const { container } = renderWithI18n(
      <TimelineTable
        rows={view.annualRows}
        columns={columnsForView(view, "drawdown", "desktop")}
        caption="Drawdown"
        ariaLabel="Drawdown"
      />,
    );

    const groups = [...container.querySelectorAll("th[scope='colgroup']")].map(
      (cell) => cell.textContent,
    );
    expect(groups).toContain("Personal RRSP");

    const header = container.querySelector(
      "th[aria-label='Personal RRSP Starting balance']",
    );
    expect(header).not.toBeNull();
    expect(header?.textContent).toBe("Starting balance");
    expect(header?.getAttribute("data-group-start")).toBe("true");
    expect(
      container.querySelectorAll("td[data-group-start='true']").length,
    ).toBeGreaterThan(0);
  });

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
        oneOffExpenseYears={new Set([2050])}
      />,
    );

    const row = container.querySelector("tr[data-one-off-expense]");
    expect(row).not.toBeNull();
  });
});
