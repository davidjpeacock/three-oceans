import { describe, expect, it } from "vitest";

import { buildCapacityReport } from "../../src/model/capacity";
import { buildDrawdown } from "../../src/model/drawdown";
import { FHSA_CONFIG, hbpRepaymentStartYear } from "../../src/model/home-config";
import { buildHomeModel, validateHomeModel } from "../../src/model/home";
import {
  buildProjection,
  NO_PROJECTION_ROLLOVER,
} from "../../src/model/projection";
import { createEmptyScenario } from "../../src/schema/defaults";
import type {
  Account,
  Scenario,
  ScenarioHomePurchase,
  ScenarioTransfer,
} from "../../src/schema/scenario";

const TODAY = "2026-01-15";

function account(
  id: string,
  type: Account["type"],
  startBalance: number,
  overrides: Record<string, unknown> = {},
): Account {
  const base: Record<string, unknown> = {
    id,
    name: `Account ${id}`,
    vehicle: "VEQT",
    startBalance,
    contributionAmount: 0,
    contributionFrequency: "Monthly",
    annualReturn: 0,
    type,
    ...overrides,
  };
  if (type === "TFSA" && base["retirement"] === undefined) {
    base["retirement"] = true;
  }
  return base as Account;
}

function scenario(options: {
  accounts?: Account[];
  homePurchases?: ScenarioHomePurchase[];
  transfers?: ScenarioTransfer[];
  birthDate?: string;
  planStartAge?: number;
} = {}): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: options.birthDate ?? "1980-06-15",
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
          planStartAge: options.planStartAge ?? 65,
        },
      ],
    },
    accounts: options.accounts ?? [],
    homePurchases: options.homePurchases ?? [],
    transfers: options.transfers ?? [],
  };
}

function hbp(
  id: string,
  date: string,
  accountId: string,
  amount: number,
  mode: "minimum" | "custom" | "none" = "minimum",
  annualAmount?: number,
): ScenarioHomePurchase {
  return {
    id,
    date,
    program: "HBP",
    account: accountId,
    amount,
    repayment:
      mode === "custom"
        ? { mode, annualAmount: annualAmount ?? amount }
        : { mode },
  };
}

function fhsa(
  id: string,
  date: string,
  accountId: string,
  amount: number,
): ScenarioHomePurchase {
  return {
    id,
    date,
    program: "FHSA",
    account: accountId,
    amount,
  };
}

