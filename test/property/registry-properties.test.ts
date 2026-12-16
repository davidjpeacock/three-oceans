import fc from "fast-check";
import { describe, expect, it } from "vitest";

import {
  columnGroupKey,
  columnsForSection,
  columnsForSurface,
  type Column,
} from "../../src/model/columns";
import { ACCOUNT_TYPES, type Account } from "../../src/schema/scenario";
import {
  account,
  baseScenario,
  buildModel,
  householdScenario,
  loan,
} from "../fixtures/scenarios";
import { runProperty } from "./property-helpers";

type RegistryCase = {
  types: Account["type"][];
  tfsaRetirement: boolean;
  dcConversion: "LIF" | "RRSP";
  twoPeople: boolean;
  balance: number;
  planStart: number;
  planEnd: number;
  loans: Array<{ balance: number; rate: number; paymentAmount: number }>;
};

const registryCase = fc.record({
  types: fc.array(fc.constantFrom(...ACCOUNT_TYPES), {
    minLength: 1,
    maxLength: 6,
  }),
  tfsaRetirement: fc.boolean(),
  dcConversion: fc.constantFrom("LIF" as const, "RRSP" as const),
  twoPeople: fc.boolean(),
  balance: fc.double({
    min: 0,
    max: 1_000_000,
    noNaN: true,
    noDefaultInfinity: true,
  }),
  planStart: fc.integer({ min: 60, max: 70 }),
  planEnd: fc.integer({ min: 80, max: 95 }),
  loans: fc.array(
    fc.record({
      balance: fc.double({
        min: 0,
        max: 50_000,
        noNaN: true,
        noDefaultInfinity: true,
      }),
      rate: fc.double({
        min: 0,
        max: 0.2,
        noNaN: true,
        noDefaultInfinity: true,
      }),
      paymentAmount: fc.double({
        min: 100,
        max: 2_000,
        noNaN: true,
        noDefaultInfinity: true,
      }),
    }),
    { maxLength: 2 },
  ),
});

const printPriority = (column: Column): number =>
  column.print ?? (column.mobile <= 2 ? 0 : 2);

function scenarioFor(input: RegistryCase) {
  const types = ["RRSP" as const, ...input.types];
  const accounts = types.map((type, index) =>
    account(`a_${index + 1}`, type, {
      owner:
        input.twoPeople && index % 2 === 1 ? "person_2" : "person_1",
      startBalance: type === "TFSA" ? input.balance / 2 : input.balance,
      contributionAmount: 100,
      contributionFrequency: "Monthly",
      annualReturn: 0.03,
      ...(type === "TFSA" ? { retirement: input.tfsaRetirement } : {}),
      ...(type === "DC"
        ? {
            employerContributionAmount: 0,
            conversion: input.dcConversion,
          }
        : {}),
      ...(type === "FHSA" ? { openedOn: "2024-05" } : {}),
    }),
  );
  const events = accounts.map((entry, index) => ({
    id: `e_${index + 1}`,
    date: "2027-02-01",
    amount: 1_000,
    account: entry.id,
  }));
  const debts = {
    loans: input.loans.map((entry, index) =>
      loan(`l_${index + 1}`, entry),
    ),
    strategy: "Avalanche" as const,
    topUpAmount: 0,
    topUpFrequency: "Monthly" as const,
    rollover: {
      enabled: false,
      account: "Proportional",
      vehicle: "Any",
    },
  };

  if (!input.twoPeople) {
    return baseScenario({
      planStartAge: input.planStart,
      planEndAge: input.planEnd,
      accounts,
      events,
      debts,
    });
  }

  return householdScenario({
    planStartAge: input.planStart,
    planEndAge: input.planEnd,
    accounts,
    events,
    partner: {
      planStartAge: input.planStart,
      planEndAge: input.planEnd - 1,
    },
    survivor: { spendingPercent: 0.7, cppSurvivorPercent: 0.6 },
    debts,
  });
}

