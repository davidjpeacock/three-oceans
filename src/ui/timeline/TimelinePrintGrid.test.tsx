import { describe, expect, it } from "vitest";

import { SAMPLE_SCENARIOS } from "../../schema/samples";
import { renderWithI18n } from "../i18n/test-support";
import { buildScenarioView } from "../results/buildView";
import { TimelinePrintGrid } from "./TimelinePrintGrid";

const TODAY = "2026-12-03";

describe("TimelinePrintGrid", () => {
  it("applies the debt filter and payoff milestone to the printed grids", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "renter-car-loan",
    );
    if (!sample) throw new Error("Missing renter-car-loan sample");
    const view = buildScenarioView(sample.scenario, TODAY);
    const { container } = renderWithI18n(<TimelinePrintGrid view={view} />);

    const [accumulation, drawdown] = [
      ...container.querySelectorAll("table"),
    ];
    if (!accumulation || !drawdown) {
      throw new Error("Missing printed timeline tables");
    }

    const accumulationHeaders = [
      ...accumulation.querySelectorAll("thead th"),
    ].map((header) => header.textContent?.trim());
    expect(accumulationHeaders).toContain("Debt remaining");
    expect(accumulationHeaders).toContain("Cumulative debt interest");

    const accumulationRows = [
      ...accumulation.querySelectorAll("tbody tr"),
    ];
    const milestoneRow = accumulationRows.find((row) =>
      row.textContent?.includes("December 2029"),
    );
    if (!milestoneRow) throw new Error("Missing 2029 printed row");
    expect(
      milestoneRow.querySelectorAll('[data-zero="milestone"]'),
    ).toHaveLength(1);

    const quietRow = accumulationRows.find((row) =>
      row.textContent?.includes("December 2030"),
    );
    if (!quietRow) throw new Error("Missing 2030 printed row");
    expect(quietRow.querySelectorAll('[data-zero="dash"]')).toHaveLength(1);

    const drawdownHeaders = [...drawdown.querySelectorAll("thead th")].map(
      (header) => header.textContent?.trim(),
    );
    expect(drawdownHeaders).not.toContain("Debt remaining");
    expect(drawdownHeaders).toContain("Cumulative debt interest");
  });
});
