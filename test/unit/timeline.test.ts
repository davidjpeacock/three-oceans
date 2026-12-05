import { describe, expect, it } from "vitest";

import {
  columnsForSection,
  columnsForSurface,
  buildColumnRegistry,
} from "../../src/model/columns";
import { buildDebtModel } from "../../src/model/debt";
import { buildDrawdown } from "../../src/model/drawdown";
import { buildProjection } from "../../src/model/projection";
import { buildTimeline } from "../../src/model/timeline";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Account, Loan, Scenario } from "../../src/schema/scenario";

const TODAY = "2026-01-15";

function account(
  id: string,
  type: Account["type"],
  overrides: Record<string, unknown> = {},
): Account {
  const base: Record<string, unknown> = {
    id,
    name: `Account ${id}`,
    vehicle: "VEQT",
    startBalance: 100000,
    monthlyContribution: 0,
    annualReturn: 0,
    type,
    ...overrides,
  };
  if (type === "TFSA" && base["retirement"] === undefined) {
    base["retirement"] = true;
  }
  return base as Account;
}

function loan(id: string, overrides: Partial<Loan> = {}): Loan {
  return {
    id,
    name: `Loan ${id}`,
    balance: 1000,
    minPayment: 100,
    rate: 0,
    ...overrides,
  };
}

function scenario(options: {
  accounts?: Account[];
  loans?: Loan[];
  monthlyTopUp?: number;
} = {}): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  return {
    ...base,
    you: {
      ...base.you,
      planStartAge: 65,
      planEndAge: 67,
    },
    assumptions: {
      ...base.assumptions,
      horizon: { length: 25, unit: "Years" },
      desiredAfterTaxIncome: 60000,
    },
    accounts: options.accounts ?? [
      account("a_1", "RRSP"),
      account("a_2", "TFSA"),
    ],
    debts: {
      ...base.debts,
      loans: options.loans ?? [],
      monthlyTopUp: options.monthlyTopUp ?? 0,
    },
  };
}

function timeline(input: Scenario) {
  const debt = buildDebtModel(input, TODAY);
  const projection = buildProjection(
    input,
    TODAY,
    debt.rollover.projection,
  );
  const drawdown = buildDrawdown(input, TODAY, projection);
  return { debt, projection, drawdown, result: buildTimeline({ scenario: input, projection, drawdown, debt }) };
}

describe("unified timeline", () => {
  it("switches from monthly accumulation to annual drawdown at retirement", () => {
    const { result } = timeline(scenario());

    const monthly = result.rows.filter((row) => row.resolution === "monthly");
    const annual = result.rows.filter((row) => row.resolution === "annual");

    expect(monthly[0]?.key).toBe("2026-02");
    expect(monthly[0]?.values["timeline.period"]).toBe("February 2026");
    expect(monthly[0]?.values["timeline.age"]).toBe(55);
    expect(monthly[monthly.length - 1]?.key).toBe("2035-12");
    expect(annual[0]?.key).toBe("2036");
    expect(annual[annual.length - 1]?.key).toBe("2038");
    expect(annual[0]?.values["portfolio.balance"]).toBe(
      annual[0]?.values["summary.totalEndBalance"],
    );
    expect(annual[0]?.values["timeline.age"]).toBe(65);
  });

  it("exposes markers, summary cards, and an assumptions stamp", () => {
    const { result } = timeline(scenario());

    expect(result.markers.retirement).toMatchObject({ year: 2036, age: 65 });
    expect(result.markers.planEnd).toMatchObject({ year: 2038, age: 67 });
    expect(result.summary.retirementBalance).toBe(200000);
    expect(result.summary.firstDrawdownTargetIncome).toBeGreaterThan(0);
    expect(result.summary.firstDrawdownProjectedIncome).not.toBeNull();
    expect(result.assumptions).toEqual({
      province: "ON",
      taxYear: 2026,
      craMinimumTableVersion: "2026",
      oasClawbackThresholdYear: 2026,
      oasClawbackThreshold: 95323,
      engineVersion: "0.9.0",
      schemaVersion: 1,
    });
    expect(result.overviewSeries[0]?.netWorth).toBeGreaterThan(0);
    expect(
      result.overviewSeries.some(
        (point) => point.year === 2036 && point.age === 65,
      ),
    ).toBe(true);
  });

  it("adds a separate debt panel and debt-free marker", () => {
    const { result } = timeline(
      scenario({
        loans: [loan("l_1")],
        monthlyTopUp: 500,
      }),
    );

    expect(result.debtSeries).toHaveLength(2);
    expect(result.debtSeries[0]?.remainingDebt).toBeGreaterThan(0);
    expect(result.debtSeries[result.debtSeries.length - 1]?.remainingDebt).toBe(
      0,
    );
    expect(result.markers.debtFree).toMatchObject({
      year: 2026,
      ym: "2026-03",
    });
    expect(result.columns.map((column) => column.id)).toContain(
      "debt.total.remainingDebt",
    );
    expect(result.rows[0]?.values["debt.total.remainingDebt"]).toBeGreaterThan(
      0,
    );
  });
});

