// @vitest-environment node

import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { validateDatedFlows } from "../../src/model/dated-flows";
import { buildDebtModel } from "../../src/model/debt";
import { buildDrawdown } from "../../src/model/drawdown";
import { firstDrawdownYear, yearMonth } from "../../src/model/dates";
import { parseLocalDate, projectionStartMonth } from "../../src/model/parse";
import { buildProjection } from "../../src/model/projection";
import { buildTimeline } from "../../src/model/timeline";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Account, Scenario, ScenarioEvent } from "../../src/schema/scenario";

const TODAY = "2026-01-15";
const MODEL_ROOT = resolve(import.meta.dirname, "../../src/model");

function account(
  id: string,
  startBalance: number,
  overrides: Record<string, unknown> = {},
): Account {
  return {
    id,
    name: `Account ${id}`,
    vehicle: "VEQT",
    type: "RRSP",
    startBalance,
    contributionAmount: 0,
    contributionFrequency: "Monthly",
    annualReturn: 0.05,
    ...overrides,
  } as Account;
}

function scenario(options: {
  today?: string;
  birthDate?: string;
  startAge?: number;
  endAge?: number;
  rrspConversionAge?: number;
  accounts?: Account[];
  events?: ScenarioEvent[];
  desiredAfterTaxIncome?: number;
} = {}): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: options.birthDate ?? "1970-06-15",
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
          planStartAge: options.startAge ?? 65,
          planEndAge: options.endAge ?? 95,
          rrspConversionAge: options.rrspConversionAge ?? 71,
        },
      ],
    },
    assumptions: {
      ...base.assumptions,
      horizon: { length: 25, unit: "Years" },
      desiredAfterTaxIncome: options.desiredAfterTaxIncome ?? 0,
      desiredIncomeUnit: "Annual",
    },
    accounts: options.accounts ?? [account("a_1", 100000)],
    events: options.events ?? [],
  };
}

function deterministicOutput(input: Scenario, today: string): string {
  const debt = buildDebtModel(input, today);
  const projection = buildProjection(input, today, debt.rollover.projection);
  const drawdown = buildDrawdown(input, today, projection);
  const timeline = buildTimeline({ scenario: input, projection, drawdown, debt });
  return JSON.stringify({
    projectionRows: projection.rows,
    projectionScalars: projection.scalars,
    drawdownRows: drawdown.rows,
    drawdownScalars: drawdown.scalars,
    debtRows: debt.rows,
    debtScalars: debt.scalars,
    timelineRows: timeline.rows,
    timelineSummary: timeline.summary,
    timelineMarkers: timeline.markers,
    assumptions: timeline.assumptions,
  });
}

function modelFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return modelFiles(path);
    return entry.name.endsWith(".ts") ? [path] : [];
  });
}

describe("dated one-off amounts", () => {
  it("applies an event in its containing month regardless of the day", () => {
    const first = scenario({
      events: [
        { id: "e_1", date: "2028-06-01", amount: 15000, account: "a_1" },
      ],
    });
    const middle = scenario({
      events: [
        { id: "e_1", date: "2028-06-15", amount: 15000, account: "a_1" },
      ],
    });
    expect(deterministicOutput(middle, TODAY)).toBe(
      deterministicOutput(first, TODAY),
    );
  });

  it("warns and omits an event before the projection starts", () => {
    const input = scenario({
      events: [
        { id: "e_1", date: "2026-01-15", amount: 15000, account: "a_1" },
      ],
    });
    const problems = validateDatedFlows(input, TODAY);
    expect(problems.map((problem) => problem.code)).toContain(
      "eventOutsideProjection",
    );
    const withEvent = buildProjection(input, TODAY).months.map(
      (month) => month.balances,
    );
    const withoutEvent = buildProjection(scenario(), TODAY).months.map(
      (month) => month.balances,
    );
    expect(withEvent).toEqual(withoutEvent);
  });

  it("applies a lump sum in its containing month regardless of the day", () => {
    const base = scenario();
    const debts: Scenario["debts"] = {
      ...base.debts,
      loans: [
        {
          id: "l_1",
          name: "Loan",
          balance: 10000,
          paymentMode: "Payment",
          paymentAmount: 100,
          paymentFrequency: "Monthly",
          rate: 0.12,
          recycleFreedPayment: true,
        },
      ],
    };
    const first: Scenario = {
      ...base,
      debts: {
        ...debts,
        lumpSums: [
          { id: "ls_1", date: "2026-03-01", amount: 1000, target: null },
        ],
      },
    };
    const middle: Scenario = {
      ...base,
      debts: {
        ...debts,
        lumpSums: [
          { id: "ls_1", date: "2026-03-20", amount: 1000, target: null },
        ],
      },
    };
    expect(buildDebtModel(middle, TODAY).rows).toEqual(
      buildDebtModel(first, TODAY).rows,
    );
  });

  it("warns and excludes a lump sum after the debt is repaid", () => {
    const base = scenario();
    const input: Scenario = {
      ...base,
      debts: {
        ...base.debts,
        loans: [
          {
            id: "l_1",
            name: "Loan",
            balance: 1000,
            paymentMode: "Payment",
            paymentAmount: 1000,
            paymentFrequency: "Monthly",
            rate: 0,
            recycleFreedPayment: true,
          },
        ],
        lumpSums: [
          { id: "ls_1", date: "2030-01-01", amount: 5000, target: null },
        ],
      },
    };
    const debt = buildDebtModel(input, TODAY);
    expect(debt.totalWindfallUnapplied).toBe(5000);
    expect(debt.unappliedLumpSums[0]?.reason).toBe("afterPayoff");
    expect(validateDatedFlows(input, TODAY).map((problem) => problem.code)).toContain(
      "lumpSumOutsideSimulation",
    );
  });
});

