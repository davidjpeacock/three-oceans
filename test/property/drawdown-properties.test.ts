import fc from "fast-check";
import { describe, it } from "vitest";

import { buildDrawdown } from "../../src/model/drawdown";
import { inflationFactorForYear } from "../../src/model/dates";
import { buildProjection } from "../../src/model/projection";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Scenario } from "../../src/schema/scenario";
import { assertClose, runProperty } from "./property-helpers";

const TODAY = "2026-01-15";

function scenario(
  rrspBalance: number,
  tfsaBalance: number,
  desiredIncome: number,
  rrspReturn: number,
  tfsaReturn: number,
): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  return {
    ...base,
    household: {
      ...base.household,
      persons: [
        {
          ...base.household.persons[0]!,
          planStartAge: 65,
          planEndAge: 75,
        },
      ],
    },
    assumptions: {
      ...base.assumptions,
      horizon: { length: 25, unit: "Years" },
      desiredAfterTaxIncome: desiredIncome,
      inflationRate: 0.02,
    },
    accounts: [
      {
        id: "a_1",
        owner: "person_1",
        name: "Personal RRSP",
        vehicle: "VEQT",
        type: "RRSP",
        startBalance: rrspBalance,
        monthlyContribution: 0,
        annualReturn: rrspReturn,
      },
      {
        id: "a_2",
        owner: "person_1",
        name: "Personal TFSA",
        vehicle: "VEQT",
        type: "TFSA",
        retirement: true,
        startBalance: tfsaBalance,
        monthlyContribution: 0,
        annualReturn: tfsaReturn,
      },
    ],
  };
}

describe("drawdown property invariants", () => {
  const balance = fc.integer({ min: 0, max: 2000000 });
  const tfsaBalance = fc.integer({ min: 0, max: 1000000 });
  const desired = fc.integer({ min: 0, max: 300000 });
  const annualReturn = fc.integer({ min: 0, max: 800 }).map((value) => value / 10000);


  it("adds a one-off expense only to its containing drawdown year", () => {
    const amount = fc.integer({ min: 0, max: 100000 });
    runProperty(
      fc.property(
        balance,
        tfsaBalance,
        desired,
        annualReturn,
        annualReturn,
        amount,
        (rrspBalance, tfBalance, desiredIncome, rrspReturn, tfsaReturn, oneOff) => {
          const base = scenario(
            rrspBalance,
            tfBalance,
            desiredIncome,
            rrspReturn,
            tfsaReturn,
          );
          const withExpense: Scenario = {
            ...base,
            oneOffExpenses: [
              { id: "x_1", date: "2040-06-15", amount: oneOff },
            ],
          };
          const baseRows = buildDrawdown(
            base,
            TODAY,
            buildProjection(base, TODAY),
          ).rows;
          const expenseRows = buildDrawdown(
            withExpense,
            TODAY,
            buildProjection(withExpense, TODAY),
          ).rows;
          const factor = inflationFactorForYear(0.02, 2040, 2026);
          baseRows.forEach((row, index) => {
            const year = Number(row.values["timeline.year"]);
            const delta =
              Number(expenseRows[index]?.values["series.targetNet"] ?? 0) -
              Number(row.values["series.targetNet"] ?? 0);
            assertClose(
              delta,
              year === 2040 ? oneOff * factor : 0,
              "one-off target delta",
            );
          });
        },
      ),
    );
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
          const input = scenario(
            rrspBalance,
            tfBalance,
            desiredIncome,
            rrspReturn,
            tfsaReturn,
          );
          const projection = buildProjection(input, TODAY);
          const drawdown = buildDrawdown(input, TODAY, projection);
          if (drawdown.rows.length !== 11) {
            throw new Error(`expected 11 drawdown rows, got ${drawdown.rows.length}`);
          }

          for (const row of drawdown.rows) {
            const gross = Number(row.values["summary.totalGross"] ?? 0);
            const tax = Number(row.values["summary.tax"] ?? 0);
            const net = Number(row.values["summary.netIncome"] ?? 0);
            const totalEnd = Number(row.values["summary.totalEndBalance"] ?? 0);
            const lifEnd = Number(row.values["series.lifEndBalance"] ?? 0);
            const rrifEnd = Number(row.values["series.rrifEndBalance"] ?? 0);
            const rrspEnd = Number(row.values["series.rrspEndBalance"] ?? 0);
            const unlockedLiraEnd = Number(
              row.values["series.unlockedLiraEndBalance"] ?? 0,
            );
            const tfsaEnd = Number(row.values["series.tfsaEndBalance"] ?? 0);
            const tfsaStart = Number(row.values["account.a_2.startBalance"] ?? 0);
            const tfsaWithdrawal = Number(
              row.values["account.a_2.withdrawal"] ?? 0,
            );

            [
              gross,
              tax,
              net,
              totalEnd,
              lifEnd,
              rrifEnd,
              rrspEnd,
              unlockedLiraEnd,
              tfsaEnd,
            ].forEach((value) => {
              if (!Number.isFinite(value)) {
                throw new Error("non-finite drawdown value");
              }
            });

            assertClose(net, gross - tax, "net = gross - tax", 1e-6);
            assertClose(
              totalEnd,
              lifEnd + rrifEnd + rrspEnd + unlockedLiraEnd + tfsaEnd,
              "total ending balance",
              1e-6,
            );
            if (gross < -1e-9 || tax < -1e-9 || net < -1e-9) {
              throw new Error("negative gross, tax, or net income");
            }
            if (
              totalEnd < -1e-9 ||
              lifEnd < -1e-9 ||
              rrifEnd < -1e-9 ||
              rrspEnd < -1e-9 ||
              unlockedLiraEnd < -1e-9
            ) {
              throw new Error("negative ending balance");
            }
            if (tfsaWithdrawal < -1e-9 || tfsaWithdrawal > tfsaStart + 1e-6) {
              throw new Error("TFSA withdrawal exceeds starting balance");
            }
          }

          return true;
        },
      ),
      { numRuns: 50 },
    );
  });
});
