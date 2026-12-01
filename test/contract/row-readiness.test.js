import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";

function makeSetup() {
  const spreadsheet = new FakeSpreadsheet("America/Toronto");
  const runtime = createRuntime({ spreadsheet });
  const { to } = runtime;
  const setup = to.ensureSetupSheet_(spreadsheet);
  const center = to.formatCenterSettingsAndLumps_(setup);
  const debt = to.formatDebtsSection_(setup);
  return { spreadsheet, runtime, to, setup, center, debt };
}

describe("Setup row-readiness guards", () => {
  it("accepts empty account rows and rejects partial account rows", () => {
    const { to, setup } = makeSetup();

    expect(to.isAccountRowReady_(setup, 50)).toBe(true);
    expect(to.isAccountRowReady_(setup, 2)).toBe(true);

    setup.getRange(2, 1, 1, 5).setValues([["Personal RRSP", "", "", "", ""]]);
    expect(to.isAccountRowReady_(setup, 2)).toBe(false);

    setup.getRange(2, 1, 1, 5).setValues([["Personal RRSP", "VEQT", 100000, 500, ""]]);
    expect(to.isAccountRowReady_(setup, 2)).toBe(false);
  });

  it("accepts empty account lump rows and requires a valid date, amount, and account", () => {
    const { to, setup, center } = makeSetup();

    expect(to.isAccountLumpRowReady_(setup, center.lumpStartRow)).toBe(true);

    setup
      .getRange(center.lumpStartRow, 7, 1, 3)
      .setValues([["2028-06", 1000, "Personal RRSP"]]);
    expect(to.isAccountLumpRowReady_(setup, center.lumpStartRow)).toBe(true);

    setup.getRange(center.lumpStartRow, 7, 1, 3).setValues([["bad-date", 1000, "Personal RRSP"]]);
    expect(to.isAccountLumpRowReady_(setup, center.lumpStartRow)).toBe(false);

    setup.getRange(center.lumpStartRow, 7, 1, 3).setValues([["2028-06", 1000, ""]]);
    expect(to.isAccountLumpRowReady_(setup, center.lumpStartRow)).toBe(false);
  });

  it("accepts empty debt rows and rejects partial debt rows", () => {
    const { to, setup } = makeSetup();

    expect(to.isDebtRowReady_(setup, 50)).toBe(true);
    expect(to.isDebtRowReady_(setup, 2)).toBe(true);

    setup.getRange(2, 11, 1, 4).setValues([["Card", 1000, 100, ""]]);
    expect(to.isDebtRowReady_(setup, 2)).toBe(false);
  });

  it("accepts empty debt lump rows and requires a valid date and amount", () => {
    const { to, setup, debt } = makeSetup();

    expect(to.isLumpSumRowReady_(setup, debt.lumpStartRow)).toBe(true);

    setup.getRange(debt.lumpStartRow, 11, 1, 3).setValues([["2028-06", 1000, ""]]);
    expect(to.isLumpSumRowReady_(setup, debt.lumpStartRow)).toBe(true);

    setup.getRange(debt.lumpStartRow, 11, 1, 3).setValues([["bad-date", 1000, ""]]);
    expect(to.isLumpSumRowReady_(setup, debt.lumpStartRow)).toBe(false);

    setup.getRange(debt.lumpStartRow, 11, 1, 3).setValues([["2028-06", "", ""]]);
    expect(to.isLumpSumRowReady_(setup, debt.lumpStartRow)).toBe(false);
  });

  it("accepts empty pension rows and rejects partial pension rows", () => {
    const { to, setup } = makeSetup();

    expect(to.isPensionRowReady_(setup, 50)).toBe(true);

    setup.getRange(2, 16, 1, 5).setValues([["DB Pension", 65, 30000, 0, 1]]);
    expect(to.isPensionRowReady_(setup, 2)).toBe(true);

    setup.getRange(2, 16, 1, 5).setValues([["DB Pension", 65, "", 0, 1]]);
    expect(to.isPensionRowReady_(setup, 2)).toBe(false);
  });
});
