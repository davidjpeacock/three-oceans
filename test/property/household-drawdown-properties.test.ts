import fc from "fast-check";
import { describe, it } from "vitest";

import {
  ageOnJanuaryFirst,
  inflationFactorForYear,
} from "../../src/model/dates";
import { buildDrawdown, type DrawdownResult } from "../../src/model/drawdown";
import { computeGis } from "../../src/model/gis";
import { parseLocalDate } from "../../src/model/parse";
import { buildProjection } from "../../src/model/projection";
import type { Scenario } from "../../src/schema/scenario";
import { TODAY, account, householdScenario } from "../fixtures/scenarios";
import { assertClose, runProperty, sum } from "./property-helpers";

type HouseholdCase = {
  primaryBalance: number;
  partnerBalance: number;
  primaryTfsa: number;
  partnerTfsa: number;
  primaryReturn: number;
  partnerReturn: number;
  target: number;
  inflation: number;
  primaryStart: number;
  partnerStart: number;
  primaryEnd: number;
  partnerEnd: number;
  primaryCpp: number;
  partnerCpp: number;
  primaryOas: number;
  partnerOas: number;
  survivorSpending: number;
  survivorCpp: number;
  splitPercent: number;
  splitFromFirst: boolean;
};

const householdCase = fc
  .record({
    primaryBalance: fc.double({
      min: 0,
      max: 2_000_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    partnerBalance: fc.double({
      min: 0,
      max: 1_500_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    primaryTfsa: fc.double({
      min: 0,
      max: 800_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    partnerTfsa: fc.double({
      min: 0,
      max: 800_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    primaryReturn: fc.double({
      min: 0,
      max: 0.08,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    partnerReturn: fc.double({
      min: 0,
      max: 0.08,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    target: fc.double({
      min: 0,
      max: 180_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    inflation: fc.double({
      min: 0,
      max: 0.05,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    primaryStart: fc.integer({ min: 60, max: 70 }),
    partnerStart: fc.integer({ min: 60, max: 70 }),
    primaryEnd: fc.integer({ min: 80, max: 95 }),
    partnerEnd: fc.integer({ min: 80, max: 95 }),
    primaryCpp: fc.double({
      min: 0,
      max: 15_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    partnerCpp: fc.double({
      min: 0,
      max: 15_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    primaryOas: fc.double({
      min: 0,
      max: 12_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    partnerOas: fc.double({
      min: 0,
      max: 12_000,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    survivorSpending: fc.double({
      min: 0.4,
      max: 1,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    survivorCpp: fc.double({
      min: 0,
      max: 1,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    splitPercent: fc.double({
      min: 0,
      max: 0.5,
      noNaN: true,
      noDefaultInfinity: true,
    }),
    splitFromFirst: fc.boolean(),
  })
  .map(
    (input): HouseholdCase => ({
      ...input,
      partnerEnd:
        input.partnerEnd === input.primaryEnd
          ? input.partnerEnd - 1
          : input.partnerEnd,
    }),
  );

function scenarioFor(input: HouseholdCase): Scenario {
  return householdScenario({
    birthDate: "1970-06-15",
    planStartAge: input.primaryStart,
    planEndAge: input.primaryEnd,
    desiredAfterTaxIncome: input.target,
    desiredIncomeUnit: "Annual",
    inflationRate: input.inflation,
    cpp: { baseAt65: input.primaryCpp, startAge: 65 },
    oas: { baseAt65: input.primaryOas, startAge: 65 },
    accounts: [
      account("a_primary_rrsp", "RRSP", {
        owner: "person_1",
        startBalance: input.primaryBalance,
        annualReturn: input.primaryReturn,
      }),
      account("a_primary_tfsa", "TFSA", {
        owner: "person_1",
        startBalance: input.primaryTfsa,
        annualReturn: input.primaryReturn,
      }),
      account("a_partner_rrsp", "RRSP", {
        owner: "person_2",
        startBalance: input.partnerBalance,
        annualReturn: input.partnerReturn,
      }),
      account("a_partner_tfsa", "TFSA", {
        owner: "person_2",
        startBalance: input.partnerTfsa,
        annualReturn: input.partnerReturn,
      }),
    ],
    partner: {
      planStartAge: input.partnerStart,
      planEndAge: input.partnerEnd,
      cpp: { baseAt65: input.partnerCpp, unit: "Annual", startAge: 65 },
      oas: { baseAt65: input.partnerOas, unit: "Annual", startAge: 65 },
    },
    survivor: {
      spendingPercent: input.survivorSpending,
      cppSurvivorPercent: input.survivorCpp,
    },
    pensionSplit:
      input.splitPercent > 0
        ? {
            fromPersonId: input.splitFromFirst ? "person_1" : "person_2",
            toPersonId: input.splitFromFirst ? "person_2" : "person_1",
            percent: input.splitPercent,
          }
        : null,
  });
}

function modelFor(input: HouseholdCase): {
  scenario: Scenario;
  drawdown: DrawdownResult;
} {
  const scenario = scenarioFor(input);
  const projection = buildProjection(scenario, TODAY);
  return {
    scenario,
    drawdown: buildDrawdown(scenario, TODAY, projection),
  };
}

function numeric(
  row: DrawdownResult["rows"][number] | undefined,
  key: string,
): number {
  const value = row?.values[key];
  return typeof value === "number" ? value : 0;
}

describe("household drawdown property invariants", () => {
  it("derives contiguous rows from the household schedule", () => {
    runProperty(
      fc.property(householdCase, (input) => {
        const { drawdown } = modelFor(input);
        if (drawdown.empty) throw new Error("household drawdown is empty");
        if (drawdown.rows.length !== drawdown.drawdownYearCount) {
          throw new Error("row count does not match drawdownYearCount");
        }
        if (drawdown.endAge - drawdown.startAge + 1 !== drawdown.rows.length) {
          throw new Error("row count does not match the age span");
        }

        const years = drawdown.rows.map((row) =>
          numeric(row, "timeline.year"),
        );
        years.forEach((year, index) => {
          if (index > 0 && year !== (years[index - 1] ?? 0) + 1) {
            throw new Error("drawdown years are not contiguous");
          }
        });
        if (years[0] !== drawdown.firstDrawdownCalendarYear) {
          throw new Error("first row does not start at first drawdown year");
        }
        if (
          years[years.length - 1] !==
          drawdown.firstDrawdownCalendarYear + drawdown.drawdownYearCount - 1
        ) {
          throw new Error("last row does not end at the plan end");
        }

        const firstDeath = drawdown.firstDeathCalendarYear;
        const survivorStart = drawdown.survivorStartCalendarYear;
        if (firstDeath === null || survivorStart === null) {
          throw new Error("household did not produce a survivor transition");
        }
        if (survivorStart !== firstDeath + 1) {
          throw new Error("survivor transition is not the following year");
        }
        if (
          !drawdown.survivorPersonId ||
          firstDeath < (years[0] ?? 0) ||
          firstDeath >= (years[years.length - 1] ?? 0)
        ) {
          throw new Error("survivor transition falls outside the drawdown");
        }
      }),
    );
  });

  it("conserves household gross, tax, net, and ending balances", () => {
    runProperty(
      fc.property(householdCase, (input) => {
        const { drawdown } = modelFor(input);
        drawdown.rows.forEach((row) => {
          const gross = numeric(row, "summary.totalGross");
          const tax = numeric(row, "summary.tax");
          const net = numeric(row, "summary.netIncome");
          const portfolio = numeric(row, "summary.portfolioWithdrawal");
          const government = numeric(row, "gov.total");
          const seriesGovernment = numeric(row, "series.government");

          assertClose(net, gross - tax, "net = gross - tax", 1e-6);
          assertClose(
            gross,
            portfolio + government,
            "gross = portfolio + government",
            1e-6,
          );
          assertClose(
            seriesGovernment,
            government,
            "government series total",
            1e-6,
          );

          const personTaxes = [0, 1].map((index) =>
            numeric(row, `person.${index + 1}.tax`),
          );
          const personNets = [0, 1].map((index) =>
            numeric(row, `person.${index + 1}.netIncome`),
          );
          assertClose(sum(personTaxes), tax, "person tax sum", 1e-6);
          assertClose(sum(personNets), net, "person net sum", 1e-6);

          const accountEnd = sum(
            drawdown.accounts.map((entry) =>
              numeric(row, `account.${entry.key}.endBalance`),
            ),
          );
          assertClose(
            numeric(row, "summary.totalEndBalance"),
            accountEnd,
            "drawdown account ending sum",
            1e-6,
          );
        });
      }),
    );
  });

  it("zeros the deceased and steps the target down", () => {
    runProperty(
      fc.property(householdCase, (input) => {
        const { scenario, drawdown } = modelFor(input);
        const survivorIndex = scenario.household.persons.findIndex(
          (person) => person.id === drawdown.survivorPersonId,
        );
        if (survivorIndex < 0) throw new Error("missing survivor");
        const deceasedIndex = survivorIndex === 0 ? 1 : 0;
        const survivorStart = drawdown.survivorStartCalendarYear;
        if (survivorStart === null) throw new Error("missing survivor start");

        drawdown.rows.forEach((row) => {
          const year = numeric(row, "timeline.year");
          const factor = inflationFactorForYear(
            scenario.assumptions.inflationRate,
            year,
            drawdown.baseCalendarYear,
          );
          const survivor = year >= survivorStart;
          assertClose(
            numeric(row, "series.targetNet"),
            input.target * (survivor ? input.survivorSpending : 1) * factor,
            "target step-down",
            0.05,
          );

          if (survivor) {
            ["cpp", "oas", "tax", "netIncome"].forEach((field) => {
              assertClose(
                numeric(row, `person.${deceasedIndex + 1}.${field}`),
                0,
                `deceased ${field}`,
                1e-6,
              );
            });
          }
        });
      }),
    );
  });

  it("does not withdraw from an account before its owner's entry year", () => {
    runProperty(
      fc.property(householdCase, (input) => {
        const { drawdown } = modelFor(input);
        drawdown.rows.forEach((row) => {
          const year = numeric(row, "timeline.year");
          drawdown.accounts.forEach((entry) => {
            if (year >= entry.entryYear) return;
            const base = `account.${entry.key}`;
            const withdrawn =
              entry.type === "TFSA"
                ? numeric(row, `${base}.withdrawal`)
                : numeric(row, `${base}.minDraw`) +
                  numeric(row, `${base}.extraDraw`) +
                  numeric(row, `${base}.overflowDraw`);
            assertClose(
              withdrawn,
              0,
              `withdrawal before entry for ${entry.key}`,
              1e-6,
            );
          });
        });
      }),
    );
  });

  it("carries active balances across the survivor transition", () => {
    runProperty(
      fc.property(householdCase, (input) => {
        const { drawdown } = modelFor(input);
        const survivorStart = drawdown.survivorStartCalendarYear;
        const transitionIndex = drawdown.rows.findIndex(
          (row) => numeric(row, "timeline.year") === survivorStart,
        );
        if (transitionIndex <= 0) {
          throw new Error("missing survivor transition row");
        }
        const prior = drawdown.rows[transitionIndex - 1];
        const current = drawdown.rows[transitionIndex];
        if (!prior || !current) throw new Error("missing transition rows");

        const priorYear = numeric(prior, "timeline.year");
        const active = drawdown.accounts.filter(
          (entry) => entry.entryYear <= priorYear,
        );
        const priorEnd = sum(
          active.map((entry) =>
            numeric(prior, `account.${entry.key}.endBalance`),
          ),
        );
        const currentStart = sum(
          active.map((entry) =>
            numeric(current, `account.${entry.key}.startBalance`),
          ),
        );
        assertClose(
          currentStart,
          priorEnd,
          "survivor rollover continuity",
          1e-6,
        );
      }),
    );
  });

  it("tests the survivor as a single person for GIS", () => {
    const rrspOnlyCase = householdCase.map((input) => ({
      ...input,
      primaryTfsa: 0,
      partnerTfsa: 0,
    }));

    runProperty(
      fc.property(rrspOnlyCase, (input) => {
        const { scenario, drawdown } = modelFor(input);
        const survivorIndex = scenario.household.persons.findIndex(
          (person) => person.id === drawdown.survivorPersonId,
        );
        const survivor = scenario.household.persons[survivorIndex];
        const survivorStart = drawdown.survivorStartCalendarYear;
        if (!survivor || survivorStart === null) {
          throw new Error("missing survivor");
        }
        const birthDate = parseLocalDate(survivor.birthDate);
        if (!birthDate) throw new Error("invalid survivor birth date");

        drawdown.rows.forEach((row) => {
          const year = numeric(row, "timeline.year");
          if (year < survivorStart) return;
          const factor = inflationFactorForYear(
            scenario.assumptions.inflationRate,
            year,
            drawdown.baseCalendarYear,
          );
          const net = numeric(
            row,
            `person.${survivorIndex + 1}.netIncome`,
          );
          const tax = numeric(row, `person.${survivorIndex + 1}.tax`);
          const gis = numeric(row, "gov.gis");
          const oas = numeric(row, `person.${survivorIndex + 1}.oas`);
          const adjustedIncome = net + tax - gis;
          const expected = computeGis(
            [
              {
                id: survivor.id,
                age: ageOnJanuaryFirst(birthDate, year),
                oasReceived: oas,
                netWorldIncome: adjustedIncome,
              },
            ],
            factor,
          );
          assertClose(
            numeric(row, "gov.gis"),
            expected.total,
            "survivor single-person GIS",
            1e-6,
          );
          assertClose(gis, expected.total, "survivor person GIS", 1e-6);
        });
      }),
      { numRuns: 50 },
    );
  });
});
