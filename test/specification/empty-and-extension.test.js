import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";

const INNER = { skipEnsure: true, skipViewport: true, skipOrdering: true, skipFlush: true };

function makeSnapshot(
  to,
  spreadsheet,
  {
    birth = [1970, 6, 15],
    startAge = 65,
    endAge = 95,
    projMonths = 300,
    accounts = [],
    dbPensions = [],
    rawLoans = []
  } = {}
) {
  const [birthYear, birthMonth, birthDay] = birth;
  return {
    cfg: {
      projLength: Math.ceil(projMonths / 12),
      projUnit: "Months",
      projMonths,
      provinceCode: "ON",
      provinceName: "Ontario",
      lifJurisdiction: "ON",
      birthDate: to.makeSheetDate_(birthYear, birthMonth, birthDay, spreadsheet),
      birthYear,
      birthMonth,
      birthDay,
      startAge,
      endAge,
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
    accounts,
    lumpEvents: [],
    centerLayout: {},
    dbPensions,
    rawLoans,
    strategy: "Avalanche",
    monthlyTopUp: 0,
    rolloverEnabled: false,
    rolloverAccount: "Proportional",
    rolloverVehicle: "Any",
    lumpSumSchedule: []
  };
}

function makeProjection(runtime, snapshot) {
  const { to, spreadsheet } = runtime;
  const debtModel = to.computeDebtModel(snapshot, spreadsheet, runtime.now);
  return {
    debtModel,
    projection: to.buildProjectionData(snapshot, debtModel, debtModel.now)
  };
}

describe("empty portfolio specification", () => {
  it("returns an empty projection model and creates no Projection sheet", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const snapshot = makeSnapshot(runtime.to, spreadsheet, { accounts: [] });
    const { debtModel } = makeProjection(runtime, snapshot);

    const projection = runtime.to.buildProjectionSheet(snapshot, INNER, debtModel);

    expect(projection.empty).toBe(true);
    expect(projection.accounts).toEqual([]);
    expect(projection.totalMonths).toBeUndefined();
    expect(spreadsheet.getSheetByName("Projection")).toBeNull();
  });

  it("returns before rendering Drawdown when there are no accounts or DB pensions", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const snapshot = makeSnapshot(runtime.to, spreadsheet, { accounts: [], dbPensions: [] });
    const { debtModel, projection } = makeProjection(runtime, snapshot);

    spreadsheet.insertSheet("Setup");
    runtime.to.buildDrawdownSheet(snapshot, INNER, debtModel, projection);

    expect(spreadsheet.getSheetByName("Drawdown")).toBeNull();
    expect(spreadsheet.getSheetByName("Drawdown Charts")).toBeNull();
  });

  it("still renders Drawdown when there are DB pensions but no investment accounts", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const snapshot = makeSnapshot(runtime.to, spreadsheet, {
      birth: [1966, 6, 15],
      startAge: 60,
      endAge: 70,
      accounts: [],
      dbPensions: [
        {
          name: "DB Only",
          startAge: 60,
          annualBenefit: 30000,
          bridgeTo65: 0,
          indexingShare: 1
        }
      ]
    });
    const { debtModel, projection } = makeProjection(runtime, snapshot);

    spreadsheet.insertSheet("Setup");
    runtime.to.buildDrawdownSheet(snapshot, INNER, debtModel, projection);

    const drawdown = spreadsheet.getSheetByName("Drawdown");
    expect(drawdown).not.toBeNull();

    const headerRow = drawdown.getRange(3, 1, 1, drawdown.getLastColumn()).getValues()[0];
    expect(headerRow).toContain("DB Pension");
    expect(headerRow).toContain("DB Lifetime");
    expect(headerRow).toContain("DB Bridge");
  });
});

describe("projection auto-extension specification", () => {
  it("extends a short projection to January of the drawdown start year", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const snapshot = makeSnapshot(runtime.to, spreadsheet, {
      birth: [1970, 6, 15],
      startAge: 65,
      projMonths: 12,
      accounts: [
        {
          name: "RRSP Test",
          vehicle: "XEQT",
          startBal: 100000,
          monthlyContrib: 0,
          annualReturn: 0,
          sourceRow: 2
        }
      ]
    });
    const { projection } = makeProjection(runtime, snapshot);

    expect(projection.empty).toBe(false);
    expect(projection.firstDrawdownYear).toBe(2036);
    expect(projection.monthsToDrawdown).toBe(119);
    expect(projection.totalMonths).toBe(120);
    expect(projection.months).toHaveLength(120);
    expect(projection.months[0].label).toBe("February 2026");
    expect(projection.months[projection.months.length - 1].label).toBe("January 2036");
  });

  it("does not shorten a projection that already covers the drawdown start", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const snapshot = makeSnapshot(runtime.to, spreadsheet, {
      birth: [1970, 6, 15],
      startAge: 65,
      projMonths: 300,
      accounts: [
        {
          name: "RRSP Test",
          vehicle: "XEQT",
          startBal: 100000,
          monthlyContrib: 0,
          annualReturn: 0,
          sourceRow: 2
        }
      ]
    });
    const { projection } = makeProjection(runtime, snapshot);

    expect(projection.monthsToDrawdown).toBe(119);
    expect(projection.totalMonths).toBe(300);
    expect(projection.months[projection.months.length - 1].label).toBe("January 2051");
  });

  it("never produces a negative months-to-drawdown when drawdown has already started", () => {
    const spreadsheet = new FakeSpreadsheet("America/Toronto");
    const runtime = createRuntime({ spreadsheet });
    const snapshot = makeSnapshot(runtime.to, spreadsheet, {
      birth: [1961, 1, 1],
      startAge: 65,
      projMonths: 12,
      accounts: [
        {
          name: "RRSP Test",
          vehicle: "XEQT",
          startBal: 100000,
          monthlyContrib: 0,
          annualReturn: 0,
          sourceRow: 2
        }
      ]
    });
    const { projection } = makeProjection(runtime, snapshot);

    expect(projection.firstDrawdownYear).toBe(2026);
    expect(projection.monthsToDrawdown).toBe(0);
    expect(projection.totalMonths).toBe(12);
    expect(projection.months[projection.months.length - 1].label).toBe("January 2027");
  });
});
