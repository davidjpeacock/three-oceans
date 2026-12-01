import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";

function makeSpySetup() {
  const spreadsheet = new FakeSpreadsheet("America/Toronto");
  const runtime = createRuntime({ spreadsheet });
  const { to } = runtime;
  const setup = to.ensureSetupSheet_(spreadsheet);
  const calls = [];

  runtime.context.rebuildOrchestrated_ = (ss, snapshot, options) => {
    calls.push({ ss, snapshot, options });
  };

  return { spreadsheet, runtime, to, setup, calls };
}

function editCell(to, setup, a1) {
  to.onEdit({ range: setup.getRange(a1) });
}

describe("onEdit rebuild scoping", () => {
  it("rebuilds every module for an account edit", () => {
    const { to, setup, calls } = makeSpySetup();

    setup.getRange("C2").setValue(200000);
    editCell(to, setup, "C2");

    expect(calls).toHaveLength(1);
    expect(calls[0].options).toBeUndefined();
  });

  it("rebuilds projection and drawdown for a projection-setting edit", () => {
    const { to, setup, calls } = makeSpySetup();

    setup.getRange("H2").setValue(30);
    editCell(to, setup, "H2");

    expect(calls).toHaveLength(1);
    expect(calls[0].options).toEqual({ debt: false, projection: true, drawdown: true });
  });

  it("rebuilds projection and drawdown for an account lump-sum edit", () => {
    const { to, setup, calls } = makeSpySetup();
    const center = to.formatCenterSettingsAndLumps_(setup);

    setup
      .getRange(center.lumpStartRow, 7, 1, 3)
      .setValues([["2028-06", 1000, "Personal RRSP"]]);
    to.onEdit({ range: setup.getRange(center.lumpStartRow, 7) });

    expect(calls).toHaveLength(1);
    expect(calls[0].options).toEqual({ debt: false, projection: true, drawdown: true });
  });

  it("rebuilds drawdown only for a drawdown-setting edit", () => {
    const { to, setup, calls } = makeSpySetup();
    const center = to.formatCenterSettingsAndLumps_(setup);

    setup.getRange(center.drawdownStartRow + 3, 8).setValue(66);
    to.onEdit({ range: setup.getRange(center.drawdownStartRow + 3, 8) });

    expect(calls).toHaveLength(1);
    expect(calls[0].options).toEqual({ debt: false, projection: false, drawdown: true });
  });

  it("rebuilds every module for a debt edit", () => {
    const { to, setup, calls } = makeSpySetup();

    setup.getRange("L2").setValue(7000);
    editCell(to, setup, "L2");

    expect(calls).toHaveLength(1);
    expect(calls[0].options).toBeUndefined();
  });

  it("rebuilds drawdown only for a pension edit", () => {
    const { to, setup, calls } = makeSpySetup();

    setup.getRange(2, 16, 1, 5).setValues([["DB Pension", 65, 30000, 0, 1]]);
    to.onEdit({ range: setup.getRange(2, 17) });

    expect(calls).toHaveLength(1);
    expect(calls[0].options).toEqual({ debt: false, projection: false, drawdown: true });
  });

  it("does not rebuild on a partial account row", () => {
    const { to, setup, calls } = makeSpySetup();

    setup.getRange(2, 1, 1, 5).setValues([["Personal RRSP", "", "", "", ""]]);
    to.onEdit({ range: setup.getRange(2, 1) });

    expect(calls).toHaveLength(0);
  });

  it("does not rebuild on a partial debt row", () => {
    const { to, setup, calls } = makeSpySetup();

    setup.getRange(2, 11, 1, 4).setValues([["Card", "", "", ""]]);
    to.onEdit({ range: setup.getRange(2, 11) });

    expect(calls).toHaveLength(0);
  });

  it("does not rebuild on a partial pension row", () => {
    const { to, setup, calls } = makeSpySetup();

    setup.getRange(2, 16, 1, 5).setValues([["DB Pension", 65, "", 0, 1]]);
    to.onEdit({ range: setup.getRange(2, 16) });

    expect(calls).toHaveLength(0);
  });

  it("does not rebuild for edits outside tracked Setup columns or outside Setup", () => {
    const { to, setup, calls, spreadsheet } = makeSpySetup();

    setup.getRange("J2").setValue("note");
    editCell(to, setup, "J2");

    const notes = spreadsheet.insertSheet("Notes");
    notes.getRange("A1").setValue("note");
    to.onEdit({ range: notes.getRange("A1") });

    expect(calls).toHaveLength(0);
  });
});
