import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";

const ALL_GENERATED_TABS = [
  "Projection",
  "Projection Charts",
  "Drawdown",
  "Drawdown Charts",
  "Debt Payoff",
  "Debt Charts"
];

const INNER = { skipEnsure: true, skipViewport: true, skipOrdering: true, skipFlush: true };

function baseSnapshot(overrides = {}) {
  return {
    cfg: {
      projLength: 25,
      projUnit: "Years",
      projMonths: 300,
      provinceCode: "ON",
      provinceName: "Ontario",
      lifJurisdiction: "ON",
      birthDate: new Date("1970-06-15T16:00:00.000Z"),
      birthYear: 1970,
      birthMonth: 6,
      birthDay: 15,
      startAge: 65,
      endAge: 95,
      rrspConversionAge: 71,
      liraConversionAge: 71,
      liraUnlockPercent: 0,
      desiredAfterTaxIncome: 0,
      cppBase65: 0,
      cppStartAge: 65,
      oasBase65: 0,
      oasStartAge: 65,
      inflationRate: 0
    },
    accounts: [],
    lumpEvents: [],
    centerLayout: {},
    dbPensions: [],
    rawLoans: [],
    strategy: "Avalanche",
    monthlyTopUp: 0,
    rolloverEnabled: false,
    rolloverAccount: "Proportional",
    rolloverVehicle: "Any",
    lumpSumSchedule: [],
    ...overrides
  };
}

function makeSpreadsheetWithGeneratedTabs(extraSheets = []) {
  const spreadsheet = new FakeSpreadsheet("America/Toronto");
  spreadsheet.insertSheet("Setup");
  for (const name of [...ALL_GENERATED_TABS, ...extraSheets]) {
    spreadsheet.insertSheet(name);
  }
  return spreadsheet;
}

function tabNames(spreadsheet) {
  return spreadsheet.getSheets().map((sheet) => sheet.getName());
}

describe("account tax category specification", () => {
  const { to } = createRuntime();

  it("classifies retirement account types by name or vehicle", () => {
    expect(to.accountTaxCategory_({ name: "Personal RRSP", vehicle: "VEQT" })).toBe("RRSP");
    expect(to.accountTaxCategory_({ name: "Spousal RRIF", vehicle: "XBAL" })).toBe("RRIF");
    expect(to.accountTaxCategory_({ name: "Locked-In LIRA", vehicle: "VEQT" })).toBe("LIRA");
    expect(to.accountTaxCategory_({ name: "LIF Account", vehicle: "XBAL" })).toBe("LIF");
    expect(to.accountTaxCategory_({ name: "Personal TFSA", vehicle: "VEQT" })).toBe("TFSA");
    expect(to.accountTaxCategory_({ name: "tfsa savings", vehicle: "" })).toBe("TFSA");
    expect(to.accountTaxCategory_({ name: "Brokerage", vehicle: "RRSP" })).toBe("RRSP");
    expect(to.accountTaxCategory_({ name: "Non-Registered", vehicle: "VEQT" })).toBeNull();
    expect(to.accountTaxCategory_({ name: "", vehicle: "" })).toBeNull();
    expect(to.accountTaxCategory_(null)).toBeNull();
  });
});

describe("active module specification", () => {
  const { to } = createRuntime();

  const debt = { name: "Card", balance: 1000, minPayment: 100, rate: 0.12 };
  const rrsp = { name: "Personal RRSP", vehicle: "VEQT", startBal: 1000, monthlyContrib: 0, annualReturn: 0 };
  const brokerage = { name: "Brokerage", vehicle: "VEQT", startBal: 1000, monthlyContrib: 0, annualReturn: 0 };
  const dbPension = { name: "DB", startAge: 65, annualBenefit: 30000, bridgeTo65: 0, indexingShare: 1 };

  it("activates only modules that have relevant data", () => {
    expect(to.activeModulesForSnapshot_(baseSnapshot())).toEqual({
      debt: false,
      projection: false,
      drawdown: false
    });

    expect(to.activeModulesForSnapshot_(baseSnapshot({ rawLoans: [debt] }))).toEqual({
      debt: true,
      projection: false,
      drawdown: false
    });

    expect(to.activeModulesForSnapshot_(baseSnapshot({ accounts: [rrsp] }))).toEqual({
      debt: false,
      projection: true,
      drawdown: true
    });

    expect(to.activeModulesForSnapshot_(baseSnapshot({ accounts: [brokerage] }))).toEqual({
      debt: false,
      projection: true,
      drawdown: false
    });

    expect(to.activeModulesForSnapshot_(baseSnapshot({ dbPensions: [dbPension] }))).toEqual({
      debt: false,
      projection: false,
      drawdown: true
    });

    expect(
      to.activeModulesForSnapshot_(
        baseSnapshot({ accounts: [rrsp], dbPensions: [dbPension], rawLoans: [debt] })
      )
    ).toEqual({ debt: true, projection: true, drawdown: true });
  });

  it("returns null for a missing snapshot", () => {
    expect(to.activeModulesForSnapshot_(null)).toBeNull();
  });
});

