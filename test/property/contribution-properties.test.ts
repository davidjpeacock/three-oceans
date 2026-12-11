import fc from "fast-check";
import { describe, it } from "vitest";

import { accountContributionFlows } from "../../src/model/contributions";
import { buildProjection } from "../../src/model/projection";
import {
  PAYMENT_FREQUENCIES,
  monthlyPaymentEquivalent,
} from "../../src/model/payments";
import { account, baseScenario, TODAY } from "../fixtures/scenarios";
import { assertClose, runProperty } from "./property-helpers";

const frequency = fc.constantFrom(...PAYMENT_FREQUENCIES);
const amount = fc.integer({ min: 0, max: 5_000 });
const months = fc.integer({ min: 1, max: 24 });

describe("contribution cadence property invariants", () => {
  it("keeps monthly contributions exact", () => {
    runProperty(
      fc.property(amount, (value) => {
        return monthlyPaymentEquivalent(value, "Monthly") === value;
      }),
    );
  });

  it("never lowers the monthly equivalent as the cadence quickens", () => {
    runProperty(
      fc.property(amount, (value) => {
        let previous = 0;
        for (const cadence of PAYMENT_FREQUENCIES) {
          const current = monthlyPaymentEquivalent(value, cadence);
          if (current < previous) return false;
          previous = current;
        }
        return true;
      }),
    );
  });

  it("matches the monthly equivalent in the projection flow", () => {
    runProperty(
      fc.property(amount, frequency, months, (value, cadence, count) => {
        const projection = buildProjection(
          baseScenario({
            horizon: { length: count, unit: "Months" },
            accounts: [
              account("a_1", "TFSA", {
                retirement: false,
                startBalance: 0,
                annualReturn: 0,
                contributionAmount: value,
                contributionFrequency: cadence,
              }),
            ],
          }),
          TODAY,
        );
        const expected =
          count * monthlyPaymentEquivalent(value, cadence);
        const actual = projection.months
          .slice(0, count)
          .reduce(
            (sum, month) => sum + (month.netFlows["a_1"] ?? 0),
            0,
          );
        assertClose(actual, expected, "contribution flow");
        return true;
      }),
    );
  });

  it("keeps DC percentage flows independent of cadence", () => {
    runProperty(
      fc.property(
        fc.integer({ min: 0, max: 200_000 }),
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: 0, max: 100 }),
        (salary, employeePercent, employerPercent) => {
          const flows = PAYMENT_FREQUENCIES.map((cadence) =>
            accountContributionFlows(
              account("a_dc", "DC", {
                startBalance: 0,
                annualReturn: 0,
                contributionBasis: "Percent",
                pensionableEarnings: salary,
                employeeContributionPercent: employeePercent / 100,
                employerContributionPercent: employerPercent / 100,
                contributionFrequency: cadence,
              }),
            ),
          );
          const first = flows[0];
          if (!first) return false;
          return flows.every(
            (entry) =>
              Math.abs(entry.employeeMonthly - first.employeeMonthly) <
                1e-9 &&
              Math.abs(entry.employerMonthly - first.employerMonthly) <
                1e-9,
          );
        },
      ),
    );
  });
});
