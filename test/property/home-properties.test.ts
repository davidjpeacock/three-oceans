import fc from "fast-check";
import { describe, it } from "vitest";

import { buildHomeModel } from "../../src/model/home";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Account, Scenario } from "../../src/schema/scenario";
import { assertClose, runProperty } from "./property-helpers";

const TODAY = "2026-01-15";

const homeCase = fc.record({
  amount: fc.integer({ min: 1, max: 200_000 }),
  mode: fc.constantFrom("minimum" as const, "custom" as const, "none" as const),
  annual: fc.integer({ min: 1, max: 100_000 }),
  birthYear: fc.integer({ min: 1930, max: 2000 }),
  withdrawalYear: fc.integer({ min: 2026, max: 2035 }),
});

function account(): Account {
  return {
    id: "rrsp",
    owner: "person_1",
    name: "RRSP",
    vehicle: "VEQT",
    type: "RRSP",
    startBalance: 1_000_000,
    monthlyContribution: 0,
    annualReturn: 0,
  };
}

function scenario(
  amount: number,
  mode: "minimum" | "custom" | "none",
  annual: number,
  birthYear: number,
  withdrawalYear: number,
): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: `${birthYear}-06-15`,
    province: "ON",
    lifJurisdiction: "ON",
  });
  return {
    ...base,
    accounts: [account()],
    homePurchases: [
      {
        id: "h1",
        date: `${withdrawalYear}-06`,
        program: "HBP",
        account: "rrsp",
        amount,
        repayment:
          mode === "custom"
            ? { mode, annualAmount: annual }
            : { mode },
      },
    ],
  };
}

describe("home-purchase property invariants", () => {
  it("recovers the HBP withdrawal exactly through repayments and income", () => {
    runProperty(
      fc.property(homeCase, (testCase) => {
        const model = buildHomeModel(
          scenario(
            testCase.amount,
            testCase.mode,
            testCase.annual,
            testCase.birthYear,
            testCase.withdrawalYear,
          ),
          TODAY,
        );
        const participation = model.hbp.participations[0];
        if (!participation) throw new Error("missing participation");

        let recovered = 0;
        let previousEnd = participation.totalWithdrawn;
        participation.rows.forEach((row) => {
          if (
            row.required < -1e-9 ||
            row.designated < -1e-9 ||
            row.shortfall < -1e-9 ||
            row.balanceStart < -1e-9 ||
            row.balanceEnd < -1e-9
          ) {
            throw new Error("negative or non-finite HBP schedule value");
          }
          assertClose(
            row.balanceStart - row.balanceEnd,
            row.designated + row.shortfall,
            "row recovery",
          );
          assertClose(row.balanceStart, previousEnd, "row continuity");
          previousEnd = row.balanceEnd;
          recovered += row.designated + row.shortfall;
        });

        assertClose(recovered, participation.totalWithdrawn, "total recovery");
        assertClose(participation.endingBalance, 0, "ending balance");
        assertClose(
          participation.totalDesignated + participation.totalShortfall,
          participation.totalWithdrawn,
          "aggregate recovery",
        );

        const paid = [...model.paymentsByYear.values()].reduce(
          (sum, value) => sum + value,
          0,
        );
        assertClose(paid, participation.totalDesignated, "cash repayments");

        const contributed = [...model.contributionsByYear.values()].reduce(
          (sum, row) => sum + (row["rrsp"] ?? 0),
          0,
        );
        assertClose(
          contributed,
          participation.totalDesignated,
          "RRSP contributions",
        );

        const taxable = [...model.taxableIncomeByYear.values()].reduce(
          (sum, value) => sum + value,
          0,
        );
        assertClose(
          taxable,
          participation.totalShortfall,
          "taxable shortfalls",
        );
      }),
    );
  });

  it("moves direct transfers without changing total portfolio value", () => {
    runProperty(
      fc.property(
        fc.integer({ min: 0, max: 100_000 }),
        fc.integer({ min: 0, max: 100_000 }),
        (fhsaBalance, rrspBalance) => {
          const base = createEmptyScenario({
            updatedAt: "2026-12-03T15:04:05-05:00",
            birthDate: "1980-06-15",
            province: "ON",
            lifJurisdiction: "ON",
          });
          const amount = Math.min(fhsaBalance, 50_000);
          const scenario: Scenario = {
            ...base,
            accounts: [
              {
                id: "fhsa",
                owner: "person_1",
                name: "FHSA",
                type: "FHSA",
                startBalance: fhsaBalance,
                monthlyContribution: 0,
                annualReturn: 0,
                openedOn: "2024-05",
              },
              {
                id: "rrsp",
                owner: "person_1",
                name: "RRSP",
                type: "RRSP",
                startBalance: rrspBalance,
                monthlyContribution: 0,
                annualReturn: 0,
              },
            ],
            transfers:
              amount === 0
                ? []
                : [
                    {
                      id: "t1",
                      date: "2026-06-01",
                      fromAccount: "fhsa",
                      toAccount: "rrsp",
                      amount,
                    },
                  ],
          };
          const model = buildHomeModel(scenario, TODAY);
          if (amount === 0) return;

          const flow = model.flowsByYm["2026-06"];
          assertClose(flow?.["fhsa"] ?? 0, -amount, "FHSA outflow");
          assertClose(flow?.["rrsp"] ?? 0, amount, "RRSP inflow");
          assertClose(
            (flow?.["fhsa"] ?? 0) + (flow?.["rrsp"] ?? 0),
            0,
            "transfer conservation",
          );
          if (model.taxableIncomeByYear.size !== 0) {
            throw new Error("a direct transfer created taxable income");
          }
        },
      ),
    );
  });
});
