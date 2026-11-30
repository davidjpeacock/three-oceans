import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { normalize, readGolden, shouldUpdateGoldens, writeGolden } from "../harness/golden.js";
import { createRuntime } from "../harness/load-gas.js";
import {
  assertNoNonFinite,
  captureScenario,
  hydrateSnapshot,
  loadScenarioFixtures,
  runScenario
} from "../harness/scenario.js";

const fixtures = loadScenarioFixtures();

describe.each(fixtures)("scenario: $name", (fixture) => {
  it("produces stable debt, projection, and drawdown outputs", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({
      spreadsheet,
      nowMs: Date.parse(fixture.now)
    });

    const snapshot = hydrateSnapshot(fixture, runtime.to, spreadsheet);
    const result = runScenario(runtime, snapshot);
    const capture = captureScenario(runtime, snapshot, result);

    assertNoNonFinite(capture);

    expect(result.debtModel.sim.rows.every((row) => row.remainingDebt >= -0.005)).toBe(true);
    expect(result.debtModel.sim.monthsToPayoff).toBeLessThanOrEqual(360);
    expect(result.debtModel.sim.rows).toHaveLength(result.debtModel.sim.monthsToPayoff);

    const summedInterest = result.debtModel.sim.rows.reduce(
      (sum, row) => sum + row.totalInterest,
      0
    );
    expect(summedInterest).toBeCloseTo(result.debtModel.sim.totalInterestPaid, 6);

    expect(result.projection.months).toHaveLength(result.projection.totalMonths);
    expect(result.projection.months.every((month) => month.combinedEndBal >= 0)).toBe(true);

    for (const month of result.projection.months) {
      const accountTotal = result.projection.accounts.reduce(
        (sum, account) => sum + Number(month.row[account.balCol - 1] || 0),
        0
      );
      expect(accountTotal).toBeCloseTo(month.combinedEndBal, 6);
    }

    expect(result.debtModel.sim.totalInterestPaid).toBeGreaterThanOrEqual(0);
    expect(result.debtModel.baselineSim.totalInterestPaid).toBeGreaterThanOrEqual(0);

    const goldenName = `scenarios/${fixture.name}`;
    if (shouldUpdateGoldens()) writeGolden(goldenName, capture);
    expect(normalize(capture)).toEqual(readGolden(goldenName));
  });
});
