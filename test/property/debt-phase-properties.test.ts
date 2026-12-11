import fc from "fast-check";
import { describe, it } from "vitest";

import { buildDrawdown } from "../../src/model/drawdown";
import { inflationFactorForYear } from "../../src/model/dates";
import { buildProjection } from "../../src/model/projection";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Scenario } from "../../src/schema/scenario";
import { assertClose, runProperty } from "./property-helpers";

const TODAY = "2026-01-15";

function scenario(
  balance: number,
  payment: number,
  rate: number,
  target: number,
): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1961-06-15",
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
          planStartAge: 65,
          planEndAge: 75,
        },
      ],
    },
    assumptions: {
      ...base.assumptions,
      inflationRate: 0.02,
      desiredAfterTaxIncome: target,
      desiredIncomeUnit: "Annual",
    },
    accounts: [
      {
        id: "a_tfsa",
        owner: "person_1",
        name: "Retirement TFSA",
        vehicle: "VEQT",
        type: "TFSA",
        retirement: true,
        startBalance: 2_000_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0,
      },
    ],
    debts: {
      ...base.debts,
      loans: [
        {
          id: "l_1",
          name: "Loan",
          balance,
          paymentMode: "Payment",
          paymentAmount: payment,
          paymentFrequency: "Monthly",
          rate,
          recycleFreedPayment: true,
        },
      ],
      topUpAmount: 0,
      topUpFrequency: "Monthly",
    },
  };
}

describe("debt-phase property invariants", () => {
  it("keeps every target equal to the indexed base plus its year's payment", () => {
    runProperty(
      fc.property(
        fc.integer({ min: 0, max: 500_000 }),
        fc.integer({ min: 0, max: 2_000 }),
        fc.integer({ min: 0, max: 2_000 }).map((value) => value / 10_000),
        fc.integer({ min: 0, max: 120_000 }),
        (balance, payment, rate, target) => {
          const input = scenario(balance, payment, rate, target);
          const projection = buildProjection(input, TODAY);
          const drawdown = buildDrawdown(input, TODAY, projection);

          for (const [year, amount] of drawdown.debtPaymentsByYear) {
            if (!Number.isFinite(amount) || amount < 0) {
              throw new Error(`invalid debt payment in ${year}`);
            }
          }

          const lastDebtYear =
            drawdown.debtPaymentsByYear.size === 0
              ? null
              : Math.max(...drawdown.debtPaymentsByYear.keys());

          for (const row of drawdown.rows) {
            const year = Number(row.values["timeline.year"] ?? 0);
            const factor = inflationFactorForYear(
              input.assumptions.inflationRate,
              year,
              drawdown.baseCalendarYear,
            );
            const paymentForYear =
              drawdown.debtPaymentsByYear.get(year) ?? 0;
            const expected = target * factor + paymentForYear;
            assertClose(
              Number(row.values["series.targetNet"] ?? 0),
              expected,
              `targetNet ${year}`,
              1e-6,
            );

            if (target === 0) {
              if (paymentForYear !== 0) {
                throw new Error("no-target plan gained a debt payment");
              }
            }
            if (lastDebtYear !== null && year > lastDebtYear) {
              if (paymentForYear !== 0) {
                throw new Error("debt payment after its final year");
              }
            }
          }
        },
      ),
    );
  });
});
