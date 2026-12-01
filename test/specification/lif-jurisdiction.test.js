import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";
import { sheetGrid } from "../harness/scenario.js";

const INNER = { skipEnsure: true, skipViewport: true, skipOrdering: true, skipFlush: true };

function seedLifSetup(runtime, { province, lifJurisdiction }) {
  const { to, spreadsheet } = runtime;
  const setup = to.ensureSetupSheet_(spreadsheet);
  const center = to.formatCenterSettingsAndLumps_(setup);
  const debt = to.formatDebtsSection_(setup);

  setup.getRange(2, 1, 50, 5).clearContent();
  setup.getRange(2, 1, 1, 5).setValues([["LIF Account", "XBAL", 500000, 0, 0]]);
  setup.getRange("H2").setValue(25);
  setup.getRange("H3").setValue("Years");

  const lumpRows = Math.max(1, center.lumpEndRow - center.lumpStartRow + 1);
  setup.getRange(center.lumpStartRow, 7, lumpRows, 3).clearContent();

  const drawdownValues = [
    province,
    lifJurisdiction,
    "1970-06-15",
    65,
    70,
    "No",
    0,
    0,
    65,
    0,
    65,
    0
  ];
  setup
    .getRange(center.drawdownStartRow, 8, drawdownValues.length, 1)
    .setValues(drawdownValues.map((value) => [value]));

  setup.getRange(2, 11, Math.max(1, debt.settingsHeaderRow - 2), 4).clearContent();
  const debtSettings = ["Avalanche", 0, "Off", "Proportional", "Any"];
  setup
    .getRange(debt.settingsHeaderRow + 1, 12, debtSettings.length, 1)
    .setValues(debtSettings.map((value) => [value]));

  const debtLumpRows = Math.max(1, debt.lumpEndRow - debt.lumpStartRow + 1);
  setup.getRange(debt.lumpStartRow, 11, debtLumpRows, 3).clearContent();

  return setup;
}

function readDrawdown(runtime, snapshot) {
  const { to, spreadsheet } = runtime;
  const debtModel = to.computeDebtModel(snapshot, spreadsheet, runtime.now);
  const projection = to.buildProjectionData(snapshot, debtModel, debtModel.now);
  to.buildDrawdownSheet(snapshot, INNER, debtModel, projection);

  const grid = sheetGrid(spreadsheet, "Drawdown");
  return {
    header: grid[2],
    rows: grid.slice(4).filter((row) => Number.isFinite(row[0]) && Number.isFinite(row[1]))
  };
}

function lifMaxRateAtAge(header, rows, age) {
  const column = header.findIndex((value) => String(value).endsWith("Max %"));
  expect(column).toBeGreaterThan(-1);
  const row = rows.find((candidate) => candidate[1] === age);
  expect(row).toBeDefined();
  return Number(row[column]);
}

describe("LIF jurisdiction specification", () => {
  it("resolves Same as Residence to the province code before drawdown", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const setup = seedLifSetup(runtime, { province: "MB", lifJurisdiction: "Same as Residence" });

    const snapshot = runtime.to.readSetupSnapshot_(setup);
    expect(snapshot.cfg.lifJurisdiction).toBe("MB");

    const { header, rows } = readDrawdown(runtime, snapshot);
    expect(lifMaxRateAtAge(header, rows, 65)).toBe(0.072);
  });

  it("returns the same config from the snapshot and standalone readers", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const setup = seedLifSetup(runtime, { province: "BC", lifJurisdiction: "Same as Residence" });

    const snapshot = runtime.to.readSetupSnapshot_(setup);
    const config = runtime.to.readSetupConfig_(setup);

    expect(config).toEqual(snapshot.cfg);
  });

  it("treats an empty LIF jurisdiction as Same as Residence", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const setup = seedLifSetup(runtime, { province: "BC", lifJurisdiction: "" });

    const snapshot = runtime.to.readSetupSnapshot_(setup);
    expect(snapshot.cfg.lifJurisdiction).toBe("BC");
  });

  it("retains an unknown LIF code and uses the standard fallback table", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const setup = seedLifSetup(runtime, { province: "ON", lifJurisdiction: "XX" });

    const snapshot = runtime.to.readSetupSnapshot_(setup);
    expect(snapshot.cfg.lifJurisdiction).toBe("XX");
    expect(runtime.to.getLifMaxRateByJurisdiction_(65, "XX")).toBe(0.0738);

    const { header, rows } = readDrawdown(runtime, snapshot);
    expect(lifMaxRateAtAge(header, rows, 65)).toBe(0.0738);
  });
});
