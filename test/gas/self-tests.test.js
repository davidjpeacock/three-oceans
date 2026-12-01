import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));

describe("in-Spreadsheet smoke harness dry run", () => {
  it("passes every scenario against the fake Sheets runtime", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const source = fs.readFileSync(path.join(HERE, "SelfTests.gs"), "utf8");

    vm.runInContext(source, runtime.context, { filename: "test/gas/SelfTests.gs" });
    const result = vm.runInContext("runSelfTests()", runtime.context);
    const summary = JSON.parse(result);

    expect(summary.ok).toBe(true);
    expect(summary.failed).toBe(0);
    expect(summary.passed).toBeGreaterThanOrEqual(6);
    expect(spreadsheet.getSheetByName("Test Results")).not.toBeNull();
  });
});
