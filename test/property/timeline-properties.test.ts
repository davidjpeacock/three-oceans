import fc from "fast-check";
import { describe, it } from "vitest";

import {
  account,
  baseScenario,
  buildModel,
  householdScenario,
  loan,
} from "../fixtures/scenarios";
import type { Scenario } from "../../src/schema/scenario";
import { assertClose, runProperty, sum } from "./property-helpers";

type TimelineCase = {
  household: boolean;
  primaryBalance: number;
  partnerBalance: number;
  target: number;
  inflation: number;
  planStart: number;
  planEnd: number;
  withDebt: boolean;
  loanBalance: number;
  loanRate: number;
  loanPayment: number;
};

const timelineCase = fc.record({
  household: fc.boolean(),
  primaryBalance: fc.double({
    min: 0,
    max: 1_500_000,
    noNaN: true,
    noDefaultInfinity: true,
  }),
  partnerBalance: fc.double({
    min: 0,
    max: 1_000_000,
    noNaN: true,
    noDefaultInfinity: true,
  }),
  target: fc.double({
    min: 0,
    max: 150_000,
    noNaN: true,
    noDefaultInfinity: true,
  }),
  inflation: fc.double({
    min: 0,
    max: 0.05,
    noNaN: true,
    noDefaultInfinity: true,
  }),
  planStart: fc.integer({ min: 60, max: 70 }),
  planEnd: fc.integer({ min: 80, max: 95 }),
  withDebt: fc.boolean(),
  loanBalance: fc.double({
    min: 0,
    max: 50_000,
    noNaN: true,
    noDefaultInfinity: true,
  }),
  loanRate: fc.double({
    min: 0,
    max: 0.2,
    noNaN: true,
    noDefaultInfinity: true,
  }),
  loanPayment: fc.double({
    min: 100,
    max: 2_000,
    noNaN: true,
    noDefaultInfinity: true,
  }),
});

function scenarioFor(input: TimelineCase): Scenario {
  const loans = input.withDebt
    ? [
        loan("l_1", {
          balance: input.loanBalance,
          rate: input.loanRate,
          paymentMode: "Payment",
          paymentAmount: input.loanPayment,
          paymentFrequency: "Monthly",
        }),
      ]
    : [];
  const debts = {
    loans,
    strategy: "Avalanche" as const,
    topUpAmount: 0,
    topUpFrequency: "Monthly" as const,
    rollover: {
      enabled: false,
      account: "Proportional",
      vehicle: "Any",
    },
  };

  if (!input.household) {
    return baseScenario({
      planStartAge: input.planStart,
      planEndAge: input.planEnd,
      desiredAfterTaxIncome: input.target,
      desiredIncomeUnit: "Annual",
      inflationRate: input.inflation,
      accounts: [
        account("a_primary_rrsp", "RRSP", {
          owner: "person_1",
          startBalance: input.primaryBalance,
          annualReturn: 0.04,
        }),
        account("a_primary_tfsa", "TFSA", {
          owner: "person_1",
          startBalance: Math.min(input.primaryBalance, 200_000),
          annualReturn: 0.03,
        }),
      ],
      debts,
    });
  }

  return householdScenario({
    planStartAge: input.planStart,
    planEndAge: input.planEnd,
    desiredAfterTaxIncome: input.target,
    desiredIncomeUnit: "Annual",
    inflationRate: input.inflation,
    accounts: [
      account("a_primary_rrsp", "RRSP", {
        owner: "person_1",
        startBalance: input.primaryBalance,
        annualReturn: 0.04,
      }),
      account("a_primary_tfsa", "TFSA", {
        owner: "person_1",
        startBalance: Math.min(input.primaryBalance, 200_000),
        annualReturn: 0.03,
      }),
      account("a_partner_rrsp", "RRSP", {
        owner: "person_2",
        startBalance: input.partnerBalance,
        annualReturn: 0.035,
      }),
    ],
    partner: {
      planStartAge: input.planStart,
      planEndAge: input.planEnd - 1,
    },
    survivor: { spendingPercent: 0.7, cppSurvivorPercent: 0.6 },
    debts,
  });
}

function numeric(
  row:
    | {
        readonly values: Readonly<
          Record<string, number | string | boolean>
        >;
      }
    | undefined,
  key: string,
): number {
  const value = row?.values[key];
  return typeof value === "number" ? value : 0;
}