describe("generated tab lifecycle specification", () => {
  const { to } = createRuntime();

  const cases = [
    {
      name: "debt only",
      modules: { debt: true, projection: false, drawdown: false },
      expected: ["Setup", "Debt Payoff", "Debt Charts"]
    },
    {
      name: "retirement only",
      modules: { debt: false, projection: true, drawdown: true },
      expected: ["Setup", "Projection", "Projection Charts", "Drawdown", "Drawdown Charts"]
    },
    {
      name: "DB pension only",
      modules: { debt: false, projection: false, drawdown: true },
      expected: ["Setup", "Drawdown", "Drawdown Charts"]
    },
    {
      name: "non-registered only",
      modules: { debt: false, projection: true, drawdown: false },
      expected: ["Setup", "Projection", "Projection Charts"]
    },
    {
      name: "empty plan",
      modules: { debt: false, projection: false, drawdown: false },
      expected: ["Setup"]
    },
    {
      name: "full plan",
      modules: { debt: true, projection: true, drawdown: true },
      expected: ["Setup", ...ALL_GENERATED_TABS]
    }
  ];

  for (const testCase of cases) {
    it(`keeps only tabs for ${testCase.name}`, () => {
      const spreadsheet = makeSpreadsheetWithGeneratedTabs();
      to.syncGeneratedTabs_(spreadsheet, testCase.modules);
      expect(tabNames(spreadsheet)).toEqual(testCase.expected);
    });
  }

  it("does nothing when modules are not supplied", () => {
    const spreadsheet = makeSpreadsheetWithGeneratedTabs();
    to.syncGeneratedTabs_(spreadsheet, null);
    expect(tabNames(spreadsheet)).toEqual(["Setup", ...ALL_GENERATED_TABS]);
  });

  it("never deletes non-generated sheets", () => {
    const spreadsheet = makeSpreadsheetWithGeneratedTabs(["Notes"]);
    to.syncGeneratedTabs_(spreadsheet, { debt: true, projection: false, drawdown: false });
    expect(tabNames(spreadsheet)).toEqual(["Setup", "Debt Payoff", "Debt Charts", "Notes"]);
  });

  it("falls back to Setup when the active generated tab is removed", () => {
    const spreadsheet = makeSpreadsheetWithGeneratedTabs();
    const runtime = createRuntime({ spreadsheet });
    const projection = spreadsheet.getSheetByName("Projection");
    spreadsheet.setActiveSheet(projection);
    projection.setActiveRange(projection.getRange("A1"));

    const viewport = runtime.to.captureViewport_(spreadsheet);
    expect(viewport).toEqual({ sheetName: "Projection", rangeA1: "A1" });

    runtime.to.syncGeneratedTabs_(spreadsheet, { debt: true, projection: false, drawdown: false });
    runtime.to.restoreViewport_(spreadsheet, viewport);

    expect(spreadsheet.getActiveSheet().getName()).toBe("Setup");
  });
});

describe("debt-only orchestration specification", () => {
  it("rebuilds only the debt tabs and removes stale projection/drawdown tabs", () => {
    const spreadsheet = makeSpreadsheetWithGeneratedTabs();
    const runtime = createRuntime({ spreadsheet });
    const snapshot = baseSnapshot({
      rawLoans: [{ name: "Card", balance: 1000, minPayment: 100, rate: 0.12 }]
    });

    runtime.to.rebuildOrchestrated_(spreadsheet, snapshot, {});

    expect(tabNames(spreadsheet)).toEqual(["Setup", "Debt Payoff", "Debt Charts"]);
  });

  it("does not create a Debt Payoff tab when there are no debts", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    spreadsheet.insertSheet("Setup");
    const runtime = createRuntime({ spreadsheet });

    runtime.to.buildDebtPayoffSheet(baseSnapshot(), INNER, null);

    expect(spreadsheet.getSheetByName("Debt Payoff")).toBeNull();
    expect(spreadsheet.getSheetByName("Debt Charts")).toBeNull();
  });

  it("removes retirement tabs when the last account rows are cleared through onEdit", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    runtime.to.rebuildAllSheets();

    const setup = spreadsheet.getSheetByName("Setup");
    expect(tabNames(spreadsheet)).toContain("Projection");
    expect(tabNames(spreadsheet)).toContain("Drawdown");

    setup.getRange(2, 1, 20, 5).clearContent();
    runtime.to.onEdit({ range: setup.getRange(2, 1, 20, 5) });

    expect(tabNames(spreadsheet)).toEqual(["Setup", "Debt Payoff", "Debt Charts"]);
  });

  it("removes debt tabs when the last debt rows are cleared through onEdit", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    runtime.to.rebuildAllSheets();

    const setup = spreadsheet.getSheetByName("Setup");
    expect(tabNames(spreadsheet)).toContain("Debt Payoff");

    setup.getRange(2, 1, 20, 5).clearContent();
    runtime.to.onEdit({ range: setup.getRange(2, 1, 20, 5) });
    setup.getRange(2, 11, 3, 4).clearContent();
    runtime.to.onEdit({ range: setup.getRange(2, 11, 3, 4) });

    expect(tabNames(spreadsheet)).toEqual(["Setup"]);
  });
});
