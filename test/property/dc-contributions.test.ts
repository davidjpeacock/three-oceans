import fc from "fast-check";
import { describe, it } from "vitest";

import {
  dcContributionFlows,
  type DcAccount,
} from "../../src/model/dc-contributions";
import { buildProjection } from "../../src/model/projection";
import type { Account, Scenario } from "../../src/schema/scenario";
import { account, baseScenario } from "../fixtures/scenarios";
import { assertClose, runProperty } from "./property-helpers";

const salary = fc.double({
  min: 0,
  max: 300_000,
  noNaN: true,
  noDefaultInfinity: true,
});
const percent = fc.double({
  min: 0,
  max: 0.2,
  noNaN: true,
  noDefaultInfinity: true,
});
const cap = fc.double({
  min: 0,
  max: 50_000,
  noNaN: true,
  noDefaultInfinity: true,
});

function dcAccount(overrides: Partial<Account> = {}): DcAccount {
  const result = account("a_dc", "DC", {
    conversion: "LIF",
    startBalance: 0,
    monthlyContribution: 0,
    employerMonthlyContribution: 0,
    annualReturn: 0,
    ...overrides,
  });
  if (result.type !== "DC") throw new Error("expected a DC account");
  return result;
}

function scenario(entry: Account): Scenario {
  return baseScenario({
    accounts: [entry],
    horizon: { length: 13, unit: "Months" },
  });
}

describe("DC contribution property invariants", () => {
  it("annual employee contributions equal salary times percent", () => {
    runProperty(
      fc.property(salary, percent, (annualSalary, rate) => {
        const flows = dcContributionFlows(
          dcAccount({
            pensionableEarnings: annualSalary,
            employeeContributionBasis: "Percent",
            employeeContributionPercent: rate,
          }),
        );
        assertClose(
          flows.employeeMonthly * 12,
          annualSalary * rate,
          "annual employee contributions",
          1e-6,
        );
      }),
    );
  });

  it("keeps derived amounts non-negative", () => {
    runProperty(
      fc.property(salary, percent, cap, (annualSalary, rate, annualCap) => {
        const flows = dcContributionFlows(
          dcAccount({
            pensionableEarnings: annualSalary,
            employeeContributionBasis: "Percent",
            employeeContributionPercent: rate,
            employerContributionBasis: "Percent",
            employerContributionPercent: rate,
            employerAnnualCap: annualCap,
          }),
        );
        if (flows.employeeMonthly < 0 || flows.employerMonthly < 0) {
          throw new Error("negative monthly contribution");
        }
        if (flows.employerAnnualCap !== null && flows.employerAnnualCap < 0) {
          throw new Error("negative annual cap");
        }
      }),
    );
  });

  it("never pays more than the employer cap in a calendar year", () => {
    runProperty(
      fc.property(percent, cap, (rate, annualCap) => {
        const projection = buildProjection(
          scenario(
            dcAccount({
              pensionableEarnings: 100_000,
              employerContributionBasis: "Percent",
              employerContributionPercent: rate,
              employerAnnualCap: annualCap,
            }),
          ),
          "2026-12-15",
        );
        const byYear = new Map<number, number>();
        projection.months.forEach((month) => {
          const year = Number(month.ym.slice(0, 4));
          byYear.set(
            year,
            (byYear.get(year) ?? 0) + (month.netFlows["a_dc"] ?? 0),
          );
        });
        byYear.forEach((total, year) => {
          if (total > annualCap + 1e-6) {
            throw new Error(
              `employer paid ${total} in ${year}, above cap ${annualCap}`,
            );
          }
        });
      }),
    );
  });

  it("matches a dollar plan with an equivalent monthly amount", () => {
    runProperty(
      fc.property(salary, percent, (annualSalary, rate) => {
        const monthly = (annualSalary * rate) / 12;
        const percentPlan = buildProjection(
          scenario(
            dcAccount({
              pensionableEarnings: annualSalary,
              employeeContributionBasis: "Percent",
              employeeContributionPercent: rate,
            }),
          ),
          "2026-12-15",
        );
        const dollarPlan = buildProjection(
          scenario(
            dcAccount({
              monthlyContribution: monthly,
            }),
          ),
          "2026-12-15",
        );
        const percentBalance = percentPlan.months[11]?.balances["a_dc"] ?? 0;
        const dollarBalance = dollarPlan.months[11]?.balances["a_dc"] ?? 0;
        assertClose(
          percentBalance,
          dollarBalance,
          "equivalent-basis balance",
          1e-6,
        );
      }),
    );
  });
});