describe("clock and timezone determinism", () => {
  it("produces identical output under Toronto, UTC, and Tokyo", () => {
    const input = scenario({
      accounts: [
        account("a_1", 250000, { contributionAmount: 500 }),
        account("a_2", 80000, { type: "TFSA", retirement: true }),
      ],
      events: [
        { id: "e_1", date: "2028-06-01", amount: 15000, account: "a_1" },
      ],
    });
    const original = process.env.TZ;
    try {
      const baseline = deterministicOutput(input, TODAY);
      for (const timezone of ["America/Toronto", "UTC", "Asia/Tokyo"]) {
        process.env.TZ = timezone;
        expect(deterministicOutput(input, TODAY)).toBe(baseline);
      }
    } finally {
      if (original === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = original;
      }
    }
  });

  it("produces identical retired-plan output under Toronto, UTC, and Tokyo", () => {
    const input = scenario({
      birthDate: "1948-03-10",
      startAge: 65,
      endAge: 80,
      accounts: [
        account("a_1", 250000, { type: "RRIF" }),
        account("a_2", 80000, { type: "TFSA" }),
      ],
    });
    const original = process.env.TZ;
    try {
      const baseline = deterministicOutput(input, TODAY);
      for (const timezone of ["America/Toronto", "UTC", "Asia/Tokyo"]) {
        process.env.TZ = timezone;
        expect(deterministicOutput(input, TODAY)).toBe(baseline);
      }
    } finally {
      if (original === undefined) {
        delete process.env.TZ;
      } else {
        process.env.TZ = original;
      }
    }
  });

  it("contains no wall-clock reads in src/model", () => {
    const offenders = modelFiles(MODEL_ROOT).filter((file) =>
      /\bnew Date\s*\(\s*\)|\bDate\.now\s*\(\s*\)/.test(
        readFileSync(file, "utf8"),
      ),
    );
    expect(offenders).toEqual([]);
  });
});

describe("clock boundary fixtures", () => {
  it("applies the January 1 age-turn rule on both sides of the boundary", () => {
    const januaryFirst = parseLocalDate("1970-01-01");
    const decemberThirtyFirst = parseLocalDate("1970-12-31");
    expect(januaryFirst).not.toBeNull();
    expect(decemberThirtyFirst).not.toBeNull();
    if (!januaryFirst || !decemberThirtyFirst) return;

    expect(firstDrawdownYear(januaryFirst, 65)).toBe(2035);
    expect(firstDrawdownYear(decemberThirtyFirst, 65)).toBe(2036);
  });

  it("starts the projection on the next month at both year boundaries", () => {
    expect(projectionStartMonth("2026-01-01").ym).toBe("2026-02");
    expect(projectionStartMonth("2026-12-31").ym).toBe("2027-01");

    const projection = buildProjection(
      scenario({ today: "2026-12-31" }),
      "2026-12-31",
    );
    expect(projection.months[0]?.ym).toBe("2027-01");
  });

  it("ignores a lump sum dated in the current month and applies the next month", () => {
    const currentMonth = buildProjection(
      scenario({
        accounts: [account("a_1", 1000, { annualReturn: 0 })],
        events: [
          { id: "e_1", date: "2026-06-01", amount: 500, account: "a_1" },
        ],
      }),
      "2026-06-15",
    );
    const nextMonth = buildProjection(
      scenario({
        accounts: [account("a_1", 1000, { annualReturn: 0 })],
        events: [
          { id: "e_1", date: "2026-07-01", amount: 500, account: "a_1" },
        ],
      }),
      "2026-06-15",
    );

    expect(currentMonth.rows[0]?.values["account.a_1.balance"]).toBe(1000);
    expect(nextMonth.rows[0]?.values["account.a_1.balance"]).toBe(1500);
  });

  it("applies RRSP conversion in the current drawdown year", () => {
    const today = "2020-01-15";
    const input = scenario({
      birthDate: "1955-12-31",
      startAge: 65,
      endAge: 70,
      rrspConversionAge: 70,
      accounts: [account("a_1", 500000, { annualReturn: 0 })],
    });
    const projection = buildProjection(input, today);
    const drawdown = buildDrawdown(input, today, projection);
    const row = drawdown.rows.find(
      (entry) => entry.values["timeline.year"] === 2026,
    );
    expect(row).toBeDefined();
    expect(Number(row?.values["account.a_1.craMin"])).toBeGreaterThan(0);
  });

  it("keeps the projection start month independent of the calendar date", () => {
    expect(yearMonth(2026, 1).ym).toBe("2026-01");
    expect(projectionStartMonth("2026-06-01").ym).toBe("2026-07");
    expect(projectionStartMonth("2026-06-30").ym).toBe("2026-07");
  });
});
