import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";

describe("center settings layout", () => {
  it("reads existing center state without mutating Setup", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const setup = runtime.to.ensureSetupSheet_(spreadsheet);
    const before = setup.getRange(1, 7, 20, 3).getValues();

    const state = runtime.to.readCenterSettingsAndLumps_(setup);

    expect(setup.getRange(1, 7, 20, 3).getValues()).toEqual(before);
    expect(state.activeAccountNames).toEqual([
      "Personal RRSP",
      "Locked-In LIRA",
      "Personal TFSA"
    ]);
    expect(state.savedByLabel["projection length:"]).toBe(25);
    expect(state.savedLumpEntries).toEqual([]);
  });
});
