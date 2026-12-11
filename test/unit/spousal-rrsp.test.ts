import { describe, expect, it } from "vitest";

import {
  buildProjection,
  type ProjectionHomePlan,
  type ProjectionRolloverPlan,
} from "../../src/model/projection";
import {
  attributionWindow,
  consumeContribution,
  contributionRoom,
  spousalContributor,
} from "../../src/model/spousal";
import { monthsBetween, yearMonth } from "../../src/model/dates";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Account, Scenario } from "../../src/schema/scenario";

const TODAY = "2026-01-15";
const OWNER = "person_1";
const CONTRIBUTOR = "person_2";

function account(
  overrides: Partial<Extract<Account, { type: "RRSP" }>> = {},
): Account {
  return {
    id: "a_1",
    owner: OWNER,
    contributor: CONTRIBUTOR,
    name: "Spousal RRSP",
    vehicle: "VEQT",
    type: "RRSP",
    startBalance: 100_000,
    contributionAmount: 100,
    contributionFrequency: "Monthly",
    annualReturn: 0.05,
    ...overrides,
  };
}

function scenario(
  overrides: {
    accounts?: Account[];
    events?: Scenario["events"];
  } = {},
): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  const first = base.household.persons[0]!;
  return {
    ...base,
    household: {
      ...base.household,
      survivor: {
        spendingPercent: 0.7,
        cppSurvivorPercent: 0.6,
      },
      persons: [
        {
          ...first,
          birthDate: "1970-06-15",
          planStartAge: 65,
          planEndAge: 95,
        },
        {
          ...first,
          id: CONTRIBUTOR,
          birthDate: "1970-06-15",
          planStartAge: 70,
          planEndAge: 95,
        },
      ],
    },
    assumptions: {
      ...base.assumptions,
      horizon: { length: 25, unit: "Years" },
      inflationRate: 0,
      desiredAfterTaxIncome: 0,
      desiredIncomeUnit: "Annual",
    },
    accounts: overrides.accounts ?? [account()],
    events: overrides.events ?? [],
  };
}

function yearTotal(
  projection: ReturnType<typeof buildProjection>,
  accountId: string,
  year: number,
): number {
  return projection.contributionsByAccountYear.get(accountId)?.get(year) ?? 0;
}

function total(
  projection: ReturnType<typeof buildProjection>,
  accountId: string,
): number {
  return [
    ...(projection.contributionsByAccountYear.get(accountId)?.values() ?? []),
  ].reduce((sum, amount) => sum + amount, 0);
}

describe("spousal contribution ledger", () => {
  it("records monthly contributions until the annuitant's plan start", () => {
    const projection = buildProjection(scenario(), TODAY);
    const expectedMonths =
      monthsBetween(yearMonth(2026, 2), yearMonth(2036, 1)) + 1;

    expect(yearTotal(projection, "a_1", 2026)).toBe(11 * 100);
    expect(yearTotal(projection, "a_1", 2035)).toBe(12 * 100);
    expect(yearTotal(projection, "a_1", 2036)).toBe(100);
    expect(yearTotal(projection, "a_1", 2037)).toBe(0);
    expect(total(projection, "a_1")).toBe(expectedMonths * 100);
  });

  it("adds positive dated amounts and ignores withdrawals", () => {
    const withFlows = scenario({
      events: [
        {
          id: "e_1",
          date: "2027-06-15",
          amount: 5_000,
          account: "a_1",
        },
        {
          id: "e_2",
          date: "2028-06-15",
          amount: -2_000,
          account: "a_1",
        },
        {
          id: "e_3",
          date: "2037-06-15",
          amount: 5_000,
          account: "a_1",
        },
      ],
    });
    const projection = buildProjection(withFlows, TODAY);

    expect(yearTotal(projection, "a_1", 2027)).toBe(1_200 + 5_000);
    expect(yearTotal(projection, "a_1", 2028)).toBe(1_200);
    expect(yearTotal(projection, "a_1", 2037)).toBe(0);
  });

  it("adds debt-rollover allocations", () => {
    const rollover: ProjectionRolloverPlan = {
      hasAnyRollover: true,
      allocationsByYm: { "2027-03": { a_1: 2_500 } },
      receivesRollover: new Set(["a_1"]),
    };
    const projection = buildProjection(scenario(), TODAY, rollover);

    expect(yearTotal(projection, "a_1", 2027)).toBe(1_200 + 2_500);
  });

  it("adds HBP repayments when the repayment flow is applied", () => {
    const home: ProjectionHomePlan = {
      flowsByYm: { "2027-01": { a_1: 1_000 } },
      accounts: new Set(["a_1"]),
      hbpContributionsByYm: { "2027-01": { a_1: 1_000 } },
    };
    const projection = buildProjection(scenario(), TODAY, undefined, home);

    expect(yearTotal(projection, "a_1", 2027)).toBe(1_200 + 1_000);
  });

  it("does not change balances or growth", () => {
    const withContributor = buildProjection(scenario(), TODAY);
    const personal = buildProjection(
      scenario({ accounts: [account({ contributor: OWNER })] }),
      TODAY,
    );

    expect(withContributor.accountBalances.get("a_1")).toEqual(
      personal.accountBalances.get("a_1"),
    );
  });

  it("resolves an absent contributor to the owner", () => {
    const personal = account({ contributor: undefined });
    expect(spousalContributor(personal)).toBe(OWNER);
    expect(
      spousalContributor({
        id: "a_2",
        owner: OWNER,
        name: "RRIF",
        type: "RRIF",
        startBalance: 1_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.05,
      }),
    ).toBeNull();
  });
});

describe("spousal attribution window", () => {
  it("uses the withdrawal year and the two preceding years", () => {
    expect(attributionWindow(2030)).toEqual([2028, 2029, 2030]);
    const history = new Map([
      [2026, 1_000],
      [2027, 2_000],
      [2028, 3_000],
      [2029, 4_000],
      [2030, 5_000],
    ]);
    expect(contributionRoom(history, 2030)).toBe(12_000);
  });

  it("consumes the oldest eligible contribution first", () => {
    const history = new Map([
      [2024, 100],
      [2025, 100],
      [2026, 100],
    ]);

    expect(consumeContribution(history, 2026, 150)).toBe(150);
    expect(history.get(2024)).toBe(0);
    expect(history.get(2025)).toBe(50);
    expect(history.get(2026)).toBe(100);
    expect(contributionRoom(history, 2026)).toBe(150);
    expect(contributionRoom(history, 2027)).toBe(150);
    expect(contributionRoom(history, 2028)).toBe(100);
  });

  it("caps attribution at the remaining window and leaves the rest", () => {
    const history = new Map([
      [2025, 100],
      [2026, 50],
    ]);
    expect(consumeContribution(history, 2026, 500)).toBe(150);
    expect(consumeContribution(history, 2026, 50)).toBe(0);
  });
});
