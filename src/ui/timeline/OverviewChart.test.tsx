import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SAMPLE_SCENARIO } from "../../schema/samples";
import { renderWithI18n } from "../i18n/test-support";
import { buildScenarioView } from "../results/buildView";
import { OverviewChart } from "./OverviewChart";

const TODAY = "2026-12-03";

function renderChart() {
  const view = buildScenarioView(SAMPLE_SCENARIO, TODAY);
  renderWithI18n(<OverviewChart view={view} />);

  const figure = screen.getByRole("figure", {
    name: "Portfolio balance over time",
  });
  fireEvent.click(within(figure).getByText("View data table"));

  return { view, figure };
}

describe("overview chart data table", () => {
  it("labels each row by period instead of repeating the year", () => {
    const { view, figure } = renderChart();
    const table = within(figure).getByRole("table", {
      name: /Portfolio balance by period/,
    });

    expect(
      within(table).getByRole("columnheader", { name: "Period" }),
    ).toBeInTheDocument();
    expect(
      within(table).queryByRole("columnheader", { name: "Year" }),
    ).not.toBeInTheDocument();
    expect(
      within(table).getByRole("columnheader", { name: "Age" }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("columnheader", { name: "Portfolio balance" }),
    ).toBeInTheDocument();

    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(view.timeline.rows.length);

    const periods = rows.map(
      (row) => row.querySelector("td")?.textContent?.trim() ?? "",
    );
    expect(periods[0]).toBe("Jan 2027");
    expect(periods.every(Boolean)).toBe(true);
    expect(new Set(periods).size).toBe(periods.length);
  });
});
