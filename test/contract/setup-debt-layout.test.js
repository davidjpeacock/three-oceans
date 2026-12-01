import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";

describe("debt settings layout", () => {
  it("reads existing debt state without mutating Setup", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const setup = runtime.to.ensureSetupSheet_(spreadsheet);
    const rowCount = Math.max(20, setup.getMaxRows());
    const before = setup.getRange(1, 11, rowCount, 4).getValues();

    const state = runtime.to.readDebtsSection_(setup, null);

    expect(setup.getRange(1, 11, rowCount, 4).getValues()).toEqual(before);
    expect(state.savedStrategy).toBe("Avalanche");
    expect(state.activeLoanNames).toEqual([
      "Credit Card",
      "Line of Credit",
      "Auto Loan"
    ]);
    expect(state.savedLumpEntries).toEqual([]);
  });
});
