import { describe, expect, it } from "vitest";

import { accountContributionFlows } from "../../src/model/contributions";
import {
  buildProjection,
  type ProjectionResult,
} from "../../src/model/projection";
import {
  account,
  baseScenario,
  householdScenario,
  TODAY,
} from "../fixtures/scenarios";

function flow(
  projection: ProjectionResult,
  ym: string,
  accountId: string,
): number {
  const index = projection.ymIndex.get(ym);
  if (index === undefined) {
    throw new Error(`missing projection month ${ym}`);
  }
  return projection.months[index]?.netFlows[accountId] ?? 0;
}

describe("contribution eligibility", () => {
  it("gives RRIF, LIRA, and LIF accounts no regular contribution flow", () => {
    for (const type of ["RRIF", "LIRA", "LIF"] as const) {
      expect(
        accountContributionFlows(account(`a_${type.toLowerCase()}`, type)),
      ).toEqual({
        employeeMonthly: 0,
        employerMonthly: 0,
        employerAnnualCap: null,
      });
    }
  });

  it("stops an RRSP after December of the conversion year", () => {
    const projection = buildProjection(
      baseScenario({
        birthDate: "1955-06-15",
        planStartAge: 75,
        rrspConversionAge: 71,
        horizon: { length: 10, unit: "Years" },
        accounts: [
          account("a_1", "RRSP", {
            startBalance: 0,
            contributionAmount: 100,
            contributionFrequency: "Monthly",
            annualReturn: 0,
          }),
        ],
      }),
      TODAY,
    );

    expect(flow(projection, "2026-02", "a_1")).toBe(100);
    expect(flow(projection, "2026-12", "a_1")).toBe(100);
    expect(flow(projection, "2027-01", "a_1")).toBe(0);
    expect(projection.months.at(-1)?.balances.a_1).toBe(1_100);
  });

  it("uses each owner's conversion year in a two-person plan", () => {
    const projection = buildProjection(
      householdScenario({
        birthDate: "1970-06-15",
        planStartAge: 65,
        horizon: { length: 30, unit: "Years" },
        accounts: [
          account("a_1", "RRSP", {
            owner: "person_1",
            startBalance: 0,
            contributionAmount: 100,
            contributionFrequency: "Monthly",
            annualReturn: 0,
          }),
          account("a_2", "RRSP", {
            owner: "person_2",
            startBalance: 0,
            contributionAmount: 100,
            contributionFrequency: "Monthly",
            annualReturn: 0,
          }),
        ],
        partner: {
          birthDate: "1980-06-15",
          planStartAge: 65,
          rrspConversionAge: 71,
        },
      }),
      TODAY,
    );

    expect(flow(projection, "2041-12", "a_1")).toBe(100);
    expect(flow(projection, "2042-01", "a_1")).toBe(0);
    expect(flow(projection, "2051-12", "a_2")).toBe(100);
    expect(flow(projection, "2052-01", "a_2")).toBe(0);
  });

  it("uses a custom conversion age", () => {
    const projection = buildProjection(
      baseScenario({
        birthDate: "1961-06-15",
        planStartAge: 70,
        rrspConversionAge: 65,
        horizon: { length: 12, unit: "Years" },
        accounts: [
          account("a_1", "RRSP", {
            startBalance: 0,
            contributionAmount: 100,
            contributionFrequency: "Monthly",
            annualReturn: 0,
          }),
        ],
      }),
      TODAY,
    );

    expect(flow(projection, "2026-12", "a_1")).toBe(100);
    expect(flow(projection, "2027-01", "a_1")).toBe(0);
  });
});
