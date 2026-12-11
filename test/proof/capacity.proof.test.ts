import { describe, expect, it } from "vitest";

import {
  buildCapacityReport,
  CAPACITY_SOLVER,
} from "../../src/model/capacity";
import { buildDrawdown, type DrawdownResult } from "../../src/model/drawdown";
import { buildProjection } from "../../src/model/projection";
import type { Scenario } from "../../src/schema/scenario";
import { referenceSustainableIncome } from "./reference/capacity";
import {
  TODAY,
  account,
  baseScenario,
  comprehensiveScenario,
  loan,
} from "../fixtures/scenarios";
import { assertProofClose } from "./tolerance";

function withTarget(scenario: Scenario, target: number): Scenario {
  return {
    ...scenario,
    assumptions: {
      ...scenario.assumptions,
      desiredAfterTaxIncome: target,
      desiredIncomeUnit: "Annual",
    },
  };
}

function drawdownAt(
  scenario: Scenario,
  today: string,
  target: number,
): DrawdownResult {
  const projection = buildProjection(scenario, today);
  return buildDrawdown(withTarget(scenario, target), today, projection);
}

function numeric(
  row: { readonly values: Readonly<Record<string, number | string | boolean>> },
  key: string,
): number {
  const value = row.values[key];
  return typeof value === "number" ? value : 0;
}

/** The documented criterion, written independently of the capacity module. */
function criterionHolds(drawdown: DrawdownResult): boolean {
  return drawdown.rows.every(
    (row) =>
      numeric(row, "series.targetNet") -
        numeric(row, "summary.netIncome") <=
      CAPACITY_SOLVER.incomeTolerance,
  );
}

function terminalBalance(drawdown: DrawdownResult): number {
  const last = drawdown.rows[drawdown.rows.length - 1];
  return last ? numeric(last, "summary.totalEndBalance") : 0;
}

function inflationFactor(
  scenario: Scenario,
  today: string,
  calendarYear: number,
): number {
  const baseYear = Number(today.slice(0, 4));
  return Math.pow(
    1 + scenario.assumptions.inflationRate,
    Math.max(0, calendarYear - baseYear),
  );
}

/**
 * The upper bound used by the solver: no drawdown year can pay more than its
 * opening balance plus government and DB income, and tax is non-negative.
 */
function infeasibleUpperBound(
  scenario: Scenario,
  today: string,
): number {
  const projection = buildProjection(scenario, today);
  const drawdown = buildDrawdown(scenario, today, projection);
  const first = drawdown.rows[0];
  if (!first) return 0;
  const initial = drawdown.accounts.reduce(
    (total, entry) => total + entry.initialBalance,
    0,
  );
  const benefits =
    numeric(first, "gov.total") + numeric(first, "pension.total");
  const factor = inflationFactor(
    scenario,
    today,
    numeric(first, "timeline.year"),
  );
  return (initial + benefits) / factor + CAPACITY_SOLVER.moneyPrecision;
}

