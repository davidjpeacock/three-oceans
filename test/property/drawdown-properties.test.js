import fc from "fast-check";
import { describe, it } from "vitest";

import { FakeSpreadsheet } from "../harness/fake-sheets.js";
import { createRuntime } from "../harness/load-gas.js";
import { runProperty } from "./property-helpers.js";

function assertClose(actual, expected, label) {
  const tolerance = 1e-6 * Math.max(1, Math.abs(actual), Math.abs(expected));
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}

function column(header, name, startIndex = 0) {
  const index = header.indexOf(name, startIndex);
  if (index === -1) throw new Error(`missing drawdown column: ${name}`);
  return index;
}

describe("drawdown property invariants", () => {
  const balance = fc.integer({ min: 0, max: 2000000 });
  const tfsaBalance = fc.integer({ min: 0, max: 1000000 });
  const desired = fc.integer({ min: 0, max: 300000 });
  const annualReturn = fc.integer({ min: 0, max: 800 }).map((value) => value / 10000);

  const makeSnapshot = (to, spreadsheet, rrspBalance, tfsaBalance, desiredIncome, rrspReturn, tfsaReturn) => ({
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
      endAge: 75,
      rrspConversionAge: 71,
      liraConversionAge: 71,
      liraUnlockPercent: 0,
      desiredAfterTaxIncome: desiredIncome,
      cppBase65: 0,
      cppStartAge: 65,
      oasBase65: 0,
      oasStartAge: 65,
      inflationRate: 0.02
    },
    accounts: [
      {
        name: "Personal RRSP",
        vehicle: "VEQT",
        startBal: rrspBalance,
        monthlyContrib: 0,
        annualReturn: rrspReturn,
        sourceRow: 2
      },
      {
        name: "Personal TFSA",
        vehicle: "VEQT",
        startBal: tfsaBalance,
        monthlyContrib: 0,
        annualReturn: tfsaReturn,
        sourceRow: 3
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
  });

  it("conserves gross, tax, net, and ending balances", () => {
    runProperty(
      fc.property(
        balance,
        tfsaBalance,
        desired,
        annualReturn,
        annualReturn,
        (rrspBalance, tfBalance, desiredIncome, rrspReturn, tfsaReturn) => {
          const spreadsheet = new FakeSpreadsheet("America/Toronto");
          const localRuntime = createRuntime({ spreadsheet });
          const localTo = localRuntime.to;
          const snapshot = makeSnapshot(
            localTo,
            spreadsheet,
            rrspBalance,
            tfBalance,
            desiredIncome,
            rrspReturn,
            tfsaReturn
          );

          spreadsheet.insertSheet("Setup");
          const debtModel = localTo.computeDebtModel(snapshot, spreadsheet, localRuntime.now);
          const projection = localTo.buildProjectionData(snapshot, debtModel, debtModel.now);
          const drawdown = localTo.buildDrawdownData(
            snapshot.cfg,
            snapshot.accounts,
            snapshot.lumpEvents,
            snapshot.dbPensions,
            debtModel,
            projection
          );

          const header = drawdown.headerLabels;
          const rows = drawdown.dataGrid;

          if (rows.length !== 11) throw new Error(`expected 11 drawdown rows, got ${rows.length}`);

          const grossColumn = column(header, "Total Gross");
          const taxColumn = column(header, "Est. ON Tax");
          const netColumn = column(header, "Net Income");
          const totalEndColumn = column(header, "Total End Bal");
          const rrifEndColumn = column(header, "RRIF End Bal");
          const rrspEndColumn = column(header, "RRSP End Bal");
          const tfsaEndColumn = column(header, "TFSA End Bal");
          const rrspStartColumn = column(header, "Personal RRSP");
          const rrspBalanceColumn = column(header, "End Bal", rrspStartColumn);
          const tfsaStartColumn = column(header, "Personal TFSA");
          const tfsaWithdrawalColumn = column(header, "Withdrawal");
          const tfsaBalanceColumn = column(header, "End Bal", tfsaStartColumn);
          const extraDrawColumn = column(header, "Extra Draw");
          const overflowColumn = column(header, "Overflow");

          for (const row of rows) {
            const gross = Number(row[grossColumn]);
            const tax = Number(row[taxColumn]);
            const net = Number(row[netColumn]);
            const totalEnd = Number(row[totalEndColumn]);
            const rrifEnd = Number(row[rrifEndColumn]);
            const rrspEnd = Number(row[rrspEndColumn]);
            const tfsaEnd = Number(row[tfsaEndColumn]);
            const rrspStart = Number(row[rrspStartColumn]);
            const tfsaStart = Number(row[tfsaStartColumn]);
            const tfsaWithdrawal = Number(row[tfsaWithdrawalColumn]);

            [gross, tax, net, totalEnd, rrifEnd, rrspEnd, tfsaEnd, tfsaWithdrawal].forEach((value) => {
              if (!Number.isFinite(value)) throw new Error("non-finite drawdown value");
            });

            assertClose(net, gross - tax, "net = gross - tax");
            assertClose(totalEnd, rrifEnd + rrspEnd + tfsaEnd, "total ending balance");
            assertClose(rrifEnd + rrspEnd, Number(row[rrspBalanceColumn]), "registered ending balance");
            assertClose(tfsaEnd, Number(row[tfsaBalanceColumn]), "TFSA ending balance");

            if (gross < -1e-9 || tax < -1e-9 || net < -1e-9) {
              throw new Error("negative gross, tax, or net income");
            }
            if (rrspEnd < -1e-9 || tfsaEnd < -1e-9 || totalEnd < -1e-9) {
              throw new Error("negative ending balance");
            }
            if (Number(row[extraDrawColumn]) < -1e-9 || Number(row[overflowColumn]) < -1e-9) {
              throw new Error("negative extra draw or overflow");
            }
            if (tfsaWithdrawal < -1e-9 || tfsaWithdrawal > tfsaStart + 1e-6) {
              throw new Error("TFSA withdrawal exceeds starting balance");
            }
            if (rrspStart < -1e-9) throw new Error("negative RRSP starting balance");
          }

          return true;
        }
      ),
      { numRuns: 50 }
    );
  });
});
