import { describe, expect, it } from "vitest";

import { buildHomeModel } from "../../src/model/home";
import {
  FHSA_CONFIG,
  HBP_CONFIG,
  hbpRepaymentStartYear,
} from "../../src/model/home-config";
import { baseScenario, account, TODAY } from "../fixtures/scenarios";
import { assertProofClose } from "./tolerance";

function hbpScenario(
  withdrawalYear: number,
  amount: number,
  mode: "minimum" | "custom" | "none",
  annualAmount?: number,
  birthYear = 1980,
) {
  return baseScenario({
    birthDate: `${birthYear}-06-15`,
    accounts: [
      account("a_rrsp", "RRSP", {
        startBalance: 1_000_000,
        annualReturn: 0,
      }),
    ],
    homePurchases: [
      {
        id: "h_1",
        date: `${withdrawalYear}-06`,
        program: "HBP",
        account: "a_rrsp",
        amount,
        repayment:
          mode === "custom"
            ? { mode, annualAmount: annualAmount ?? amount }
            : { mode },
      },
    ],
  });
}

function yearsRemaining(startYear: number, year: number): number {
  return startYear + HBP_CONFIG.repaymentYears - 1 - year + 1;
}

describe("home proof: HBP start year", () => {
  it("matches the statutory offset across the full year domain", () => {
    for (let year = 2010; year <= 2040; year += 1) {
      const expected =
        year >= HBP_CONFIG.reliefFirstYear &&
        year <= HBP_CONFIG.reliefLastYear
          ? year + HBP_CONFIG.reliefStartOffset
          : year + HBP_CONFIG.standardStartOffset;
      expect(hbpRepaymentStartYear(year)).toBe(expected);
    }
  });
});

describe("home proof: repayment recurrence", () => {
  it("satisfies the minimum, custom, and none recurrence for every row", () => {
    const cases: Array<{
      mode: "minimum" | "custom" | "none";
      annual?: number;
    }> = [
      { mode: "minimum" },
      { mode: "custom", annual: 1_000 },
      { mode: "custom", annual: 10_000 },
      { mode: "none" },
    ];

    for (const testCase of cases) {
      const model = buildHomeModel(
        hbpScenario(2026, 60_000, testCase.mode, testCase.annual),
        TODAY,
      );
      const participation = model.hbp.participations[0];
      if (!participation) throw new Error("missing participation");
      const startYear = 2026 + HBP_CONFIG.reliefStartOffset;
      expect(participation.startYear).toBe(startYear);

      let previousEnd = 60_000;
      participation.rows.forEach((row) => {
        assertProofClose(row.balanceStart, previousEnd, "row continuity");
        assertProofClose(
          row.required,
          row.balanceStart / yearsRemaining(startYear, row.year),
          "minimum formula",
        );

        const expectedDesignated =
          testCase.mode === "none"
            ? 0
            : testCase.mode === "minimum"
              ? row.required
              : Math.min(testCase.annual ?? 0, row.balanceStart);
        assertProofClose(row.designated, expectedDesignated, "designated");
        assertProofClose(
          row.shortfall,
          Math.max(0, row.required - row.designated),
          "shortfall",
        );
        assertProofClose(
          row.balanceStart - row.balanceEnd,
          row.designated + row.shortfall,
          "balance reduction",
        );
        previousEnd = row.balanceEnd;
      });

      assertProofClose(participation.endingBalance, 0, "ending balance");
      assertProofClose(
        participation.totalDesignated + participation.totalShortfall,
        participation.totalWithdrawn,
        "full recovery",
      );
    }
  });
});

describe("home proof: FHSA deadline", () => {
  it("is the earliest of the 15-year, age-71, and first-withdrawal triggers", () => {
    const model = buildHomeModel(
      baseScenario({
        birthDate: "1958-06-15",
        accounts: [
          account("a_fhsa", "FHSA", {
            startBalance: 40_000,
            openedOn: "2024-05",
          }),
        ],
        homePurchases: [
          {
            id: "f_1",
            date: "2026-06-01",
            program: "FHSA",
            account: "a_fhsa",
            amount: 40_000,
          },
        ],
      }),
      TODAY,
    );
    const deadline = model.fhsa.deadlines[0];
    if (!deadline) throw new Error("missing FHSA deadline");

    expect(deadline.deadlineYear).toBe(
      Math.min(
        2024 + FHSA_CONFIG.maxParticipationYears,
        1958 + FHSA_CONFIG.maxAge,
        2026 + FHSA_CONFIG.closeYearsAfterFirstWithdrawal,
      ),
    );
    expect(deadline.reason).toBe("first-withdrawal");
  });
});

describe("home proof: transfer conservation", () => {
  it("keeps the portfolio total unchanged and creates no income", () => {
    const model = buildHomeModel(
      baseScenario({
        accounts: [
          account("a_fhsa", "FHSA", {
            startBalance: 40_000,
            openedOn: "2024-05",
          }),
          account("a_rrsp", "RRSP", { startBalance: 100_000 }),
        ],
        transfers: [
          {
            id: "t_1",
            date: "2027-06-01",
            fromAccount: "a_fhsa",
            toAccount: "a_rrsp",
            amount: 25_000,
          },
        ],
      }),
      TODAY,
    );
    const flow = model.flowsByYm["2027-06"];
    assertProofClose(flow?.["a_fhsa"] ?? 0, -25_000, "FHSA outflow");
    assertProofClose(flow?.["a_rrsp"] ?? 0, 25_000, "RRSP inflow");
    assertProofClose(
      (flow?.["a_fhsa"] ?? 0) + (flow?.["a_rrsp"] ?? 0),
      0,
      "transfer conservation",
    );
    expect(model.taxableIncomeByYear.size).toBe(0);
  });
});
