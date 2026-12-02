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

function makeMinimumSnapshot(to, spreadsheet, options = {}) {
  const {
    accountName = "RRIF Test",
    startAge = 50,
    endAge = 95,
    rrspConversionAge = 71,
    liraConversionAge = 71,
    liraUnlockPercent = 0,
    balance = 1000000,
    birth = [1976, 6, 15],
    lifJurisdiction = "ON"
  } = options;

  return {
    cfg: {
      projLength: 50,
      projUnit: "Years",
      projMonths: 600,
      provinceCode: "ON",
      provinceName: "Ontario",
      lifJurisdiction,
      birthDate: to.makeSheetDate_(birth[0], birth[1], birth[2], spreadsheet),
      birthYear: birth[0],
      birthMonth: birth[1],
      birthDay: birth[2],
      startAge,
      endAge,
      rrspConversionAge,
      liraConversionAge,
      liraUnlockPercent,
      desiredAfterTaxIncome: 0,
      cppBase65: 0,
      cppStartAge: 65,
      oasBase65: 0,
      oasStartAge: 65,
      inflationRate: 0
    },
    accounts: [
      {
        name: accountName,
        vehicle: "XEQT",
        startBal: balance,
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

function renderDrawdown(options = {}) {
  const spreadsheet = new FakeSpreadsheet("America/Toronto");
  const runtime = createRuntime({ spreadsheet });
  const { to } = runtime;
  const snapshot = makeMinimumSnapshot(to, spreadsheet, options);

  spreadsheet.insertSheet("Setup");
  const debtModel = to.computeDebtModel(snapshot, spreadsheet, runtime.now);
  const projection = to.buildProjectionData(snapshot, debtModel, debtModel.now);
  const inner = { skipEnsure: true, skipViewport: true, skipOrdering: true, skipFlush: true };
  to.buildDrawdownSheet(snapshot, inner, debtModel, projection);

  const grid = sheetGrid(spreadsheet, "Drawdown");
  return {
    header: grid[2],
    subHeader: grid[3],
    rows: grid.slice(4).filter((row) => Number.isFinite(row[0]) && Number.isFinite(row[1]))
  };
}

function column(header, name, startIndex = 0) {
  const index = header.indexOf(name, startIndex);
  expect(index).toBeGreaterThan(-1);
  return index;
}

function numericRow(header, row, columnName, startIndex = 0) {
  return Number(row[column(header, columnName, startIndex)]);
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

  it("applies the CRA factor from the first year for a pre-existing RRIF", () => {
    const { header, rows } = renderDrawdown({
      accountName: "RRIF Test",
      startAge: 50,
      endAge: 95
    });

    expect(rows.map((row) => Number(row[1]))).toEqual(
      Array.from({ length: 46 }, (_, index) => 50 + index)
    );

    for (const row of rows) {
      expect(numericRow(header, row, "CRA Min %")).toBeCloseTo(
        expectedCraMinRate(Number(row[1])),
        10
      );
    }
  });

  it("caps the CRA factor at age 95", () => {
    const { header, rows } = renderDrawdown({
      accountName: "RRIF Test",
      startAge: 90,
      endAge: 100
    });

    for (const row of rows) {
      expect(numericRow(header, row, "CRA Min %")).toBeCloseTo(
        expectedCraMinRate(Number(row[1])),
        10
      );
    }
    expect(rows.filter((row) => Number(row[1]) >= 96).every((row) => numericRow(header, row, "CRA Min %") === 0.2)).toBe(true);
  });

  it("keeps an RRSP free of minimums until the conversion year, then applies them", () => {
    const { header, rows } = renderDrawdown({
      accountName: "RRSP Test",
      startAge: 65,
      endAge: 75,
      rrspConversionAge: 71
    });

    const byAge = new Map(rows.map((row) => [Number(row[1]), numericRow(header, row, "CRA Min %")]));

    // Jan 1 ages 65-70 are the years the person turns 66-71, so the RRSP is
    // still an RRSP. Age 70 is the conversion year and has no minimum.
    for (const age of [65, 66, 67, 68, 69, 70]) {
      expect(byAge.get(age)).toBe(0);
    }

    // Age 71 is the first RRIF year and uses the age-71 CRA factor.
    expect(byAge.get(71)).toBeCloseTo(0.0528, 10);
    expect(byAge.get(72)).toBeCloseTo(0.054, 10);
  });

  it("handles a January 1 birthday at the conversion boundary", () => {
    const { header, rows } = renderDrawdown({
      accountName: "RRSP Test",
      startAge: 70,
      endAge: 73,
      rrspConversionAge: 71,
      birth: [1976, 1, 1]
    });

    const byAge = new Map(rows.map((row) => [Number(row[1]), numericRow(header, row, "CRA Min %")]));

    // Jan 1 birthday: age 71 is the year the person turns 71, so it is the
    // conversion year. The first minimum year is age 72.
    expect(byAge.get(70)).toBe(0);
    expect(byAge.get(71)).toBe(0);
    expect(byAge.get(72)).toBeCloseTo(0.054, 10);
  });

  it("locks a LIRA until conversion and applies LIF minimums and maximums afterward", () => {
    const { header, rows } = renderDrawdown({
      accountName: "LIRA Test",
      startAge: 65,
      endAge: 75,
      liraConversionAge: 71
    });

    const maxRateColumn = header.findIndex((label) => String(label).endsWith("Max %"));
    expect(maxRateColumn).toBeGreaterThan(-1);

    const byAge = new Map(
      rows.map((row) => [
        Number(row[1]),
        {
          maxRate: Number(row[maxRateColumn]),
          minDraw: numericRow(header, row, "Min Draw $"),
          maxDraw: numericRow(header, row, "Max Draw $")
        }
      ])
    );

    // Age 69 is the last year the LIRA is fully locked.
    expect(byAge.get(69).maxRate).toBe(0);
    expect(byAge.get(69).minDraw).toBe(0);
    expect(byAge.get(69).maxDraw).toBe(0);

    // Age 70 is the year the person turns 71: the LIF is established, the
    // maximum applies, and the first minimum is deferred to the next year.
    expect(byAge.get(70).maxRate).toBeCloseTo(0.0822, 10);
    expect(byAge.get(70).maxDraw).toBeGreaterThan(0);
    expect(byAge.get(70).minDraw).toBe(0);

    // Age 71 is the first LIF minimum year.
    expect(byAge.get(71).minDraw).toBeGreaterThan(0);
    expect(byAge.get(71).maxDraw).toBeGreaterThanOrEqual(byAge.get(71).minDraw);
  });

  it("splits a LIRA into locked and unlocked portions for the one-time unlock", () => {
    const { header, rows } = renderDrawdown({
      accountName: "LIRA Test",
      startAge: 65,
      endAge: 75,
      liraConversionAge: 71,
      liraUnlockPercent: 0.5
    });

    const lockedStart = column(header, "LIRA Test (Locked)");
    const unlockedStart = column(header, "LIRA Test (Unlocked)");
    expect(lockedStart).toBeGreaterThan(-1);
    expect(unlockedStart).toBeGreaterThan(lockedStart);

    const lockedMinColumn = column(header, "Min Draw $", lockedStart);
    const unlockedMinColumn = column(header, "CRA Min $", unlockedStart);
    const lockedMaxColumn = column(header, "Max Draw $", lockedStart);
    const unlockedMaxColumn = header.indexOf("Max Draw $", unlockedStart);
    const lockedExtraColumn = column(header, "Extra Draw", lockedStart);
    const unlockedExtraColumn = column(header, "Extra Draw", unlockedStart);

    const rowAtAge = (age) => rows.find((row) => Number(row[1]) === age);

    // Both portions stay locked until the LIRA conversion year.
    expect(Number(rowAtAge(69)[lockedExtraColumn])).toBe(0);
    expect(Number(rowAtAge(69)[unlockedExtraColumn])).toBe(0);

    // The original balance is split 50/50 at conversion.
    expect(Number(rowAtAge(70)[lockedStart])).toBeCloseTo(500000, 6);
    expect(Number(rowAtAge(70)[unlockedStart])).toBeCloseTo(500000, 6);

    // The unlocked portion is an RRSP: available in the LIRA conversion year
    // with no minimum, and no LIF maximum of its own.
    expect(Number(rowAtAge(70)[unlockedMinColumn])).toBe(0);
    expect(unlockedMaxColumn).toBe(-1);
    expect(Number(rowAtAge(71)[unlockedMinColumn])).toBeGreaterThan(0);

    // The locked portion becomes a LIF in the conversion year.
    expect(Number(rowAtAge(70)[lockedMaxColumn])).toBeGreaterThan(0);
    expect(Number(rowAtAge(70)[lockedMinColumn])).toBe(0);
    expect(Number(rowAtAge(71)[lockedMinColumn])).toBeGreaterThan(0);
  });

  it("omits the locked LIRA column when a jurisdiction allows a 100% unlock", () => {
    const { header } = renderDrawdown({
      accountName: "LIRA Test",
      startAge: 60,
      endAge: 70,
      lifJurisdiction: "MB",
      liraConversionAge: 65,
      liraUnlockPercent: 1
    });

    expect(header.indexOf("LIRA Test (Unlocked)")).toBeGreaterThan(-1);
    expect(header.indexOf("LIRA Test (Locked)")).toBe(-1);
  });
});

describe("LIRA unlocking caps", () => {
  const { to } = createRuntime();

  it("caps the one-time unlock by jurisdiction and conversion age", () => {
    expect(to.getLiraUnlockCapByJurisdiction_("ON", 55)).toBe(0.5);
    expect(to.getLiraUnlockCapByJurisdiction_("ON", 54)).toBe(0);
    expect(to.getLiraUnlockCapByJurisdiction_("AB", 50)).toBe(0.5);
    expect(to.getLiraUnlockCapByJurisdiction_("AB", 49)).toBe(0);
    expect(to.getLiraUnlockCapByJurisdiction_("BC", 65)).toBe(0);
    expect(to.getLiraUnlockCapByJurisdiction_("NL", 65)).toBe(0);
    expect(to.getLiraUnlockCapByJurisdiction_("QC", 65)).toBe(0);
    expect(to.getLiraUnlockCapByJurisdiction_("MB", 65)).toBe(1);
    expect(to.getLiraUnlockCapByJurisdiction_("MB", 55)).toBe(0.5);
    expect(to.getLiraUnlockCapByJurisdiction_("MB", 54)).toBe(0);
    expect(to.getLiraUnlockCapByJurisdiction_("SK", 55)).toBe(1);
    expect(to.getLiraUnlockCapByJurisdiction_("SK", 54)).toBe(0);
    expect(to.getLiraUnlockCapByJurisdiction_("NB", 65)).toBe(0.25);
    expect(to.getLiraUnlockCapByJurisdiction_("FED", 55)).toBe(0.5);
    expect(to.getLiraUnlockCapByJurisdiction_("FED", 54)).toBe(0);
  });
});