describe("timeline property invariants", () => {
  it("aligns rows, ages, and the overview series", () => {
    runProperty(
      fc.property(timelineCase, (input) => {
        const scenario = scenarioFor(input);
        const model = buildModel(scenario);
        const { timeline, projection, drawdown } = model;
        if (timeline.rows.length === 0) {
          throw new Error("timeline has no rows");
        }
        const monthlyCount = timeline.rows.filter(
          (row) => row.resolution === "monthly",
        ).length;
        const hasAnnual = monthlyCount < timeline.rows.length;
        if (
          timeline.overviewSeries.length !==
          timeline.rows.length + (hasAnnual ? 1 : 0)
        ) {
          throw new Error("overview series is not row-aligned");
        }
        if (hasAnnual) {
          const retirementPoint = timeline.overviewSeries[monthlyCount];
          if (!retirementPoint) throw new Error("missing retirement point");
          assertClose(
            retirementPoint.year,
            drawdown.firstDrawdownCalendarYear,
            "retirement point year",
          );
          assertClose(retirementPoint.age, drawdown.startAge, "retirement point age");
          assertClose(
            retirementPoint.netWorth,
            timeline.summary.retirementBalance,
            "retirement point balance",
            1e-6,
          );
        }

        const keys = new Set<string>();
        let monthlySeen = false;
        let annualSeen = false;
        timeline.rows.forEach((row, index) => {
          if (keys.has(row.key)) throw new Error(`duplicate row key ${row.key}`);
          keys.add(row.key);
          if (row.resolution === "monthly") {
            if (annualSeen) throw new Error("monthly row after annual row");
            monthlySeen = true;
          } else {
            if (monthlySeen && !annualSeen) annualSeen = true;
          }

          const year = numeric(row, "timeline.year");
          const age = numeric(row, "timeline.age");
          if (index > 0) {
            const prior = timeline.rows[index - 1];
            if (!prior) throw new Error("missing prior row");
            if (year < numeric(prior, "timeline.year")) {
              throw new Error("timeline year went backwards");
            }
            if (age < numeric(prior, "timeline.age")) {
              throw new Error("timeline age went backwards");
            }
          }
          Object.values(row.values).forEach((value) => {
            if (typeof value === "number" && !Number.isFinite(value)) {
              throw new Error(`non-finite timeline value at ${row.key}`);
            }
          });

          const pointIndex =
            row.resolution === "annual" ? index + 1 : index;
          const point = timeline.overviewSeries[pointIndex];
          if (!point) throw new Error("missing overview point");
          if (point.year !== year || point.age !== age) {
            throw new Error("overview point does not match its row");
          }
          assertClose(
            point.netWorth,
            numeric(row, "portfolio.balance"),
            "overview net worth",
            1e-6,
          );
        });

        const first = timeline.rows[0];
        const last = timeline.rows[timeline.rows.length - 1];
        if (!first || !last) throw new Error("missing boundary rows");
        if (numeric(first, "timeline.year") !== drawdown.firstDrawdownCalendarYear) {
          if (!projection.retired) {
            // The first row is a projection month, so the drawdown start is
            // still the marker rather than the first row.
            if (timeline.markers.retirement.year !== drawdown.firstDrawdownCalendarYear) {
              throw new Error("retirement marker does not match drawdown");
            }
          }
        }
        expectMarker(timeline.markers.retirement.year, drawdown.firstDrawdownCalendarYear, "retirement");
        expectMarker(
          timeline.markers.planEnd.year,
          drawdown.firstDrawdownCalendarYear +
            (drawdown.endAge - drawdown.startAge),
          "plan end",
        );
        expectMarker(timeline.markers.planEnd.year, numeric(last, "timeline.year"), "last row");
      }),
    );
  });

  it("keeps debt series monotone and zero after payoff", () => {
    runProperty(
      fc.property(timelineCase, (input) => {
        const model = buildModel(scenarioFor(input));
        const { timeline, debt } = model;
        if (debt.sim.loans.length === 0) {
          if (timeline.debtSeries.length !== 0) {
            throw new Error("debt series exists without loans");
          }
          return;
        }
        if (timeline.debtSeries.length !== debt.sim.rows.length) {
          throw new Error("debt series does not align with the simulation");
        }
        if (timeline.debtLoans.length !== debt.sim.loans.length) {
          throw new Error("debt summary does not match the loans");
        }

        let previousInterest = 0;
        const previousByLoan = new Map<string, number>();
        timeline.debtSeries.forEach((point) => {
          if (point.remainingDebt < -1e-6) {
            throw new Error("negative remaining debt");
          }
          if (point.cumulativeInterest < previousInterest - 1e-6) {
            throw new Error("cumulative interest went backwards");
          }
          previousInterest = point.cumulativeInterest;
          const loanTotal = sum(
            point.loans.map((entry) => entry.cumulativeInterest),
          );
          assertClose(loanTotal, point.cumulativeInterest, "loan interest sum");
          const balanceTotal = sum(
            point.loans.map((entry) => entry.remainingDebt),
          );
          assertClose(balanceTotal, point.remainingDebt, "loan balance sum");
          point.loans.forEach((entry) => {
            const prior = previousByLoan.get(entry.loanId) ?? 0;
            if (entry.cumulativeInterest < prior - 1e-6) {
              throw new Error(`interest went backwards for ${entry.loanId}`);
            }
            previousByLoan.set(entry.loanId, entry.cumulativeInterest);
          });
        });

        timeline.debtLoans.forEach((summary) => {
          const finalPoint = timeline.debtSeries[
            timeline.debtSeries.length - 1
          ];
          const finalLoan = finalPoint?.loans.find(
            (entry) => entry.loanId === summary.loanId,
          );
          assertClose(
            summary.totalInterest,
            finalLoan?.cumulativeInterest ?? 0,
            `final interest for ${summary.loanId}`,
          );
          if (summary.payoffYm !== null) {
            const index = timeline.debtSeries.findIndex(
              (point) => point.ym === summary.payoffYm,
            );
            if (index < 0) throw new Error("payoff month is not in the series");
            timeline.debtSeries.slice(index).forEach((point) => {
              const loanPoint = point.loans.find(
                (entry) => entry.loanId === summary.loanId,
              );
              assertClose(
                loanPoint?.remainingDebt ?? 0,
                0,
                `remaining debt after payoff for ${summary.loanId}`,
              );
            });
          }
        });

        const paid = timeline.debtLoans
          .filter((loan) => loan.payoffYm !== null)
          .map((loan) => loan.payoffOrder);
        if (paid.some((order) => order === null)) {
          throw new Error("paid loan has no payoff order");
        }
        const orders = paid as number[];
        if (new Set(orders).size !== orders.length) {
          throw new Error("payoff orders are not unique");
        }
        if (orders.some((order) => order < 1)) {
          throw new Error("payoff order is not one-based");
        }
      }),
    );
  });
});

function expectMarker(actual: number, expected: number, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${expected}, got ${actual}`);
  }
}
