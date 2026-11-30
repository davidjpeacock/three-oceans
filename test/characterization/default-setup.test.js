import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { normalize, readGolden, shouldUpdateGoldens, writeGolden } from "../harness/golden.js";
import { createRuntime } from "../harness/load-gas.js";
import { assertNoNonFinite, chartSummary } from "../harness/scenario.js";

describe("default Setup characterization", () => {
  it("creates and reads the starter workbook deterministically", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });

    const setup = runtime.to.ensureSetupSheet_(spreadsheet);
    const snapshot = runtime.to.readSetupSnapshot_(setup);

    const setupGrid = setup.getRange(1, 1, Math.max(1, setup.getLastRow()), 20).getValues();
    const capture = {
      setupGrid,
      snapshot,
      charts: chartSummary(spreadsheet)
    };

    assertNoNonFinite(capture);

    if (shouldUpdateGoldens()) writeGolden("default-setup", capture);
    expect(normalize(capture)).toEqual(readGolden("default-setup"));
  });
});
