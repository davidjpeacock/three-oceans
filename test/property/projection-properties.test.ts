import fc from "fast-check";
import { describe, it } from "vitest";

import { buildProjection } from "../../src/model/projection";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Account, Scenario } from "../../src/schema/scenario";
import { assertClose, runProperty } from "./property-helpers";

const TODAY = "2026-01-15";

const accountArbitrary = fc
  .array(
    fc.record({
      type: fc.constantFrom("RRSP", "TFSA", "DC", "Non-Registered"),
      startBalance: fc.integer({ min: 0, max: 1000000 }),
      monthlyContribution: fc.integer({ min: 0, max: 5000 }),
      employerMonthlyContribution: fc.integer({ min: 0, max: 1000 }),
      annualReturn: fc.integer({ min: -2000, max: 3000 }).map((value) => value / 10000),
    }),
    { minLength: 1, maxLength: 4 },
  )
  .map((entries) =>
    entries.map((entry, index): Account => {
      const base = {
        id: `a_${index + 1}`,
        name: `Account ${index + 1}`,
        vehicle: "VEQT",
        startBalance: entry.startBalance,
        monthlyContribution: entry.monthlyContribution,
        annualReturn: entry.annualReturn,
        type: entry.type,
      };
      if (entry.type === "TFSA") {
        return { ...base, type: "TFSA" as const, retirement: true } as Account;
      }
      if (entry.type === "DC") {
        return {
          ...base,
          type: "DC" as const,
          employerMonthlyContribution: entry.employerMonthlyContribution,
          conversion: "LIF" as const,
        } as Account;
      }
      return base as Account;
    }),
  );

function scenario(accounts: Account[]): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  return {
    ...base,
    assumptions: {
      ...base.assumptions,
      horizon: { length: 25, unit: "Years" },
    },
    accounts,
  };
}

describe("projection property invariants", () => {
  it("conserves per-account and combined balances", () => {
    runProperty(
      fc.property(accountArbitrary, (accounts) => {
        const projection = buildProjection(scenario(accounts), TODAY);
        if (projection.empty) throw new Error("projection unexpectedly empty");
        if (projection.months.length !== projection.totalMonths) {
          throw new Error("month count does not match totalMonths");
        }

        const previous = accounts.map((account) => account.startBalance);
        projection.months.forEach((month, monthIndex) => {
          let endSum = 0;
          let flowSum = 0;
          let growthSum = 0;

          accounts.forEach((account, index) => {
            const end = month.balances[account.id] ?? 0;
            const flow = month.netFlows[account.id] ?? 0;
            const growth = month.growth[account.id] ?? 0;
            const start = previous[index] ?? 0;

            if (!Number.isFinite(end) || end < -1e-9) {
              throw new Error(`negative or non-finite account balance: ${end}`);
            }
            assertClose(end, start + flow + growth, `account ${index} end balance`);

            previous[index] = end;
            endSum += end;
            flowSum += flow;
            growthSum += growth;
          });

          assertClose(month.portfolioBalance, endSum, "combined balance");
          assertClose(month.portfolioNetFlow, flowSum, "combined flow");
          assertClose(month.portfolioGrowth, growthSum, "combined growth");
          assertClose(
            Number(projection.accountBalances.get("a_1")?.[monthIndex] ?? 0),
            month.balances["a_1"] ?? 0,
            "accountBalances alignment",
          );
        });

        return true;
      }),
    );
  });

  it("never produces a negative balance for a 0% return account", () => {
    runProperty(
      fc.property(accountArbitrary, (accounts) => {
        const zeroReturn = accounts.map((account) => ({
          ...account,
          annualReturn: 0,
        }));
        const projection = buildProjection(scenario(zeroReturn), TODAY);
        return projection.months.every((month) =>
          accounts.every(
            (account) => (month.balances[account.id] ?? 0) >= -1e-9,
          ),
        );
      }),
    );
  });
});
