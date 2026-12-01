import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { normalize } from "../harness/golden.js";
import { createRuntime } from "../harness/load-gas.js";
import { chartSummary, sheetGrid } from "../harness/scenario.js";

function tabNames(spreadsheet) {
  return spreadsheet.getSheets().map((sheet) => sheet.getName());
}

function snapshotWorkbook(spreadsheet) {
  return normalize({
    tabs: tabNames(spreadsheet),
    sheets: Object.fromEntries(
      tabNames(spreadsheet).map((name) => [name, sheetGrid(spreadsheet, name)])
    ),
    charts: chartSummary(spreadsheet)
  });
}

describe("workbook lifecycle contract", () => {
  it("orders active tabs, removes legacy chart tabs, and preserves the viewport", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    for (const name of [
      "Debt Charts",
      "Notes",
      "Setup",
      "Drawdown",
      "Projection Chart",
      "Projection",
      "Debt Chart",
      "Drawdown Chart",
      "Drawdown Charts",
      "Debt Payoff",
      "Projection Charts"
    ]) {
      spreadsheet.insertSheet(name);
    }

    const runtime = createRuntime({ spreadsheet });
    const setup = spreadsheet.getSheetByName("Setup");
    spreadsheet.setActiveSheet(setup);
    setup.setActiveRange(setup.getRange("C5"));

    runtime.to.enforceSheetOrder_(spreadsheet);

    const names = tabNames(spreadsheet);
    expect(names.slice(0, runtime.to.TAB_ORDER.length)).toEqual(runtime.to.TAB_ORDER);
    expect(names).toContain("Notes");
    for (const legacy of ["Projection Chart", "Drawdown Chart", "Debt Chart"]) {
      expect(names).not.toContain(legacy);
    }

    expect(spreadsheet.getActiveSheet().getName()).toBe("Setup");
    expect(spreadsheet.getActiveSheet().getActiveRange().getA1Notation()).toBe("C5");
  });

  it("formats Setup headers, frozen rows, spacer widths, and data validations", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const setup = runtime.to.ensureSetupSheet_(spreadsheet);
    const center = runtime.to.formatCenterSettingsAndLumps_(setup);
    const debt = runtime.to.formatDebtsSection_(setup);

    expect(setup.getRange("A1").getValue()).toBe("Account Name");
    expect(setup.getRange("G1").getValue()).toBe("Projection Settings");
    expect(setup.getRange("K1").getValue()).toBe("Debt Name");
    expect(setup.getRange("P1").getValue()).toBe("Pension Name");

    expect(setup.frozenRows).toBe(1);
    expect(setup.getColumnWidth(6)).toBe(28);
    expect(setup.getColumnWidth(10)).toBe(28);
    expect(setup.getColumnWidth(15)).toBe(28);
    expect(setup.getColumnWidth(1)).toBeGreaterThan(100);

    const unitValidation = setup.validations.find((entry) => entry.row === 3 && entry.col === 8);
    expect(unitValidation).toBeDefined();
    expect(unitValidation.validation.criteria.type).toBe("list");
    expect(unitValidation.validation.criteria.values).toContain("Years");
    expect(unitValidation.validation.criteria.values).toContain("Months");

    const provinceValidation = setup.validations.find(
      (entry) => entry.row === center.drawdownStartRow && entry.col === 8
    );
    expect(provinceValidation).toBeDefined();
    expect(provinceValidation.validation.criteria.values).toContain("ON");

    const strategyValidation = setup.validations.find(
      (entry) => entry.row === debt.settingsHeaderRow + 1 && entry.col === 12
    );
    expect(strategyValidation).toBeDefined();
    expect(strategyValidation.validation.criteria.values).toContain("Avalanche");
    expect(strategyValidation.validation.criteria.values).toContain("Snowball");
  });

  it("sets generated-sheet panes and chart counts", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    runtime.to.rebuildAllSheets();

    expect(tabNames(spreadsheet)).toEqual(runtime.to.TAB_ORDER);

    const projection = spreadsheet.getSheetByName("Projection");
    expect(projection.frozenRows).toBe(2);
    expect(projection.frozenColumns).toBe(1);
    expect(spreadsheet.getSheetByName("Projection Charts").getCharts()).toHaveLength(2);

    const drawdown = spreadsheet.getSheetByName("Drawdown");
    expect(drawdown.frozenRows).toBe(4);
    expect(drawdown.frozenColumns).toBe(2);
    expect(spreadsheet.getSheetByName("Drawdown Charts").getCharts()).toHaveLength(3);

    const debt = spreadsheet.getSheetByName("Debt Payoff");
    expect(debt.frozenRows).toBe(4);
    expect(debt.frozenColumns).toBe(1);
    expect(spreadsheet.getSheetByName("Debt Charts").getCharts()).toHaveLength(2);
  });

  it("produces identical output on a second full rebuild", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });

    runtime.to.rebuildAllSheets();
    const first = snapshotWorkbook(spreadsheet);

    runtime.to.rebuildAllSheets();
    const second = snapshotWorkbook(spreadsheet);

    expect(second).toEqual(first);
  });

  it("preserves the active sheet and cell across a rebuild", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const setup = runtime.to.ensureSetupSheet_(spreadsheet);
    const snapshot = runtime.to.readSetupSnapshot_(setup);

    spreadsheet.setActiveSheet(setup);
    setup.setActiveRange(setup.getRange("C5"));

    runtime.to.rebuildOrchestrated_(spreadsheet, snapshot, {});

    expect(spreadsheet.getActiveSheet().getName()).toBe("Setup");
    expect(spreadsheet.getActiveSheet().getActiveRange().getA1Notation()).toBe("C5");
  });
});
