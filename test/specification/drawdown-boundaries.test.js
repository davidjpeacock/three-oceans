import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";
import { sheetGrid } from "../harness/scenario.js";

const INNER = { skipEnsure: true, skipViewport: true, skipOrdering: true, skipFlush: true };

function makeSnapshot(
  to,
  spreadsheet,
  {
    accounts,
    startAge = 65,
    endAge = 70,
    desired = 0,
    rrspConversionAge = 71,
    liraConversionAge = 71,
    liraUnlockPercent = 0
  }
) {
  return {
    cfg: {
      projLength: 25,
      projUnit: "Years",
      projMonths: 300,
      provinceCode: "ON",
      provinceName: "Ontario",
      lifJurisdiction: "ON",
      birthDate: to.makeSheetDate_(1970, 6, 15, spreadsheet),
      birthYear: 1970,
      birthMonth: 6,
      birthDay: 15,
      startAge,
      endAge,
      rrspConversionAge,
      liraConversionAge,
      liraUnlockPercent,
      desiredAfterTaxIncome: desired,
      cppBase65: 0,
      cppStartAge: 65,
      oasBase65: 0,
      oasStartAge: 65,
      inflationRate: 0.02
    },
    accounts,
    lumpEvents: [],
    centerLayout: {},
    dbPensions: [],
    rawLoans: [],
    strategy: "Avalanche",
    monthlyTopUp: 0,
    rolloverEnabled: false,
    rolloverAccount: "Proportional",
    rolloverVehicle: "Any",
    lumpSumSchedule: []
  };
}

function runDrawdown(snapshotFactory) {
  const spreadsheet = new FakeSpreadsheet("America/Toronto");
  const runtime = createRuntime({ spreadsheet });
  const snapshot = snapshotFactory(runtime.to, spreadsheet);

  spreadsheet.insertSheet("Setup");
  const debtModel = runtime.to.computeDebtModel(snapshot, spreadsheet, runtime.now);
  const projection = runtime.to.buildProjectionData(snapshot, debtModel, debtModel.now);
  runtime.to.buildDrawdownSheet(snapshot, INNER, debtModel, projection);

  const grid = sheetGrid(spreadsheet, "Drawdown");
  return {
    header: grid[2],
    rows: grid.slice(4).filter((row) => Number.isFinite(row[0]) && Number.isFinite(row[1]))
  };
}

function column(header, name) {
  const index = header.indexOf(name);
  expect(index).toBeGreaterThan(-1);
  return index;
}

const rrsp = (balance) => ({
  name: "Personal RRSP",
  vehicle: "VEQT",
  startBal: balance,
  monthlyContrib: 0,
  annualReturn: 0,
  sourceRow: 2
});

const tfsa = (balance) => ({
  name: "Personal TFSA",
  vehicle: "VEQT",
  startBal: balance,
  monthlyContrib: 0,
  annualReturn: 0,
  sourceRow: 3
});

describe("drawdown boundary specification", () => {
  it("handles endAge equal to startAge as a one-year schedule", () => {
    const { header, rows } = runDrawdown((to, spreadsheet) => {
      const snapshot = makeSnapshot(to, spreadsheet, {
        accounts: [rrsp(200000)],
        startAge: 65,
        endAge: 65,
        desired: 30000
      });
      return snapshot;
    });

    expect(rows).toHaveLength(1);
    expect(rows[0][1]).toBe(65);

    const totalEndColumn = column(header, "Total End Bal");
    expect(Number(rows[0][totalEndColumn])).toBeGreaterThanOrEqual(-0.005);
  });

  it("does not force registered minimums before conversion and applies them after", () => {
    const { header, rows } = runDrawdown((to, spreadsheet) =>
      makeSnapshot(to, spreadsheet, {
        accounts: [rrsp(500000), tfsa(200000)],
        startAge: 70,
        endAge: 75,
        desired: 0
      })
    );

    expect(rows.length).toBe(6);

    const craMinColumn = column(header, "CRA Min $");
    const extraDrawColumn = column(header, "Extra Draw");
    const overflowColumn = column(header, "Overflow");
    const tfsaWithdrawalColumn = column(header, "Withdrawal");

    // Age 70 is the year the person turns 71, so it is still an RRSP.
    expect(Number(rows[0][craMinColumn])).toBeCloseTo(0, 6);
    // Age 71 is the first RRIF minimum year.
    expect(Number(rows[1][craMinColumn])).toBeGreaterThan(0);
    for (const row of rows) {
      expect(Number(row[extraDrawColumn])).toBeCloseTo(0, 6);
      expect(Number(row[overflowColumn])).toBeCloseTo(0, 6);
      expect(Number(row[tfsaWithdrawalColumn])).toBeCloseTo(0, 6);
    }
  });

  it("depletes assets and leaves a shortfall when the target is very high", () => {
    const { header, rows } = runDrawdown((to, spreadsheet) =>
      makeSnapshot(to, spreadsheet, {
        accounts: [rrsp(100000), tfsa(50000)],
        desired: 1000000
      })
    );

    expect(rows.length).toBe(6);

    const totalEndColumn = column(header, "Total End Bal");
    const netColumn = column(header, "Net Income");
    const targetColumn = column(header, "Target Net");
    const extraDrawColumn = column(header, "Extra Draw");
    const tfsaWithdrawalColumn = column(header, "Withdrawal");

    for (const row of rows) {
      expect(Number(row[totalEndColumn])).toBeGreaterThanOrEqual(-0.005);
      expect(Number(row[netColumn])).toBeLessThan(Number(row[targetColumn]));
    }

    expect(Number(rows[0][extraDrawColumn])).toBeGreaterThan(0);
    expect(Number(rows[0][tfsaWithdrawalColumn])).toBeGreaterThan(0);
    expect(Number(rows[rows.length - 1][totalEndColumn])).toBeCloseTo(0, 6);
  });
});
