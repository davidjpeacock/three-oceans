import fc from "fast-check";
import { describe, it } from "vitest";

import { createRuntime } from "../harness/load-gas.js";
import { runProperty } from "./property-helpers.js";

function assertClose(actual, expected, label) {
  const tolerance = 1e-6 * Math.max(1, Math.abs(actual), Math.abs(expected));
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

describe("projection property invariants", () => {
  const runtime = createRuntime();
  const { to, spreadsheet } = runtime;

  const account = fc.record({
    name: fc.constantFrom("Personal RRSP", "Personal TFSA", "Brokerage"),
    vehicle: fc.constantFrom("VEQT", "XEQT", "XBAL"),
    startBal: fc.integer({ min: 0, max: 1000000 }),
    monthlyContrib: fc.integer({ min: 0, max: 5000 }),
    annualReturn: fc.integer({ min: -2000, max: 3000 }).map((value) => value / 10000)
  });

  const accounts = fc.array(account, { minLength: 1, maxLength: 4 });

  const makeSnapshot = (generatedAccounts) => ({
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
      inflationRate: 0.02
    },
    accounts: generatedAccounts.map((entry, index) => ({
      ...entry,
      sourceRow: index + 2
    })),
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
  });

  const debtModel = {
    now: runtime.now,
    rolloverByYm: {},
    rolloverTarget: null,
    matchEval: null,
    hasAnyRollover: false
  };

  it("conserves per-account and combined balances", () => {
    runProperty(
      fc.property(accounts, (generatedAccounts) => {
        const snapshot = makeSnapshot(generatedAccounts);
        const projection = to.buildProjectionData(snapshot, debtModel, runtime.now);

        if (projection.empty) throw new Error("projection unexpectedly empty");
        if (projection.months.length !== projection.totalMonths) {
          throw new Error("month count does not match totalMonths");
        }

        const previous = projection.accounts.map((entry) => entry.startBal);

        for (const month of projection.months) {
          let endSum = 0;
          let flowSum = 0;
          let growthSum = 0;

          projection.accounts.forEach((entry, index) => {
            const end = Number(month.row[entry.balCol - 1]);
            const flow = entry.hasCashFlowCol ? Number(month.row[entry.contribCol - 1]) : 0;
            const growth = Number(month.row[entry.growthCol - 1]);
            const start = previous[index];

            if (!Number.isFinite(end) || end < -1e-9) {
              throw new Error(`negative or non-finite account balance: ${end}`);
            }

            assertClose(end, start + flow + growth, `account ${index} end balance`);
            previous[index] = end;
            endSum += end;
            flowSum += flow;
            growthSum += growth;
          });

          assertClose(Number(month.row[projection.totBalCol - 1]), endSum, "combined balance");
          assertClose(Number(month.row[projection.chartContribCol - 1]), flowSum, "combined flow");
          assertClose(Number(month.row[projection.chartGrowthCol - 1]), growthSum, "combined growth");
          assertClose(month.combinedEndBal, endSum, "month combinedEndBal");
          assertClose(month.combinedNetFlow, flowSum, "month combinedNetFlow");
          assertClose(month.combinedGrowth, growthSum, "month combinedGrowth");
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it("never produces a negative balance for a 0% return account", () => {
    runProperty(
      fc.property(accounts, (generatedAccounts) => {
        const zeroReturnAccounts = generatedAccounts.map((entry) => ({
          ...entry,
          annualReturn: 0
        }));
        const snapshot = makeSnapshot(zeroReturnAccounts);
        const projection = to.buildProjectionData(snapshot, debtModel, runtime.now);

        return projection.months.every((month) =>
          projection.accounts.every((entry) => Number(month.row[entry.balCol - 1]) >= -1e-9)
        );
      }),
      { numRuns: 100 }
    );
  });
});
