import { describe, expect, it } from "vitest";

import {
  buildProjection,
  projectionBasisAt,
} from "../../src/model/projection";
import {
  TODAY,
  account,
  baseScenario,
  event,
} from "../fixtures/scenarios";

describe("RDSP projection foundation", () => {
  it("adds contributions to basis but grants, bonds, and growth do not", () => {
    const scenario = baseScenario({
      birthDate: "1980-06-15",
      accounts: [
        account("a_rdsp", "RDSP", {
          startBalance: 10_000,
          startingContributionBasis: 6_000,
          contributionAmount: 100,
          contributionFrequency: "Monthly",
          annualGrantAmount: 1_200,
          annualBondAmount: 600,
          annualReturn: 0,
        }),
      ],
    });
    scenario.assumptions.horizon = { length: 2, unit: "Months" };

    const projection = buildProjection(scenario, TODAY);
    expect(projection.rows[0]?.values).toMatchObject({
      "account.a_rdsp.balance": 10_250,
      "account.a_rdsp.netFlow": 250,
    });
    expect(projection.rows[1]?.values).toMatchObject({
      "account.a_rdsp.balance": 10_500,
      "account.a_rdsp.netFlow": 250,
    });
    expect(
      projection.accountBasisBalances.get("a_rdsp")?.slice(0, 2),
    ).toEqual([6_100, 6_200]);
    expect(projectionBasisAt(projection, "a_rdsp", "2026-02")).toBe(6_100);
    expect(projection.openingBasisBalances.a_rdsp).toBeGreaterThan(6_200);
  });

  it("adds positive dated amounts to basis and reduces basis pro-rata on withdrawal", () => {
    const scenario = baseScenario({
      accounts: [
        account("a_rdsp", "RDSP", {
          startBalance: 10_000,
          startingContributionBasis: 6_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
      ],
      events: [
        event("e_add", "2026-02-15", 1_000, "a_rdsp"),
        event("e_take", "2026-03-15", -3_000, "a_rdsp"),
      ],
    });
    scenario.assumptions.horizon = { length: 2, unit: "Months" };

    const projection = buildProjection(scenario, TODAY);
    expect(projection.rows[0]?.values["account.a_rdsp.balance"]).toBe(11_000);
    expect(projection.rows[1]?.values["account.a_rdsp.balance"]).toBe(8_000);
    expect(projection.accountBasisBalances.get("a_rdsp")?.[0]).toBe(7_000);
    expect(projection.accountBasisBalances.get("a_rdsp")?.[1]).toBeCloseTo(
      7_000 * (8_000 / 11_000),
      8,
    );
  });

  it("stops grants and bonds after the year the owner turns 49", () => {
    const scenario = baseScenario({
      birthDate: "1977-06-15",
      accounts: [
        account("a_rdsp", "RDSP", {
          startBalance: 10_000,
          startingContributionBasis: 10_000,
          contributionAmount: 0,
          annualGrantAmount: 1_200,
          annualBondAmount: 1_200,
          annualReturn: 0,
        }),
      ],
    });
    scenario.assumptions.horizon = { length: 14, unit: "Months" };

    const projection = buildProjection(scenario, TODAY);
    const december = projection.rows.find((row) => row.ym === "2026-12");
    const january = projection.rows.find((row) => row.ym === "2027-01");
    expect(december?.values["account.a_rdsp.netFlow"]).toBe(200);
    expect(january?.values["account.a_rdsp.netFlow"]).toBe(0);
    expect(projection.accountBasisBalances.get("a_rdsp")?.at(-1)).toBe(10_000);
  });

  it("stops RDSP contributions after the year the owner turns 59", () => {
    const scenario = baseScenario({
      birthDate: "1967-06-15",
      accounts: [
        account("a_rdsp", "RDSP", {
          startBalance: 10_000,
          startingContributionBasis: 10_000,
          contributionAmount: 100,
          contributionFrequency: "Monthly",
          annualReturn: 0,
        }),
      ],
    });
    scenario.assumptions.horizon = { length: 14, unit: "Months" };

    const projection = buildProjection(scenario, TODAY);
    const december = projection.rows.find((row) => row.ym === "2026-12");
    const january = projection.rows.find((row) => row.ym === "2027-01");
    expect(december?.values["account.a_rdsp.netFlow"]).toBe(100);
    expect(january?.values["account.a_rdsp.netFlow"]).toBe(0);
    expect(projection.accountBasisBalances.get("a_rdsp")?.at(-1)).toBe(11_100);
  });
});