describe("column registry", () => {
  it("contains stable core and dynamic ids without duplicates", () => {
    const { result } = timeline(
      scenario({ loans: [loan("l_1")], monthlyTopUp: 500 }),
    );
    const ids = result.columns.map((column) => column.id);

    for (const id of [
      "timeline.period",
      "timeline.year",
      "timeline.age",
      "portfolio.balance",
      "summary.netIncome",
      "series.targetNet",
      "gov.total",
      "account.a_1.balance",
      "account.a_1.startBalance",
      "debt.total.remainingDebt",
      "debt.l_1.endBalance",
    ]) {
      expect(ids).toContain(id);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("filters by section and by desktop/mobile/print surface", () => {
    const { result } = timeline(scenario());
    const accumulation = columnsForSection(result.columns, "accumulation");
    const drawdown = columnsForSection(result.columns, "drawdown");

    expect(accumulation.map((column) => column.id)).toContain(
      "account.a_1.balance",
    );
    expect(accumulation.map((column) => column.id)).not.toContain(
      "account.a_1.startBalance",
    );
    expect(drawdown.map((column) => column.id)).toContain(
      "account.a_1.startBalance",
    );

    const mobile = columnsForSurface(result.columns, "mobile");
    const print = columnsForSurface(result.columns, "print");
    expect(mobile.every((column) => column.mobile <= 1)).toBe(true);
    expect(print.every((column) => column.mobile <= 2)).toBe(true);
    expect(mobile.map((column) => column.id)).toEqual(
      expect.arrayContaining([
        "timeline.period",
        "timeline.age",
        "portfolio.balance",
        "summary.netIncome",
      ]),
    );
  });

  it("keeps totals and drops component columns from the print surface", () => {
    const columns = buildColumnRegistry({
      accounts: [],
      drawdownAccounts: [],
      loans: [
        {
          id: "l_1",
          name: "Loan",
          initialBalance: 1000,
          balance: 1000,
          minPayment: 100,
          rate: 0.1,
          totalInterestPaid: 0,
        },
      ],
      hasDbPensions: true,
    });
    const print = columnsForSurface(columns, "print").map((column) => column.id);

    expect(print).toEqual(
      expect.arrayContaining([
        "timeline.period",
        "timeline.age",
        "portfolio.balance",
        "summary.netIncome",
        "summary.totalGross",
        "summary.tax",
        "gov.total",
        "pension.total",
        "debt.total.remainingDebt",
        "debt.total.cumulativeInterest",
      ]),
    );
    expect(print).not.toContain("gov.cpp");
    expect(print).not.toContain("gov.oas");
    expect(print).not.toContain("pension.lifetime");
    expect(print).not.toContain("pension.bridge");
  });

  it("adds DB pension columns when a pension is present", () => {
    const columns = buildColumnRegistry({
      accounts: [],
      drawdownAccounts: [],
      loans: [],
      hasDbPensions: true,
    });
    expect(columns.map((column) => column.id)).toEqual(
      expect.arrayContaining([
        "pension.lifetime",
        "pension.bridge",
        "pension.total",
      ]),
    );
  });
});