describe("capacity proof: zero-tax annuity-due reference", () => {
  const today = "2035-12-15";

  for (const annualReturn of [0, 0.03, 0.05, 0.07]) {
    for (const startBalance of [0, 100_000, 500_000]) {
      it(`matches the closed form at ${annualReturn * 100}% on ${startBalance}`, () => {
        const scenario = baseScenario({
          birthDate: "1970-12-31",
          planStartAge: 65,
          planEndAge: 75,
          desiredAfterTaxIncome: 0,
          desiredIncomeUnit: "Annual",
          inflationRate: 0,
          accounts: [
            account("a_1", "TFSA", {
              startBalance,
              contributionAmount: 0,
              contributionFrequency: "Monthly",
              annualReturn,
            }),
          ],
        });

        const monthlyRate = Math.pow(1 + annualReturn, 1 / 12) - 1;
        const opening = startBalance * (1 + monthlyRate);
        const years = 11;
        const reference = referenceSustainableIncome(
          opening,
          annualReturn,
          years,
        );

        const report = buildCapacityReport(scenario, today);
        expect(report).not.toBeNull();
        if (!report) throw new Error("missing report");

        assertProofClose(
          report.sustainableIncome,
          Math.floor(reference),
          "zero-tax sustainable income",
          "solverMoney",
        );

        const atCapacity = drawdownAt(
          scenario,
          today,
          report.sustainableIncome,
        );
        expect(criterionHolds(atCapacity)).toBe(true);

        const aboveCapacity = drawdownAt(
          scenario,
          today,
          report.sustainableIncome +
            2 * CAPACITY_SOLVER.moneyPrecision,
        );
        expect(criterionHolds(aboveCapacity)).toBe(false);

        // The report floors its result and the bisection stops within one
        // dollar, so a two-dollar undershoot times the annuity factor bounds
        // the terminal balance at the reported capacity.
        const growthSum =
          annualReturn === 0
            ? years
            : (Math.pow(1 + annualReturn, years) - 1) / annualReturn;
        const terminalBound =
          2 * CAPACITY_SOLVER.moneyPrecision * (growthSum + 1) +
          CAPACITY_SOLVER.moneyPrecision;
        const terminal = terminalBalance(atCapacity);
        expect(terminal).toBeGreaterThanOrEqual(0);
        expect(terminal).toBeLessThanOrEqual(terminalBound);
      });
    }
  }
});

describe("capacity proof: bracket and monotonicity", () => {
  it("places the documented upper bound beyond every feasible target", () => {
    const scenarios: Scenario[] = [
      comprehensiveScenario(),
      baseScenario({
        desiredAfterTaxIncome: 0,
        desiredIncomeUnit: "Annual",
        accounts: [
          account("a_tfsa", "TFSA", {
            startBalance: 300_000,
            contributionAmount: 250,
            contributionFrequency: "Monthly",
            annualReturn: 0.04,
          }),
        ],
      }),
      baseScenario({
        desiredAfterTaxIncome: 90_000,
        desiredIncomeUnit: "Annual",
        accounts: [
          account("a_lif", "LIF", {
            startBalance: 250_000,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            annualReturn: 0.05,
          }),
        ],
      }),
      baseScenario({
        desiredAfterTaxIncome: 40_000,
        desiredIncomeUnit: "Annual",
        pensions: [
          {
            id: "p_db",
            owner: "person_1",
            name: "DB pension",
            startAge: 65,
            benefitAmount: 24_000,
            benefitUnit: "Annual",
            bridgeTo65: 0,
            indexingShare: 1,
            survivorPercent: 1,
          },
        ],
      }),
    ];

    scenarios.forEach((scenario, index) => {
      const upper = infeasibleUpperBound(scenario, TODAY);
      const drawdown = drawdownAt(scenario, TODAY, upper);
      expect(
        criterionHolds(drawdown),
        `scenario ${index} upper bound`,
      ).toBe(false);
    });
  });

  it("keeps terminal balance non-increasing in the target", () => {
    const scenario = comprehensiveScenario();
    const targets = [
      0, 25_000, 50_000, 75_000, 100_000, 150_000, 200_000, 300_000,
      400_000, 500_000,
    ];

    let previous = Infinity;
    let failedOnce = false;
    targets.forEach((target) => {
      const drawdown = drawdownAt(scenario, TODAY, target);
      const terminal = terminalBalance(drawdown);
      expect(terminal, `terminal at ${target}`).toBeLessThanOrEqual(
        previous + 1e-6,
      );
      previous = terminal;

      const holds = criterionHolds(drawdown);
      if (failedOnce) {
        expect(holds, `criterion at ${target}`).toBe(false);
      }
      if (!holds) failedOnce = true;
    });
  });
});