describe("HBP repayment schedule", () => {
  it("starts in the fifth year after a 2022–2028 first withdrawal", () => {
    expect(hbpRepaymentStartYear(2026)).toBe(2031);
    expect(hbpRepaymentStartYear(2028)).toBe(2033);
    expect(hbpRepaymentStartYear(2021)).toBe(2023);
    expect(hbpRepaymentStartYear(2029)).toBe(2031);
  });

  it("repays a 2026 $60,000 withdrawal at $4,000 a year for 15 years", () => {
    const model = buildHomeModel(
      scenario({
        accounts: [account("rrsp", "RRSP", 100_000)],
        homePurchases: [hbp("h1", "2026-06", "rrsp", 60_000)],
      }),
      TODAY,
    );
    const participation = model.hbp.participations[0];
    if (!participation) throw new Error("missing HBP participation");

    expect(participation.startYear).toBe(2031);
    expect(participation.rows).toHaveLength(15);
    expect(participation.rows[0]?.required).toBeCloseTo(4_000, 6);
    expect(participation.rows[0]?.designated).toBeCloseTo(4_000, 6);
    expect(participation.rows[0]?.shortfall).toBe(0);
    expect(participation.endingBalance).toBeCloseTo(0, 6);
    expect(participation.totalDesignated).toBeCloseTo(60_000, 6);
    expect(participation.totalShortfall).toBe(0);
    expect(model.paymentsByYear.get(2031)).toBeCloseTo(4_000, 6);
    expect(model.contributionsByYear.get(2031)?.["rrsp"]).toBeCloseTo(
      4_000,
      6,
    );
    expect(
      model.hbpContributionsByYm["2031-01"]?.["rrsp"],
    ).toBeCloseTo(4_000, 6);
  });

  it("adds the full minimum as income when the user repays nothing", () => {
    const model = buildHomeModel(
      scenario({
        accounts: [account("rrsp", "RRSP", 100_000)],
        homePurchases: [hbp("h1", "2026-06", "rrsp", 60_000, "none")],
      }),
      TODAY,
    );
    const participation = model.hbp.participations[0];
    if (!participation) throw new Error("missing HBP participation");

    expect(participation.rows[0]?.designated).toBe(0);
    expect(participation.rows[0]?.shortfall).toBeCloseTo(4_000, 6);
    expect(participation.totalDesignated).toBe(0);
    expect(participation.totalShortfall).toBeCloseTo(60_000, 6);
    expect(participation.endingBalance).toBeCloseTo(0, 6);
    expect(model.taxableIncomeByYear.get(2031)).toBeCloseTo(4_000, 6);
    expect(model.paymentsByYear.get(2031) ?? 0).toBe(0);
  });

  it("recalculates the minimum after a larger custom repayment", () => {
    const model = buildHomeModel(
      scenario({
        accounts: [account("rrsp", "RRSP", 100_000)],
        homePurchases: [
          hbp("h1", "2026-06", "rrsp", 60_000, "custom", 10_000),
        ],
      }),
      TODAY,
    );
    const participation = model.hbp.participations[0];
    if (!participation) throw new Error("missing HBP participation");

    expect(participation.rows[0]?.designated).toBe(10_000);
    expect(participation.rows[1]?.required).toBeCloseTo(50_000 / 14, 6);
    expect(participation.rows[1]?.balanceStart).toBeCloseTo(50_000, 6);
    expect(participation.endingBalance).toBeCloseTo(0, 6);
  });

  it("uses the second-year start for a pre-2022 withdrawal", () => {
    const model = buildHomeModel(
      scenario({
        accounts: [account("rrsp", "RRSP", 100_000)],
        homePurchases: [hbp("h1", "2021-06", "rrsp", 35_000)],
      }),
      TODAY,
    );
    const participation = model.hbp.participations[0];
    if (!participation) throw new Error("missing HBP participation");

    expect(participation.startYear).toBe(2023);
    expect(participation.rows[0]?.required).toBeCloseTo(35_000 / 15, 6);
    expect(participation.rows).toHaveLength(15);
  });

  it("spreads the balance as income instead of contributing after 71", () => {
    const model = buildHomeModel(
      scenario({
        birthDate: "1955-06-15",
        accounts: [account("rrsp", "RRSP", 100_000)],
        homePurchases: [hbp("h1", "2026-06", "rrsp", 60_000)],
      }),
      TODAY,
    );
    const participation = model.hbp.participations[0];
    if (!participation) throw new Error("missing HBP participation");

    expect(participation.rows[0]?.designated).toBe(0);
    expect(participation.rows[0]?.shortfall).toBeGreaterThan(0);
    expect(participation.totalDesignated).toBe(0);
    expect(participation.totalShortfall).toBeCloseTo(60_000, 6);
    expect(
      model.taxableIncomeByYear.get(2031) ?? 0,
    ).toBeGreaterThan(0);
  });

  it("funds the tax on the age-71 deemed amount from drawdown", () => {
    const base = scenario({
      birthDate: "1975-01-01",
      planStartAge: 60,
      accounts: [account("rrsp", "RRSP", 1_500_000, { annualReturn: 0.05 })],
      homePurchases: [hbp("h1", "2027-06-01", "rrsp", 60_000)],
    });
    const plan: Scenario = {
      ...base,
      assumptions: {
        ...base.assumptions,
        desiredAfterTaxIncome: 40_000,
        desiredIncomeUnit: "Annual",
      },
    };
    const home = buildHomeModel(plan, TODAY);
    const projection = buildProjection(
      plan,
      TODAY,
      NO_PROJECTION_ROLLOVER,
      home,
    );
    const drawdown = buildDrawdown(plan, TODAY, projection, undefined, home);

    const deemedYear = [...home.taxableIncomeByYear.keys()][0];
    if (deemedYear === undefined) throw new Error("missing deemed HBP year");
    const row = drawdown.rows.find(
      (entry) => Number(entry.values["timeline.year"]) === deemedYear,
    );
    if (!row) throw new Error("missing drawdown row");

    expect(Number(row.values["series.targetNet"] ?? 0)).toBeGreaterThan(0);
    expect(Number(row.values["summary.netIncome"] ?? 0)).toBeGreaterThanOrEqual(
      Number(row.values["series.targetNet"] ?? 0) - 0.5,
    );
    expect(buildCapacityReport(plan, TODAY)?.meetsTarget).toBe(true);
  });

  it("starts a new participation once the prior balance is zero", () => {
    const model = buildHomeModel(
      scenario({
        accounts: [account("rrsp", "RRSP", 200_000)],
        homePurchases: [
          hbp("h1", "2026-06", "rrsp", 60_000, "custom", 60_000),
          hbp("h2", "2032-06", "rrsp", 60_000),
        ],
      }),
      TODAY,
    );

    expect(model.hbp.participations).toHaveLength(2);
    expect(model.hbp.participations[0]?.startYear).toBe(2031);
    expect(model.hbp.participations[0]?.endingBalance).toBe(0);
    expect(model.hbp.participations[1]?.startYear).toBe(2034);
  });
});

