import { describe, expect, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";
import { sheetGrid } from "../harness/scenario.js";

const CRA_FIXED_MIN_BY_AGE = {
  71: 0.0528,
  72: 0.054,
  73: 0.0553,
  74: 0.0567,
  75: 0.0582,
  76: 0.0598,
  77: 0.0617,
  78: 0.0636,
  79: 0.0658,
  80: 0.0682,
  81: 0.0708,
  82: 0.0738,
  83: 0.0771,
  84: 0.0808,
  85: 0.0851,
  86: 0.0899,
  87: 0.0955,
  88: 0.1021,
  89: 0.1099,
  90: 0.1192,
  91: 0.1306,
  92: 0.1449,
  93: 0.1634,
  94: 0.1879,
  95: 0.2
};

function expectedCraMinRate(age) {
  const capped = Math.min(Math.max(50, age), 95);
  return capped <= 70 ? 1 / (90 - capped) : CRA_FIXED_MIN_BY_AGE[capped];
}

function makeMinimumSnapshot(to, spreadsheet, { firstYearZeroMin, endAge = 95 }) {
  return {
    cfg: {
      projLength: 50,
      projUnit: "Years",
      projMonths: 600,
      provinceCode: "ON",
      provinceName: "Ontario",
      lifJurisdiction: "ON",
      birthDate: to.makeSheetDate_(1976, 6, 15, spreadsheet),
      birthYear: 1976,
      birthMonth: 6,
      birthDay: 15,
      startAge: 50,
      endAge,
      firstYearZeroMin,
      desiredAfterTaxIncome: 0,
      cppBase65: 0,
      cppStartAge: 65,
      oasBase65: 0,
      oasStartAge: 65,
      inflationRate: 0
    },
    accounts: [
      {
        name: "RRSP Test",
        vehicle: "XEQT",
        startBal: 1000000,
        monthlyContrib: 0,
        annualReturn: 0,
        sourceRow: 2
      }
    ],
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

function renderDrawdownForMinimums(firstYearZeroMin, endAge = 95) {
  const spreadsheet = new FakeSpreadsheet("America/Toronto");
  const runtime = createRuntime({ spreadsheet });
  const { to } = runtime;
  const snapshot = makeMinimumSnapshot(to, spreadsheet, { firstYearZeroMin, endAge });

  spreadsheet.insertSheet("Setup");
  const debtModel = to.computeDebtModel(snapshot, spreadsheet, runtime.now);
  const projection = to.buildProjectionData(snapshot, debtModel, debtModel.now);
  const inner = { skipEnsure: true, skipViewport: true, skipOrdering: true, skipFlush: true };
  to.buildDrawdownSheet(snapshot, inner, debtModel, projection);

  const grid = sheetGrid(spreadsheet, "Drawdown");
  const headerRow = grid[2];
  const craColumn = headerRow.indexOf("CRA Min %");
  expect(craColumn).toBeGreaterThan(-1);

  return grid
    .slice(4)
    .filter((row) => Number.isFinite(row[0]) && Number.isFinite(row[1]))
    .map((row) => ({
      age: Number(row[1]),
      craRate: Number(row[craColumn])
    }));
}

describe("LIF rate specification", () => {
  const runtime = createRuntime();
  const { to } = runtime;

  it("returns zero below the LIF age floor", () => {
    for (const jurisdiction of ["FED", ...to.PROVINCE_CODES]) {
      expect(to.getLifMaxRateByJurisdiction_(49, jurisdiction)).toBe(0);
    }
  });

  it("applies jurisdiction-specific LIF tables at boundary ages", () => {
    const cases = [
      ["QC", 50, 0.06],
      ["QC", 54, 0.06],
      ["QC", 55, 1],
      ["QC", 100, 1],
      ["qc", 55, 1],
      ["ON", 50, 0.0623],
      ["ON", 65, 0.0738],
      ["ON", 70, 0.0822],
      ["ON", 71, 0.0845],
      ["ON", 90, 1],
      ["ON", 100, 1],
      ["MB", 50, 0.061],
      ["MB", 65, 0.072],
      ["MB", 71, 0.081],
      ["MB", 90, 0.2],
      ["MB", 100, 0.2],
      ["NS", 50, 0.061],
      ["NS", 65, 0.072],
      ["NS", 90, 0.2],
      ["FED", 50, 0.0488],
      ["FED", 65, 0.0591],
      ["FED", 71, 0.0696],
      ["FED", 90, 1],
      ["YT", 50, 0.0488],
      ["NT", 65, 0.0591],
      ["NU", 90, 1],
      ["XX", 65, 0.0738],
      ["XX", 90, 1]
    ];

    for (const [jurisdiction, age, expected] of cases) {
      expect(to.getLifMaxRateByJurisdiction_(age, jurisdiction)).toBe(expected);
    }
  });
});

describe("CRA minimum specification", () => {
  it("exposes the CRA minimum rate directly", () => {
    const { to } = createRuntime();

    for (let age = 50; age <= 100; age++) {
      expect(to.getCraMinimumRate_(age)).toBeCloseTo(expectedCraMinRate(age), 10);
    }
  });

  it("uses the 1/(90 - age) formula through age 70", () => {
    const rows = renderDrawdownForMinimums("No");

    expect(rows.map((row) => row.age)).toEqual(
      Array.from({ length: 46 }, (_, index) => 50 + index)
    );

    for (const row of rows) {
      expect(row.craRate).toBeCloseTo(expectedCraMinRate(row.age), 10);
    }
  });

  it("uses the fixed CRA table from age 71 and caps at age 95", () => {
    const rows = renderDrawdownForMinimums("No", 100);

    for (const row of rows) {
      expect(row.craRate).toBeCloseTo(expectedCraMinRate(row.age), 10);
    }
    expect(rows.filter((row) => row.age >= 96).every((row) => row.craRate === 0.2)).toBe(true);
  });

  it("zeroes the first drawdown year when firstYearZeroMin is Yes", () => {
    const rows = renderDrawdownForMinimums("Yes");

    expect(rows[0].age).toBe(50);
    expect(rows[0].craRate).toBe(0);
    for (const row of rows.slice(1)) {
      expect(row.craRate).toBeCloseTo(expectedCraMinRate(row.age), 10);
    }
  });
});
