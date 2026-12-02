import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";
import { sheetGrid } from "../harness/scenario.js";

const INNER = { skipEnsure: true, skipViewport: true, skipOrdering: true, skipFlush: true };
const BASE_YEAR = 2026;
const INFLATION = 0.02;
const ANNUAL_BENEFIT = 10000;
const BRIDGE = 5000;

function makeDbSnapshot(to, spreadsheet, { indexingShare, dbStartAge = 60 }) {
  return {
    cfg: {
      projLength: 25,
      projUnit: "Years",
      projMonths: 300,
      provinceCode: "ON",
      provinceName: "Ontario",
      lifJurisdiction: "ON",
      birthDate: to.makeSheetDate_(1966, 6, 15, spreadsheet),
      birthYear: 1966,
      birthMonth: 6,
      birthDay: 15,
      startAge: 60,
      endAge: 70,
      rrspConversionAge: 71,
      liraConversionAge: 71,
      liraUnlockPercent: 0,
      desiredAfterTaxIncome: 0,
      cppBase65: 0,
      cppStartAge: 65,
      oasBase65: 0,
      oasStartAge: 65,
      inflationRate: INFLATION
    },
    accounts: [],
    lumpEvents: [],
    centerLayout: {},
    dbPensions: [
      {
        name: "DB Pension",
        startAge: dbStartAge,
        annualBenefit: ANNUAL_BENEFIT,
        bridgeTo65: BRIDGE,
        indexingShare
      }
    ],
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

function expectedDbAmounts(year, age, indexingShare, dbStartAge) {
  const factor = Math.pow(1 + INFLATION * indexingShare, year - BASE_YEAR);
  const started = age >= dbStartAge;
  const lifetime = started ? ANNUAL_BENEFIT * factor : 0;
  const bridge = started && age < 65 ? BRIDGE * factor : 0;
  return { lifetime, bridge, total: lifetime + bridge };
}

describe("DB pension indexing specification", () => {
  const cases = [
    { indexingShare: 0, dbStartAge: 60 },
    { indexingShare: 0.5, dbStartAge: 60 },
    { indexingShare: 1, dbStartAge: 60 },
    { indexingShare: 1, dbStartAge: 62 },
    { indexingShare: 1, dbStartAge: 65 }
  ];

  for (const testCase of cases) {
    it(`indexes at ${testCase.indexingShare * 100}% CPI with a DB start age of ${testCase.dbStartAge}`, () => {
      const { header, rows } = runDrawdown((to, spreadsheet) =>
        makeDbSnapshot(to, spreadsheet, testCase)
      );

      expect(rows).toHaveLength(11);

      const lifetimeColumn = column(header, "DB Lifetime");
      const bridgeColumn = column(header, "DB Bridge");
      const totalColumn = column(header, "DB Pension");

      for (const row of rows) {
        const year = Number(row[0]);
        const age = Number(row[1]);
        const expected = expectedDbAmounts(
          year,
          age,
          testCase.indexingShare,
          testCase.dbStartAge
        );

        expect(Number(row[lifetimeColumn])).toBeCloseTo(expected.lifetime, 6);
        expect(Number(row[bridgeColumn])).toBeCloseTo(expected.bridge, 6);
        expect(Number(row[totalColumn])).toBeCloseTo(expected.total, 6);
      }
    });
  }

  it("pays the bridge only before age 65 when the pension has started", () => {
    const { header, rows } = runDrawdown((to, spreadsheet) =>
      makeDbSnapshot(to, spreadsheet, { indexingShare: 1, dbStartAge: 62 })
    );

    const bridgeColumn = column(header, "DB Bridge");
    const byAge = new Map(rows.map((row) => [Number(row[1]), Number(row[bridgeColumn])]));

    expect(byAge.get(60)).toBe(0);
    expect(byAge.get(61)).toBe(0);
    expect(byAge.get(62)).toBeGreaterThan(0);
    expect(byAge.get(64)).toBeGreaterThan(0);
    expect(byAge.get(65)).toBe(0);
    expect(byAge.get(70)).toBe(0);
  });

  it("starts the lifetime pension at the configured DB start age", () => {
    const { header, rows } = runDrawdown((to, spreadsheet) =>
      makeDbSnapshot(to, spreadsheet, { indexingShare: 1, dbStartAge: 65 })
    );

    const lifetimeColumn = column(header, "DB Lifetime");
    const bridgeColumn = column(header, "DB Bridge");
    const byAgeLifetime = new Map(rows.map((row) => [Number(row[1]), Number(row[lifetimeColumn])]));
    const byAgeBridge = new Map(rows.map((row) => [Number(row[1]), Number(row[bridgeColumn])]));

    expect(byAgeLifetime.get(60)).toBe(0);
    expect(byAgeLifetime.get(64)).toBe(0);
    expect(byAgeLifetime.get(65)).toBeGreaterThan(0);
    expect(byAgeLifetime.get(70)).toBeGreaterThan(0);
    expect([...byAgeBridge.values()].every((value) => value === 0)).toBe(true);
  });
});