describe("capacity proof: shortfall flags", () => {
  it("derives every flag from the documented criterion in today's dollars", () => {
    const scenario = baseScenario({
      planStartAge: 65,
      planEndAge: 80,
      desiredAfterTaxIncome: 60_000,
      desiredIncomeUnit: "Annual",
      inflationRate: 0.021,
      accounts: [
        account("a_rrsp", "RRSP", {
          startBalance: 400_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0.04,
        }),
      ],
    });

    const report = buildCapacityReport(scenario, TODAY);
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");

    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);
    const expected = drawdown.rows.flatMap((row) => {
      const net = numeric(row, "summary.netIncome");
      const target = numeric(row, "series.targetNet");
      if (target - net <= CAPACITY_SOLVER.incomeTolerance) return [];
      const year = numeric(row, "timeline.year");
      return [
        {
          year,
          age: numeric(row, "timeline.age"),
          shortfall: (target - net) / inflationFactor(scenario, TODAY, year),
        },
      ];
    });

    expect(report.shortfalls.map((entry) => entry.year)).toEqual(
      expected.map((entry) => entry.year),
    );
    expect(report.shortfalls.length).toBe(expected.length);
    expected.forEach((entry, index) => {
      const actual = report.shortfalls[index];
      if (!actual) throw new Error(`missing shortfall ${index}`);
      expect(actual.age).toBe(entry.age);
      assertProofClose(
        actual.shortfall,
        entry.shortfall,
        `shortfall ${entry.year}`,
        "identity",
      );
    });
    expect(report.meetsTarget).toBe(expected.length === 0);
    expect(report.firstShortfall).toEqual(report.shortfalls[0] ?? null);
  });
});

describe("capacity proof: debt-funded target phase", () => {
  it("reduces ongoing capacity by the present value of the debt payments", () => {
    const scenario = baseScenario({
      birthDate: "1961-06-15",
      planStartAge: 65,
      planEndAge: 68,
      desiredAfterTaxIncome: 70_000,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      accounts: [
        account("a_tfsa", "TFSA", {
          startBalance: 300_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0,
        }),
      ],
      debts: {
        strategy: "Avalanche",
        topUpAmount: 0,
        topUpFrequency: "Monthly",
        loans: [
          loan("l_zero", {
            balance: 36_000,
            paymentMode: "Payment",
            paymentAmount: 1_000,
            paymentFrequency: "Monthly",
            rate: 0,
          }),
        ],
      },
    });

    const report = buildCapacityReport(scenario, TODAY);
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing report");

    // Four drawdown years, a 36-month zero-rate loan at $1,000 a month, and no
    // return or tax: the payments inside drawdown total $25,000.
    const expected = (300_000 - 25_000) / 4;
    assertProofClose(
      report.sustainableIncome,
      expected,
      "debt-phase sustainable income",
      "solverMoney",
    );
    expect(report.hasDebtTarget).toBe(true);
    expect(report.debtTargetEndYear).toBe(2029);
    expect(report.debtTargetEndsAtPlanEnd).toBe(false);
    expect(report.meetsTarget).toBe(false);
    expect(report.shortfalls.length).toBeGreaterThan(0);

    expect(metAtBoundary(scenario, report.sustainableIncome)).toBe(true);
    expect(metAtBoundary(scenario, report.sustainableIncome + 2)).toBe(false);
  });
});

function metAtBoundary(
  scenario: Scenario,
  target: number,
): boolean {
  const projection = buildProjection(scenario, TODAY);
  const drawdown = buildDrawdown(
    {
      ...scenario,
      assumptions: {
        ...scenario.assumptions,
        desiredAfterTaxIncome: target,
        desiredIncomeUnit: "Annual",
      },
    },
    TODAY,
    projection,
  );
  return drawdown.rows.every(
    (row) =>
      Number(row.values["summary.netIncome"] ?? 0) + 0.5 >=
      Number(row.values["series.targetNet"] ?? 0),
  );
}
