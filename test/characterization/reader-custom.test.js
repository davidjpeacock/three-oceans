import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { normalize, readGolden, shouldUpdateGoldens, writeGolden } from "../harness/golden.js";
import { createRuntime } from "../harness/load-gas.js";
import { assertNoNonFinite, loadScenarioFixtures } from "../harness/scenario.js";

function writeAccounts(setup, accounts) {
  setup.getRange(2, 1, 50, 5).clearContent();
  if (accounts.length === 0) return;
  setup
    .getRange(2, 1, accounts.length, 5)
    .setValues(
      accounts.map((account) => [
        account.name,
        account.vehicle,
        account.startBal,
        account.monthlyContrib,
        account.annualReturn
      ])
    );
}

function writePensions(setup, pensions) {
  setup.getRange(2, 16, 50, 5).clearContent();
  pensions.forEach((pension, index) => {
    setup
      .getRange(2 + index, 16, 1, 5)
      .setValues([
        [
          pension.name,
          pension.startAge,
          pension.annualBenefit,
          pension.bridgeTo65,
          pension.indexingShare
        ]
      ]);
  });
}

function writeCenterSettings(setup, to, snapshot, center) {
  setup.getRange("H2").setValue(snapshot.cfg.projLength);
  setup.getRange("H3").setValue(snapshot.cfg.projUnit);

  const lumpRowCount = Math.max(1, center.lumpEndRow - center.lumpStartRow + 1);
  setup.getRange(center.lumpStartRow, 7, lumpRowCount, 3).clearContent();
  snapshot.lumpEvents.forEach((event, index) => {
    setup
      .getRange(center.lumpStartRow + index, 7, 1, 3)
      .setValues([[event.ymStr, event.amount, event.accountName]]);
  });

  const drawdownValues = [
    snapshot.cfg.provinceCode,
    snapshot.cfg.lifJurisdiction,
    snapshot.cfg.birthDate,
    snapshot.cfg.startAge,
    snapshot.cfg.endAge,
    snapshot.cfg.rrspConversionAge,
    snapshot.cfg.liraConversionAge,
    snapshot.cfg.liraUnlockPercent,
    snapshot.cfg.desiredAfterTaxIncome,
    snapshot.cfg.cppBase65,
    snapshot.cfg.cppStartAge,
    snapshot.cfg.oasBase65,
    snapshot.cfg.oasStartAge,
    snapshot.cfg.inflationRate
  ];
  setup
    .getRange(center.drawdownStartRow, 8, drawdownValues.length, 1)
    .setValues(drawdownValues.map((value) => [value]));
}

function writeDebts(setup, snapshot, debt) {
  setup.getRange(2, 11, Math.max(1, debt.settingsHeaderRow - 2), 4).clearContent();
  snapshot.rawLoans.forEach((loan, index) => {
    setup
      .getRange(2 + index, 11, 1, 4)
      .setValues([[loan.name, loan.balance, loan.minPayment, loan.rate]]);
  });

  const settings = [
    snapshot.strategy,
    snapshot.monthlyTopUp,
    snapshot.rolloverEnabled ? "On" : "Off",
    snapshot.rolloverAccount,
    snapshot.rolloverVehicle
  ];
  setup
    .getRange(debt.settingsHeaderRow + 1, 12, settings.length, 1)
    .setValues(settings.map((value) => [value]));

  const lumpRowCount = Math.max(1, debt.lumpEndRow - debt.lumpStartRow + 1);
  setup.getRange(debt.lumpStartRow, 11, lumpRowCount, 3).clearContent();
  snapshot.lumpSumSchedule.forEach((lump, index) => {
    setup
      .getRange(debt.lumpStartRow + index, 11, 1, 3)
      .setValues([[lump.dateVal, lump.amountVal, lump.targetVal]]);
  });
}

describe("custom Setup reader characterization", () => {
  it("reads a fully populated Setup grid back into the same snapshot shape", () => {
    const fixture = loadScenarioFixtures().find((entry) => entry.name === "snowball-rollover");
    if (!fixture) throw new Error("Missing snowball-rollover fixture");

    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({
      spreadsheet,
      nowMs: Date.parse(fixture.now)
    });

    const setup = runtime.to.ensureSetupSheet_(spreadsheet);
    const center = runtime.to.formatCenterSettingsAndLumps_(setup);
    const debt = runtime.to.formatDebtsSection_(setup);

    writeAccounts(setup, fixture.snapshot.accounts);
    writeCenterSettings(setup, runtime.to, fixture.snapshot, center);
    writeDebts(setup, fixture.snapshot, debt);
    writePensions(setup, fixture.snapshot.dbPensions);

    const snapshot = runtime.to.readSetupSnapshot_(setup);
    const capture = {
      snapshot,
      layouts: { center, debt }
    };

    assertNoNonFinite(capture);

    expect(snapshot.cfg.provinceCode).toBe("BC");
    expect(snapshot.cfg.provinceName).toBe("British Columbia");
    expect(snapshot.cfg.startAge).toBe(62);
    expect(snapshot.accounts).toHaveLength(2);
    expect(snapshot.rawLoans).toHaveLength(3);
    expect(snapshot.strategy).toBe("Snowball");
    expect(snapshot.monthlyTopUp).toBe(500);
    expect(snapshot.rolloverEnabled).toBe(true);
    expect(snapshot.rolloverAccount).toBe("TFSA Main");
    expect(snapshot.rolloverVehicle).toBe("XEQT");
    expect(snapshot.lumpSumSchedule.length).toBeGreaterThanOrEqual(1);

    if (shouldUpdateGoldens()) writeGolden("reader-custom", capture);
    expect(normalize(capture)).toEqual(readGolden("reader-custom"));
  });
});