describe("FHSA and transfers", () => {
  it("treats a qualifying withdrawal as tax-free with no repayment", () => {
    const model = buildHomeModel(
      scenario({
        accounts: [account("fhsa", "FHSA", 40_000, { openedOn: "2024-05" })],
        homePurchases: [fhsa("f1", "2026-06", "fhsa", 40_000)],
      }),
      TODAY,
    );

    expect(model.fhsa.withdrawals).toHaveLength(1);
    expect(model.fhsa.withdrawals[0]?.amount).toBe(40_000);
    expect(model.hbp.participations).toHaveLength(0);
    expect(model.taxableIncomeByYear.size).toBe(0);
    expect(model.paymentsByYear.size).toBe(0);
  });

  it("computes the FHSA deadline from the first qualifying withdrawal", () => {
    const model = buildHomeModel(
      scenario({
        accounts: [account("fhsa", "FHSA", 40_000, { openedOn: "2024-05" })],
        homePurchases: [fhsa("f1", "2026-06", "fhsa", 40_000)],
      }),
      TODAY,
    );

    expect(model.fhsa.deadlines[0]).toMatchObject({
      deadlineYear: 2027,
      reason: "first-withdrawal",
      openedOn: "2024-05",
    });
  });

  it("computes the earlier 15-year FHSA deadline", () => {
    const model = buildHomeModel(
      scenario({
        accounts: [
          account("fhsa", "FHSA", 10_000, { openedOn: "2024-05" }),
        ],
      }),
      TODAY,
    );

    expect(model.fhsa.deadlines[0]?.deadlineYear).toBe(
      2024 + FHSA_CONFIG.maxParticipationYears,
    );
  });

  it("moves FHSA and RRSP balances without creating income", () => {
    const model = buildHomeModel(
      scenario({
        accounts: [
          account("fhsa", "FHSA", 40_000, { openedOn: "2024-05" }),
          account("rrsp", "RRSP", 100_000),
        ],
        transfers: [
          {
            id: "t1",
            date: "2026-06-01",
            fromAccount: "fhsa",
            toAccount: "rrsp",
            amount: 40_000,
          },
        ],
      }),
      TODAY,
    );

    expect(model.transfers).toHaveLength(1);
    expect(model.flowsByYm["2026-06"]).toEqual({
      fhsa: -40_000,
      rrsp: 40_000,
    });
    expect(model.taxableIncomeByYear.size).toBe(0);
    expect(model.paymentsByYear.size).toBe(0);
  });
});

