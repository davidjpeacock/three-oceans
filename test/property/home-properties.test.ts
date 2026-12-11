import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { FHSA_CONFIG } from "../../src/model/home-config";
import { buildHomeModel } from "../../src/model/home";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Scenario } from "../../src/schema/scenario";
import { account, householdScenario } from "../fixtures/scenarios";
import { assertClose, runProperty } from "./property-helpers";

const TODAY = "2026-01-15";

const homeCase = fc.record({
  amount: fc.integer({ min: 1, max: 200_000 }),
  mode: fc.constantFrom("minimum" as const, "custom" as const, "none" as const),
  annual: fc.integer({ min: 1, max: 100_000 }),
  birthYear: fc.integer({ min: 1930, max: 2000 }),
  withdrawalYear: fc.integer({ min: 2026, max: 2035 }),
});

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
    accounts: [
      account("rrsp", "RRSP", {
        name: "RRSP",
        startBalance: 1_000_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0,
      }),
    ],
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
                contributionAmount: 0,
                contributionFrequency: "Monthly",
                annualReturn: 0,
                openedOn: "2024-05",
              },
              {
                id: "rrsp",
                owner: "person_1",
                name: "RRSP",
                type: "RRSP",
                startBalance: rrspBalance,
                contributionAmount: 0,
                contributionFrequency: "Monthly",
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

  it("takes the earliest FHSA deadline trigger", () => {
    const fhsaCase = fc.record({
      birthYear: fc.integer({ min: 1955, max: 2000 }),
      openedOn: fc.constantFrom(
        "2023-04",
        "2024-05",
        "2025-01",
        "2026-06",
      ),
      withdrawalYear: fc.option(fc.integer({ min: 2026, max: 2060 }), {
        nil: undefined,
      }),
      amount: fc.double({
        min: 1,
        max: 40_000,
        noNaN: true,
        noDefaultInfinity: true,
      }),
    });

    runProperty(
      fc.property(fhsaCase, (input) => {
        const openedYear = Number(input.openedOn.slice(0, 4));
        const withdrawalYear =
          input.withdrawalYear === undefined
            ? undefined
            : Math.max(openedYear, input.withdrawalYear);
        const base = createEmptyScenario({
          updatedAt: "2026-12-03T15:04:05-05:00",
          birthDate: `${input.birthYear}-06-15`,
          province: "ON",
          lifJurisdiction: "ON",
        });
        const model = buildHomeModel(
          {
            ...base,
            accounts: [
              account("fhsa", "FHSA", {
                startBalance: 100_000,
                openedOn: input.openedOn,
              }),
            ],
            homePurchases:
              withdrawalYear === undefined
                ? []
                : [
                    {
                      id: "f1",
                      date: `${withdrawalYear}-06-01`,
                      program: "FHSA",
                      account: "fhsa",
                      amount: input.amount,
                    },
                  ],
          },
          TODAY,
        );
        const deadline = model.fhsa.deadlines[0];
        if (!deadline) throw new Error("missing FHSA deadline");
        const candidates: Array<{
          year: number;
          reason: "age-71" | "fifteen-years" | "first-withdrawal";
        }> = [
          { year: input.birthYear + 71, reason: "age-71" },
          {
            year: openedYear + FHSA_CONFIG.maxParticipationYears,
            reason: "fifteen-years",
          },
        ];
        if (withdrawalYear !== undefined) {
          candidates.push({
            year: withdrawalYear + 1,
            reason: "first-withdrawal",
          });
        }
        const expected = candidates.reduce((first, candidate) =>
          first.year <= candidate.year ? first : candidate,
        );
        expect(deadline.deadlineYear).toBe(expected.year);
        expect(deadline.reason).toBe(expected.reason);
        if (
          withdrawalYear !== undefined &&
          withdrawalYear > expected.year
        ) {
          expect(
            model.problems.some(
              (problem) => problem.code === "fhsaAfterWithdrawal",
            ),
          ).toBe(true);
        }
      }),
    );
  });

  it("uses the account owner's age for a partner-owned FHSA", () => {
    const scenario = householdScenario({
      birthDate: "1970-06-15",
      planStartAge: 65,
      planEndAge: 92,
      accounts: [
        account("fhsa", "FHSA", {
          owner: "person_2",
          startBalance: 40_000,
          openedOn: "2023-04",
        }),
      ],
      partner: {
        birthDate: "1960-06-15",
        planStartAge: 65,
        planEndAge: 90,
      },
      survivor: { spendingPercent: 0.7, cppSurvivorPercent: 0.6 },
    });
    const model = buildHomeModel(scenario, TODAY);
    const deadline = model.fhsa.deadlines[0];
    if (!deadline) throw new Error("missing FHSA deadline");
    expect(deadline.ownerId).toBe("person_2");
    expect(deadline.deadlineYear).toBe(2031);
    expect(deadline.reason).toBe("age-71");
  });

  it("keeps one HBP balance and FHSA deadline per owner", () => {
    const scenario = householdScenario({
      birthDate: "1970-06-15",
      planStartAge: 65,
      planEndAge: 92,
      accounts: [
        account("p1_rrsp", "RRSP", {
          owner: "person_1",
          startBalance: 100_000,
        }),
        account("p2_rrsp", "RRSP", {
          owner: "person_2",
          startBalance: 100_000,
        }),
        account("p1_fhsa", "FHSA", {
          owner: "person_1",
          startBalance: 20_000,
          openedOn: "2023-04",
        }),
        account("p2_fhsa", "FHSA", {
          owner: "person_2",
          startBalance: 20_000,
          openedOn: "2024-05",
        }),
      ],
      partner: {
        birthDate: "1960-06-15",
        planStartAge: 65,
        planEndAge: 90,
      },
      survivor: { spendingPercent: 0.7, cppSurvivorPercent: 0.6 },
      homePurchases: [
        {
          id: "h1",
          date: "2026-06-01",
          program: "HBP",
          account: "p1_rrsp",
          amount: 10_000,
          repayment: { mode: "minimum" },
        },
        {
          id: "h2",
          date: "2026-06-01",
          program: "HBP",
          account: "p2_rrsp",
          amount: 10_000,
          repayment: { mode: "minimum" },
        },
      ],
    });
    const model = buildHomeModel(scenario, TODAY);
    expect(
      model.hbp.participations.map((entry) => entry.ownerId).sort(),
    ).toEqual(["person_1", "person_2"]);
    expect(
      model.fhsa.deadlines.map((entry) => entry.ownerId).sort(),
    ).toEqual(["person_1", "person_2"]);
  });

  it("uses the account owner's age for a partner-owned HBP", () => {
    const scenario = householdScenario({
      birthDate: "1970-06-15",
      planStartAge: 65,
      planEndAge: 92,
      accounts: [
        account("partner_rrsp", "RRSP", {
          owner: "person_2",
          startBalance: 100_000,
        }),
      ],
      partner: {
        birthDate: "1960-06-15",
        planStartAge: 65,
        planEndAge: 90,
      },
      survivor: { spendingPercent: 0.7, cppSurvivorPercent: 0.6 },
      homePurchases: [
        {
          id: "h1",
          date: "2026-06-01",
          program: "HBP",
          account: "partner_rrsp",
          amount: 30_000,
          repayment: { mode: "minimum" },
        },
      ],
    });
    const model = buildHomeModel(scenario, TODAY);
    const participation = model.hbp.participations[0];
    if (!participation) throw new Error("missing HBP participation");
    expect(participation.ownerId).toBe("person_2");
    const firstShortfall = participation.rows.find(
      (row) => row.shortfall > 0.005,
    );
    expect(firstShortfall?.year).toBe(2031);
  });
});