describe("column registry property invariants", () => {
  it("keeps ids unique and every column structurally valid", () => {
    runProperty(
      fc.property(registryCase, (input) => {
        const scenario = scenarioFor(input);
        const model = buildModel(scenario);
        const columns = model.timeline.columns;
        const ids = columns.map((column) => column.id);
        expect(new Set(ids).size).toBe(ids.length);

        columns.forEach((column) => {
          expect(["accumulation", "drawdown", "all"]).toContain(
            column.section,
          );
          expect(["money", "percent", "age", "period", "text"]).toContain(
            column.format,
          );
          expect([0, 1, 2, 3]).toContain(column.mobile);
          if (column.print !== undefined) {
            expect([0, 1, 2]).toContain(column.print);
          }
          expect(typeof column.defaultVisible).toBe("boolean");
          if (column.chart !== undefined) {
            expect(["line", "bar", "area"]).toContain(column.chart);
          }
          const groupKey = columnGroupKey(column.group);
          expect(groupKey.length).toBeGreaterThan(0);
          expect(groupKey).not.toMatch(/\s/);

          if (column.label.kind === "core") {
            expect(column.group.kind).toBe("core");
          } else if (
            column.label.kind === "account" ||
            column.label.kind === "accountDraw"
          ) {
            expect(column.group.kind).toBe("account");
            if (column.group.kind === "account") {
              expect(column.group.name).toBe(column.label.name);
            }
          } else {
            expect(column.group.kind).toBe("core");
          }

          if (
            column.label.kind === "accountDraw" &&
            (column.label.field === "craMinRate" ||
              column.label.field === "lifMaxRate" ||
              column.label.field === "ldapMinRate" ||
              column.label.field === "ldapMaxRate")
          ) {
            expect(column.format).toBe("percent");
          }
        });

        scenario.accounts.forEach((entry) => {
          ["balance", "netFlow", "growth"].forEach((field) => {
            expect(ids).toContain(`account.${entry.id}.${field}`);
          });
        });
        model.drawdown.accounts.forEach((entry) => {
          expect(ids).toContain(`account.${entry.key}.startBalance`);
          expect(ids).toContain(`account.${entry.key}.endBalance`);
        });
        model.debt.sim.loans.forEach((entry) => {
          ["paid", "principal", "interest", "endBalance"].forEach(
            (field) => {
              expect(ids).toContain(`debt.${entry.id}.${field}`);
              expect(ids).toContain(
                `debtBaseline.${entry.id}.${field}`,
              );
            },
          );
        });
      }),
    );
  });

  it("filters sections and surfaces without changing order", () => {
    runProperty(
      fc.property(registryCase, (input) => {
        const columns = buildModel(scenarioFor(input)).timeline.columns;
        const visible = columns.filter((column) => column.defaultVisible);
        expect(columnsForSurface(columns, "desktop")).toEqual(visible);
        expect(columnsForSurface(columns, "mobile")).toEqual(
          visible.filter((column) => column.mobile <= 1),
        );
        expect(columnsForSurface(columns, "print")).toEqual(
          visible.filter((column) => printPriority(column) < 2),
        );

        (["accumulation", "drawdown"] as const).forEach((section) => {
          expect(columnsForSection(columns, section)).toEqual(
            columns.filter(
              (column) =>
                column.section === section || column.section === "all",
            ),
          );
        });
      }),
    );
  });

  it("exercises every registry column in the generated timeline", () => {
    runProperty(
      fc.property(registryCase, (input) => {
        const model = buildModel(scenarioFor(input));
        const emitted = new Set<string>();
        model.timeline.rows.forEach((row) => {
          Object.keys(row.values).forEach((key) => emitted.add(key));
        });
        const unused = model.timeline.columns
          .map((column) => column.id)
          .filter((id) => !emitted.has(id));
        expect(unused).toEqual([]);
      }),
    );
  });
});