describe("projection integration", () => {
  it("applies home withdrawals and HBP repayments to the right months", () => {
    const base = scenario({
      accounts: [
        account("rrsp", "RRSP", 200_000),
        account("fhsa", "FHSA", 40_000, { openedOn: "2024-05" }),
      ],
      homePurchases: [
        hbp("h1", "2026-06", "rrsp", 60_000),
        fhsa("f1", "2026-06", "fhsa", 20_000),
      ],
    });
    const home = buildHomeModel(base, TODAY);
    const withoutHome = buildProjection(
      base,
      TODAY,
      NO_PROJECTION_ROLLOVER,
    );
    const withHome = buildProjection(
      base,
      TODAY,
      NO_PROJECTION_ROLLOVER,
      home,
    );
    const index = withHome.ymIndex.get("2026-06");
    if (index === undefined) throw new Error("missing June 2026");

    expect(
      (withHome.accountBalances.get("rrsp")?.[index] ?? 0) -
        (withoutHome.accountBalances.get("rrsp")?.[index] ?? 0),
    ).toBeCloseTo(-60_000, 6);
    expect(
      (withHome.accountBalances.get("fhsa")?.[index] ?? 0) -
        (withoutHome.accountBalances.get("fhsa")?.[index] ?? 0),
    ).toBeCloseTo(-20_000, 6);

    const repaymentIndex = withHome.ymIndex.get("2031-01");
    if (repaymentIndex === undefined) {
      throw new Error("missing January 2031");
    }
    expect(home.paymentsByYear.get(2031)).toBeCloseTo(4_000, 6);
    expect(
      (withHome.accountBalances.get("rrsp")?.[repaymentIndex] ?? 0) -
        (withoutHome.accountBalances.get("rrsp")?.[repaymentIndex] ?? 0),
    ).toBeCloseTo(-56_000, 6);
  });

  it("does not double-count an HBP repayment in the drawdown January", () => {
    const homeBase = scenario({
      accounts: [account("rrsp", "RRSP", 200_000)],
      homePurchases: [hbp("h1", "2044-06", "rrsp", 60_000)],
    });
    const eventBase: Scenario = {
      ...homeBase,
      homePurchases: [],
      events: [
        {
          id: "e1",
          date: "2044-06-01",
          amount: -60_000,
          account: "rrsp",
        },
      ],
    };
    const home = buildHomeModel(homeBase, TODAY);
    const projectedHome = buildProjection(
      homeBase,
      TODAY,
      NO_PROJECTION_ROLLOVER,
      home,
    );
    const projectedEvent = buildProjection(
      eventBase,
      TODAY,
      NO_PROJECTION_ROLLOVER,
    );
    const index = projectedHome.ymIndex.get("2046-01");
    if (index === undefined) throw new Error("missing January 2046");

    expect(home.flowsByYm["2046-01"]).toBeUndefined();
    expect(home.paymentsByYear.get(2046)).toBeCloseTo(4_000, 6);
    expect(projectedHome.accountBalances.get("rrsp")?.[index]).toBeCloseTo(
      projectedEvent.accountBalances.get("rrsp")?.[index] ?? 0,
      6,
    );
  });

  it("keeps the portfolio total unchanged for a direct transfer", () => {
    const base = scenario({
      accounts: [
        account("fhsa", "FHSA", 40_000, { openedOn: "2024-05" }),
        account("rrsp", "RRSP", 100_000),
      ],
      transfers: [
        {
          id: "t1",
          date: "2026-06-01",
          fromAccount: "fhsa",
          toAccount: "rrsp",
          amount: 40_000,
        },
      ],
    });
    const home = buildHomeModel(base, TODAY);
    const withoutHome = buildProjection(
      base,
      TODAY,
      NO_PROJECTION_ROLLOVER,
    );
    const withHome = buildProjection(
      base,
      TODAY,
      NO_PROJECTION_ROLLOVER,
      home,
    );
    const index = withHome.ymIndex.get("2026-06");
    if (index === undefined) throw new Error("missing June 2026");

    expect(
      (withHome.accountBalances.get("rrsp")?.[index] ?? 0) -
        (withoutHome.accountBalances.get("rrsp")?.[index] ?? 0),
    ).toBeCloseTo(40_000, 6);
    expect(
      (withHome.accountBalances.get("fhsa")?.[index] ?? 0) -
        (withoutHome.accountBalances.get("fhsa")?.[index] ?? 0),
    ).toBeCloseTo(-40_000, 6);
    expect(
      (withHome.months[index]?.portfolioBalance ?? 0) -
        (withoutHome.months[index]?.portfolioBalance ?? 0),
    ).toBeCloseTo(0, 6);
  });
});

describe("home validation", () => {
  it("warns when the source balance cannot cover the withdrawal", () => {
    const base = scenario({
      accounts: [account("rrsp", "RRSP", 10_000)],
      homePurchases: [hbp("h1", "2026-06", "rrsp", 60_000)],
    });
    const home = buildHomeModel(base, TODAY);
    const projection = buildProjection(
      base,
      TODAY,
      NO_PROJECTION_ROLLOVER,
    );
    const problems = validateHomeModel(base, TODAY, projection);

    expect(problems.map((problem) => problem.code)).toContain(
      "homeSourceBalance",
    );
    expect(home.problems).toEqual([]);
  });

  it("does not flag an FHSA that was withdrawn before drawdown", () => {
    const base = scenario({
      accounts: [
        account("fhsa", "FHSA", 40_000, { openedOn: "2024-05" }),
        account("rrsp", "RRSP", 100_000),
      ],
      homePurchases: [fhsa("f1", "2026-06", "fhsa", 40_000)],
    });
    const home = buildHomeModel(base, TODAY);
    const baseProjection = buildProjection(
      base,
      TODAY,
      NO_PROJECTION_ROLLOVER,
    );
    const finalProjection = buildProjection(
      base,
      TODAY,
      NO_PROJECTION_ROLLOVER,
      home,
    );
    const problems = validateHomeModel(
      base,
      TODAY,
      baseProjection,
      finalProjection,
    );

    expect(problems.map((problem) => problem.code)).not.toContain(
      "fhsaAtDrawdown",
    );
  });

  it("warns when an FHSA still has a balance at drawdown", () => {
    const base = scenario({
      accounts: [
        account("fhsa", "FHSA", 40_000, { openedOn: "2024-05" }),
        account("rrsp", "RRSP", 100_000),
      ],
    });
    const home = buildHomeModel(base, TODAY);
    const projection = buildProjection(
      base,
      TODAY,
      NO_PROJECTION_ROLLOVER,
    );
    const problems = validateHomeModel(base, TODAY, projection);

    expect(problems.map((problem) => problem.code)).toContain(
      "fhsaAtDrawdown",
    );
    expect(home.problems).toEqual([]);
  });
});
