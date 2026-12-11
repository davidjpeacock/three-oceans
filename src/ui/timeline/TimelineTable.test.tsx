import { within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SAMPLE_SCENARIO, SAMPLE_SCENARIOS } from "../../schema/samples";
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

  it("keeps the frozen period in its own group and starts the summary at age", () => {
    const view = buildScenarioView(SAMPLE_SCENARIO, TODAY);
    const columns = columnsForView(view, "drawdown", "desktop");
    const { container } = renderWithI18n(
      <TimelineTable
        rows={view.annualRows}
        columns={columns}
        caption="Drawdown"
        ariaLabel="Drawdown"
      />,
    );

    const groupCells = [
      ...container.querySelectorAll("thead tr:first-child th"),
    ];
    expect(groupCells[0]).toHaveAttribute("colspan", "1");
    expect(groupCells[0]).toHaveTextContent("Timeline");
    expect(groupCells[1]).toHaveTextContent("Summary");

    const summaryCount = columns.filter(
      (column) =>
        column.group.kind === "core" && column.group.key === "summary",
    ).length;
    expect(groupCells[1]).toHaveAttribute("colspan", String(summaryCount));
    expect(groupCells[1]).not.toHaveAttribute("data-group-start");
    expect(groupCells[2]).toHaveAttribute("data-group-start", "true");

    const ageHeader = container.querySelector(
      "thead tr:last-child th:nth-child(2)",
    );
    expect(ageHeader).toHaveAttribute("data-group-start", "true");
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

  it("filters zero-only debt columns and marks the payoff transition", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "renter-car-loan",
    );
    if (!sample) throw new Error("Missing renter-car-loan sample");
    const view = buildScenarioView(sample.scenario, TODAY);

    const accumulation = renderWithI18n(
      <TimelineTable
        rows={view.accumulationYearRows}
        columns={columnsForView(view, "accumulation", "desktop")}
        caption="Pre-retirement"
        ariaLabel="Pre-retirement"
      />,
    );
    expect(
      within(accumulation.container).getByRole("columnheader", {
        name: "Car loan paid",
      }),
    ).toBeInTheDocument();

    const accumulationRows = [
      ...accumulation.container.querySelectorAll("tbody tr"),
    ];
    const milestoneRow = accumulationRows.find((row) =>
      row.textContent?.includes("December 2029"),
    );
    if (!milestoneRow) throw new Error("Missing 2029 accumulation row");
    expect(milestoneRow.querySelectorAll('[data-zero="milestone"]')).toHaveLength(
      2,
    );
    expect(milestoneRow.querySelectorAll('[data-zero="dash"]')).toHaveLength(3);

    const quietRow = accumulationRows.find((row) =>
      row.textContent?.includes("December 2030"),
    );
    if (!quietRow) throw new Error("Missing 2030 accumulation row");
    expect(quietRow.querySelectorAll('[data-zero="dash"]')).toHaveLength(5);

    const drawdown = renderWithI18n(
      <TimelineTable
        rows={view.annualRows}
        columns={columnsForView(view, "drawdown", "desktop")}
        caption="Drawdown"
        ariaLabel="Drawdown"
      />,
    );
    expect(
      within(drawdown.container).queryByRole("columnheader", {
        name: "Car loan paid",
      }),
    ).not.toBeInTheDocument();
    expect(
      within(drawdown.container).getByRole("columnheader", {
        name: "Cumulative debt interest",
      }),
    ).toBeInTheDocument();
  });
});
