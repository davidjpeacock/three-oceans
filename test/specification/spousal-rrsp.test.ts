import { describe, expect, it } from "vitest";

import { buildDrawdown } from "../../src/model/drawdown";
import { buildProjection } from "../../src/model/projection";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Scenario } from "../../src/schema/scenario";

const TODAY = "2026-01-15";

function scenario(options: {
  desiredAfterTaxIncome?: number;
  desiredIncomeUnit?: Scenario["assumptions"]["desiredIncomeUnit"];
  contributor?: string;
  planStartAge?: number;
  rrspConversionAge?: number;
  events?: Scenario["events"];
} = {}): Scenario {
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
      pensionSplit: null,
      survivor: {
        spendingPercent: 0.7,
        cppSurvivorPercent: 0.6,
      },
      persons: [
        {
          ...first,
          birthDate: "1970-06-15",
          planStartAge: options.planStartAge ?? 65,
          planEndAge: 70,
          rrspConversionAge: options.rrspConversionAge ?? 71,
          cpp: { baseAt65: 0, unit: "Annual" as const, startAge: 65 },
          oas: { baseAt65: 0, unit: "Annual" as const, startAge: 65 },
        },
        {
          ...first,
          id: "person_2",
          birthDate: "1970-06-15",
          planStartAge: options.planStartAge ?? 65,
          planEndAge: 70,
          rrspConversionAge: options.rrspConversionAge ?? 71,
          cpp: { baseAt65: 0, unit: "Annual" as const, startAge: 65 },
          oas: { baseAt65: 0, unit: "Annual" as const, startAge: 65 },
        },
      ],
    },
    assumptions: {
      ...base.assumptions,
      horizon: { length: 25, unit: "Years" },
      inflationRate: 0,
      desiredAfterTaxIncome: options.desiredAfterTaxIncome ?? 0,
      desiredIncomeUnit: "Annual",
    },
    accounts: [
      {
        id: "a_1",
        owner: "person_1",
        ...(options.contributor === undefined
          ? {}
          : { contributor: options.contributor }),
        name: "Spousal RRSP",
        type: "RRSP",
        startBalance: 500_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0,
      },
    ],
    events: options.events ?? [],
  };
}

function run(input: Scenario) {
  const projection = buildProjection(input, TODAY);
  return {
    projection,
    drawdown: buildDrawdown(input, TODAY, projection),
  };
}

function attributed(drawdown: ReturnType<typeof buildDrawdown>, year: number) {
  return drawdown.attributionByYear.get(year)?.["a_1"] ?? 0;
}

describe("spousal RRSP attribution", () => {
  it("attributes the withdrawal year and two preceding contribution years only", () => {
    const input = scenario({
      desiredAfterTaxIncome: 40_000,
      desiredIncomeUnit: "Annual",
      contributor: "person_2",
      events: [
        { id: "e_1", date: "2033-06-15", amount: 3_000, account: "a_1" },
        { id: "e_2", date: "2034-06-15", amount: 4_000, account: "a_1" },
        { id: "e_3", date: "2035-06-15", amount: 5_000, account: "a_1" },
        { id: "e_4", date: "2036-01-05", amount: 6_000, account: "a_1" },
      ],
    });
    const { drawdown } = run(input);

    expect(attributed(drawdown, 2036)).toBe(15_000);
    expect(attributed(drawdown, 2037)).toBe(0);
    const row = drawdown.rows[0]!;
    expect(row.values["person.1.tax"]).toBeGreaterThan(0);
    expect(row.values["person.2.tax"]).toBeGreaterThan(0);
    expect(Number(row.values["summary.tax"])).toBeCloseTo(
      Number(row.values["person.1.tax"]) +
        Number(row.values["person.2.tax"]),
      6,
    );
  });

  it("carries the ledger into RRIF income at conversion", () => {
    const input = scenario({
      contributor: "person_2",
      planStartAge: 64,
      rrspConversionAge: 65,
      events: [
        { id: "e_1", date: "2034-06-15", amount: 5_000, account: "a_1" },
        { id: "e_2", date: "2035-01-05", amount: 6_000, account: "a_1" },
      ],
    });
    const { drawdown } = run(input);

    const conversionYear = drawdown.rows[0]!;
    expect(conversionYear.values["account.a_1.craMin"]).toBe(0);
    expect(attributed(drawdown, 2035)).toBe(0);

    const firstRrifYear = drawdown.rows[1]!;
    expect(Number(firstRrifYear.values["account.a_1.craMin"])).toBeGreaterThan(
      11_000,
    );
    expect(attributed(drawdown, 2036)).toBe(11_000);
  });

  it("does not change balances when only minimums are drawn", () => {
    const spousal = scenario({
      contributor: "person_2",
      rrspConversionAge: 65,
      events: [
        { id: "e_1", date: "2035-06-15", amount: 5_000, account: "a_1" },
        { id: "e_2", date: "2036-01-05", amount: 6_000, account: "a_1" },
      ],
    });
    const personal = scenario({
      rrspConversionAge: 65,
      events: [
        { id: "e_1", date: "2035-06-15", amount: 5_000, account: "a_1" },
        { id: "e_2", date: "2036-01-05", amount: 6_000, account: "a_1" },
      ],
    });

    const spousalRun = run(spousal).drawdown;
    const personalRun = run(personal).drawdown;
    expect(attributed(personalRun, 2037)).toBe(0);
    expect(
      spousalRun.rows.map((row) => row.values["summary.totalEndBalance"]),
    ).toEqual(
      personalRun.rows.map((row) => row.values["summary.totalEndBalance"]),
    );
  });
});
