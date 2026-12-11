import fc from "fast-check";
import { describe, expect, it } from "vitest";

import { buildDrawdown } from "../../src/model/drawdown";
import { buildProjection } from "../../src/model/projection";
import { contributionRoom } from "../../src/model/spousal";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Scenario } from "../../src/schema/scenario";
import { assertClose, runProperty } from "./property-helpers";

const TODAY = "2026-01-15";
const OWNER = "person_1";
const CONTRIBUTOR = "person_2";

type Inputs = {
  readonly balance: number;
  readonly monthly: number;
  readonly annualReturn: number;
  readonly target: number;
  readonly conversionAge: number;
  readonly planStartAge: number;
};

function scenario(
  inputs: Inputs,
  options: { readonly contributor?: string; readonly cppOas?: boolean } = {},
): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  const first = base.household.persons[0]!;
  const cpp = options.cppOas
    ? { baseAt65: 6_000, unit: "Annual" as const, startAge: 65 }
    : { baseAt65: 0, unit: "Annual" as const, startAge: 65 };
  const oas = options.cppOas
    ? { baseAt65: 7_000, unit: "Annual" as const, startAge: 65 }
    : { baseAt65: 0, unit: "Annual" as const, startAge: 65 };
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
          planStartAge: inputs.planStartAge,
          planEndAge: 70,
          rrspConversionAge: inputs.conversionAge,
          cpp,
          oas,
        },
        {
          ...first,
          id: CONTRIBUTOR,
          birthDate: "1970-06-15",
          planStartAge: inputs.planStartAge,
          planEndAge: 70,
          rrspConversionAge: inputs.conversionAge,
          cpp,
          oas,
        },
      ],
    },
    assumptions: {
      ...base.assumptions,
      horizon: { length: 25, unit: "Years" },
      inflationRate: 0.02,
      desiredAfterTaxIncome: inputs.target,
      desiredIncomeUnit: "Annual",
    },
    accounts: [
      {
        id: "a_1",
        owner: OWNER,
        ...(options.contributor === undefined
          ? {}
          : { contributor: options.contributor }),
        name: "Spousal RRSP",
        type: "RRSP",
        startBalance: inputs.balance,
        contributionAmount: inputs.monthly,
        contributionFrequency: "Monthly",
        annualReturn: inputs.annualReturn,
      },
    ],
  };
}

function run(input: Scenario) {
  const projection = buildProjection(input, TODAY);
  return {
    projection,
    drawdown: buildDrawdown(input, TODAY, projection),
  };
}

function numeric(
  row: { readonly values: Readonly<Record<string, unknown>> },
  key: string,
): number {
  const value = row.values[key];
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

describe("spousal RRSP property invariants", () => {
  const balance = fc.integer({ min: 0, max: 1_000_000 });
  const monthly = fc.integer({ min: 0, max: 2_000 });
  const annualReturn = fc
    .integer({ min: 0, max: 800 })
    .map((value) => value / 10_000);
  const target = fc.integer({ min: 0, max: 120_000 });
  const conversionAge = fc.constantFrom(65, 71);
  const planStartAge = fc.constantFrom(64, 65);

  it("bounds attribution and conserves household tax and net income", () => {
    runProperty(
      fc.property(
        balance,
        monthly,
        annualReturn,
        target,
        conversionAge,
        planStartAge,
        (balanceValue, monthlyValue, returnValue, targetValue, conversion, start) => {
          const inputs: Inputs = {
            balance: balanceValue,
            monthly: monthlyValue,
            annualReturn: returnValue,
            target: targetValue,
            conversionAge: conversion,
            planStartAge: start,
          };
          const { projection, drawdown } = run(
            scenario(inputs, { contributor: CONTRIBUTOR }),
          );
          const history = projection.contributionsByAccountYear.get("a_1");
          const totalContributions = [
            ...(history?.values() ?? []),
          ].reduce((sum, amount) => sum + amount, 0);
          let totalAttributed = 0;

          for (const row of drawdown.rows) {
            const year = numeric(row, "timeline.year");
            const attributed =
              drawdown.attributionByYear.get(year)?.["a_1"] ?? 0;
            const withdrawal =
              numeric(row, "account.a_1.craMin") +
              numeric(row, "account.a_1.extraDraw") +
              numeric(row, "account.a_1.overflowDraw");
            const initialRoom = contributionRoom(history, year);

            expect(attributed).toBeGreaterThanOrEqual(0);
            expect(attributed).toBeLessThanOrEqual(withdrawal + 0.005);
            expect(attributed).toBeLessThanOrEqual(initialRoom + 0.005);
            if (attributed > 0) {
              expect(initialRoom).toBeGreaterThan(0);
            }
            totalAttributed += attributed;

            assertClose(
              numeric(row, "summary.tax"),
              numeric(row, "person.1.tax") +
                numeric(row, "person.2.tax"),
              "household tax",
            );
            assertClose(
              numeric(row, "summary.netIncome"),
              numeric(row, "summary.totalGross") -
                numeric(row, "summary.tax"),
              "household net",
            );
            expect(Number.isFinite(numeric(row, "summary.netIncome"))).toBe(
              true,
            );
          }
          expect(totalAttributed).toBeLessThanOrEqual(
            totalContributions + 0.005,
          );
        },
      ),
    );
  });

  it("keeps minimum-draw balances and GIS unchanged", () => {
    runProperty(
      fc.property(
        balance,
        monthly,
        annualReturn,
        conversionAge,
        planStartAge,
        (balanceValue, monthlyValue, returnValue, conversion, start) => {
          const inputs: Inputs = {
            balance: balanceValue,
            monthly: monthlyValue,
            annualReturn: returnValue,
            target: 0,
            conversionAge: conversion,
            planStartAge: start,
          };
          const spousal = run(
            scenario(inputs, {
              contributor: CONTRIBUTOR,
              cppOas: true,
            }),
          ).drawdown;
          const personal = run(
            scenario(inputs, { cppOas: true }),
          ).drawdown;

          expect(spousal.rows).toHaveLength(personal.rows.length);
          spousal.rows.forEach((row, index) => {
            const other = personal.rows[index]!;
            assertClose(
              numeric(row, "summary.totalEndBalance"),
              numeric(other, "summary.totalEndBalance"),
              "balance unchanged by attribution",
            );
            assertClose(
              numeric(row, "gov.gis"),
              numeric(other, "gov.gis"),
              "GIS unchanged for the same gross withdrawals",
            );
          });
        },
      ),
    );
  });

  it("is deterministic", () => {
    runProperty(
      fc.property(
        balance,
        monthly,
        annualReturn,
        target,
        conversionAge,
        planStartAge,
        (balanceValue, monthlyValue, returnValue, targetValue, conversion, start) => {
          const inputs: Inputs = {
            balance: balanceValue,
            monthly: monthlyValue,
            annualReturn: returnValue,
            target: targetValue,
            conversionAge: conversion,
            planStartAge: start,
          };
          const first = run(
            scenario(inputs, { contributor: CONTRIBUTOR }),
          );
          const second = run(
            scenario(inputs, { contributor: CONTRIBUTOR }),
          );
          expect([...first.drawdown.attributionByYear.entries()]).toEqual(
            [...second.drawdown.attributionByYear.entries()],
          );
          expect(first.drawdown.rows).toEqual(second.drawdown.rows);
        },
      ),
    );
  });
});
