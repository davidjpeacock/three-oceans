import { describe, expect, it } from "vitest";

import { buildProjection, projectionBalanceAt } from "../../src/model/projection";
import { createEmptyScenario } from "../../src/schema/defaults";
import type {
  Account,
  Person,
  Scenario,
} from "../../src/schema/scenario";

function account(id: string, overrides: Partial<Account> = {}): Account {
  return {
    id,
    name: `Account ${id}`,
    vehicle: "VEQT",
    startBalance: 1000,
    contributionAmount: 100,
    contributionFrequency: "Monthly",
    annualReturn: 0.12,
    type: "RRSP",
    ...overrides,
  } as Account;
}

function scenario(
  overrides: Partial<Scenario> & { you?: Partial<Person> } = {},
): Scenario {
  const { you, ...rest } = overrides;
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  return {
    ...base,
    assumptions: {
      ...base.assumptions,
      horizon: { length: 2, unit: "Months" },
    },
    accounts: [account("a_1")],
    ...rest,
    household: {
      ...base.household,
      persons: [{ ...base.household.persons[0]!, ...you }],
    },
  };
}

describe("projection engine", () => {
  it("returns an empty projection when there are no accounts", () => {
    const result = buildProjection(scenario({ accounts: [] }), "2026-01-15");
    expect(result.empty).toBe(true);
    expect(result.rows).toEqual([]);
    expect(result.scalars).toEqual({ "projection.empty": true });
    expect(result.accountBalances.size).toBe(0);
  });

  it("adds employer contributions to a DC balance and cash flow", () => {
    const result = buildProjection(
      scenario({
        accounts: [
          account("a_dc", {
            type: "DC",
            salaryFrequency: "Annual",
            startBalance: 1000,
            contributionAmount: 100,
            contributionFrequency: "Monthly",
            employerContributionAmount: 50,
            annualReturn: 0,
            conversion: "LIF",
          } as Partial<Account>),
        ],
      }),
      "2026-01-15",
    );
    const first = result.rows[0];
    expect(first?.values).toMatchObject({
      "account.a_dc.balance": 1150,
      "account.a_dc.netFlow": 150,
      "portfolio.netFlow": 150,
    });
  });

  it("keys balances and cash flows by account id", () => {
    const result = buildProjection(
      scenario({
        accounts: [account("a_1", { type: "Non-Registered" })],
        you: {
          birthDate: "2000-06-15",
          planStartAge: 50,
        },
      }),
      "2026-01-15",
    );
    const first = result.rows[0];
    expect(first?.ym).toBe("2026-02");
    expect(first?.values).toMatchObject({
      "account.a_1.balance": expect.any(Number),
      "account.a_1.netFlow": 100,
      "account.a_1.growth": expect.any(Number),
      "portfolio.balance": expect.any(Number),
      "portfolio.netFlow": 100,
      "portfolio.growth": expect.any(Number),
    });
    expect(result.accountBalances.get("a_1")).toHaveLength(2);
    expect(projectionBalanceAt(result, "a_1", "2026-02")).toBe(
      first?.values["account.a_1.balance"],
    );
  });

  it("omits a net-flow column when an account has no cash flow", () => {
    const result = buildProjection(
      scenario({
        accounts: [
          account("a_1", { contributionAmount: 0 }),
          account("a_2", { contributionAmount: 500 }),
        ],
      }),
      "2026-01-15",
    );
    const values = result.rows[0]?.values ?? {};
    expect(values).not.toHaveProperty("account.a_1.netFlow");
    expect(values).toHaveProperty("account.a_2.netFlow", 500);
  });

  it("applies lump sums in their month and floors a negative flow at zero", () => {
    const result = buildProjection(
      scenario({
        accounts: [account("a_1", { contributionAmount: 0 })],
        events: [
          { id: "e_1", date: "2026-02-01", amount: -5000, account: "a_1" },
        ],
      }),
      "2026-01-15",
    );
    const first = result.rows[0];
    expect(first?.values).toMatchObject({
      "account.a_1.balance": 0,
      "account.a_1.netFlow": -1000,
      "account.a_1.growth": 0,
    });
  });

  it("ignores a lump sum dated in the month before the projection starts", () => {
    const result = buildProjection(
      scenario({
        accounts: [account("a_1", { contributionAmount: 0, annualReturn: 0 })],
        events: [{ id: "e_1", date: "2026-01-01", amount: 5000, account: "a_1" }],
      }),
      "2026-01-15",
    );
    expect(result.rows[0]?.values["account.a_1.balance"]).toBe(1000);
    expect(result.rows[0]?.values["account.a_1.netFlow"]).toBe(0);
  });

  it("extends the projection to the drawdown opening month", () => {
    const result = buildProjection(
      scenario({
        you: {
          birthDate: "1970-06-15",
          planStartAge: 65,
        },
        assumptions: {
          ...scenario().assumptions,
          horizon: { length: 1, unit: "Months" },
        },
      }),
      "2026-01-15",
    );
    expect(result.firstDrawdownYear).toBe(2036);
    expect(result.monthsToDrawdown).toBe(119);
    expect(result.totalMonths).toBe(120);
    expect(result.matchingJanIndex).toBe(119);
    expect(result.openingBalances.a_1).toBe(
      result.months[119]?.balances.a_1,
    );
  });

  it("opens a retired plan at today's balances without accumulation months", () => {
    const result = buildProjection(
      scenario({
        accounts: [account("a_1", { contributionAmount: 500 })],
        you: { birthDate: "1970-06-15", planStartAge: 50 },
        assumptions: {
          ...scenario().assumptions,
          horizon: { length: 3, unit: "Months" },
        },
      }),
      "2026-01-15",
    );
    expect(result.retired).toBe(true);
    expect(result.months).toEqual([]);
    expect(result.rows).toEqual([]);
    expect(result.totalMonths).toBe(0);
    expect(result.monthsToDrawdown).toBe(0);
    expect(result.matchingJanIndex).toBe(-1);
    expect(result.firstDrawdownYear).toBe(2027);
    expect(result.openingBalanceSource).toBe("today");
    expect(result.openingBalances.a_1).toBe(1000);
    expect(result.accountBalances.get("a_1")).toEqual([]);
  });

  it("uses the last projected month when a projection-only horizon ends before the plan start", () => {
    const result = buildProjection(
      scenario({
        accounts: [
          account("a_1", {
            type: "Non-Registered",
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            annualReturn: 0,
          }),
        ],
        you: { birthDate: "1970-06-15", planStartAge: 65 },
        assumptions: {
          ...scenario().assumptions,
          horizon: { length: 3, unit: "Months" },
        },
      }),
      "2026-01-15",
    );
    expect(result.retired).toBe(false);
    expect(result.months).toHaveLength(3);
    expect(result.matchingJanIndex).toBe(-1);
    expect(result.openingBalanceSource).toBe("horizon-end");
    expect(result.openingBalances.a_1).toBe(1000);
    expect(result.openingBalances.a_1).toBe(
      result.months[result.months.length - 1]?.balances.a_1,
    );
  });

  it("requires a valid today value", () => {
    expect(() => buildProjection(scenario(), "not-a-date")).toThrow();
  });
});
