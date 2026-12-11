import fc from "fast-check";
import { describe, it } from "vitest";

import { firstDrawdownYear } from "../../src/model/dates";
import { parseLocalDate } from "../../src/model/parse";
import { buildProjection } from "../../src/model/projection";
import { ACCOUNT_TYPES, type Account, type Scenario } from "../../src/schema/scenario";
import {
  TODAY,
  account,
  baseScenario,
  householdScenario,
} from "../fixtures/scenarios";
import { assertClose, runProperty } from "./property-helpers";

const money = fc.double({
  min: 0,
  max: 1_000_000,
  noNaN: true,
  noDefaultInfinity: true,
});
const contribution = fc.double({
  min: 0,
  max: 5_000,
  noNaN: true,
  noDefaultInfinity: true,
});
const annualReturn = fc.double({
  min: -0.2,
  max: 0.3,
  noNaN: true,
  noDefaultInfinity: true,
});

const accountArbitrary = fc
  .array(
    fc.record({
      type: fc.constantFrom(...ACCOUNT_TYPES),
      startBalance: money,
      contributionAmount: contribution,
      contributionFrequency: fc.constant("Monthly" as const),
      employerContributionAmount: contribution,
      annualReturn,
      retirement: fc.boolean(),
      conversion: fc.constantFrom("LIF" as const, "RRSP" as const),
      openedOn: fc.option(
        fc.constantFrom("2023-04", "2024-05", "2025-01"),
        { nil: undefined },
      ),
    }),
    { minLength: 1, maxLength: 5 },
  )
  .map((entries) =>
    entries.map((entry, index): Account => {
      const id = `a_${index + 1}`;
      const common = {
        owner: "person_1",
        startBalance: entry.startBalance,
        contributionAmount: entry.contributionAmount,
        contributionFrequency: "Monthly" as const,
        annualReturn: entry.annualReturn,
      };
      if (entry.type === "TFSA") {
        return account(id, "TFSA", {
          ...common,
          retirement: entry.retirement,
        });
      }
      if (entry.type === "DC") {
        return account(id, "DC", {
          ...common,
          employerContributionAmount: entry.employerContributionAmount,
          conversion: entry.conversion,
        });
      }
      if (entry.type === "FHSA") {
        return account(id, "FHSA", {
          ...common,
          ...(entry.openedOn ? { openedOn: entry.openedOn } : {}),
        });
      }
      return account(id, entry.type, common);
    }),
  );

function scenario(accounts: Account[]): Scenario {
  return baseScenario({
    accounts,
    horizon: { length: 25, unit: "Years" },
  });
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

        const previous = accounts.map((entry) => entry.startBalance);
        projection.months.forEach((month, monthIndex) => {
          let endSum = 0;
          let flowSum = 0;
          let growthSum = 0;

          accounts.forEach((entry, index) => {
            const end = month.balances[entry.id] ?? 0;
            const flow = month.netFlows[entry.id] ?? 0;
            const growth = month.growth[entry.id] ?? 0;
            const start = previous[index] ?? 0;

            if (!Number.isFinite(end) || end < -1e-9) {
              throw new Error(`negative or non-finite account balance: ${end}`);
            }
            assertClose(
              end,
              start + flow + growth,
              `account ${entry.id} end balance`,
            );

            previous[index] = end;
            endSum += end;
            flowSum += flow;
            growthSum += growth;
          });

          assertClose(month.portfolioBalance, endSum, "combined balance");
          assertClose(month.portfolioNetFlow, flowSum, "combined flow");
          assertClose(month.portfolioGrowth, growthSum, "combined growth");
          accounts.forEach((entry) => {
            assertClose(
              Number(projection.accountBalances.get(entry.id)?.[monthIndex] ?? 0),
              month.balances[entry.id] ?? 0,
              `accountBalances alignment for ${entry.id}`,
            );
          });
        });
      }),
    );
  });

  it("never produces a negative balance for a 0% return account", () => {
    runProperty(
      fc.property(accountArbitrary, (accounts) => {
        const zeroReturn = accounts.map((entry) => ({
          ...entry,
          annualReturn: 0,
        }));
        const projection = buildProjection(scenario(zeroReturn), TODAY);
        return projection.months.every((month) =>
          accounts.every(
            (entry) => (month.balances[entry.id] ?? 0) >= -1e-9,
          ),
        );
      }),
    );
  });

  it("opens from the drawdown January or the horizon end", () => {
    runProperty(
      fc.property(accountArbitrary, (accounts) => {
        const input = scenario(accounts);
        const projection = buildProjection(input, TODAY);
        const openingIndex =
          projection.openingBalanceSource === "drawdown"
            ? projection.matchingJanIndex
            : projection.months.length - 1;
        if (openingIndex < 0) {
          throw new Error("missing opening month");
        }
        const openingMonth = projection.months[openingIndex];
        if (!openingMonth) throw new Error("missing opening balance month");
        accounts.forEach((entry) => {
          assertClose(
            projection.openingBalances[entry.id] ?? 0,
            openingMonth.balances[entry.id] ?? 0,
            `opening balance for ${entry.id}`,
          );
        });
        if (
          projection.openingBalanceSource === "drawdown" &&
          projection.matchingJanIndex < 0
        ) {
          throw new Error("drawdown opening balance has no January month");
        }
      }),
    );
  });

  it("stops contributions at the RRSP conversion year or drawdown start", () => {
    const householdCase = fc.record({
      primaryBalance: money,
      partnerBalance: money,
      contribution,
    });

    runProperty(
      fc.property(householdCase, (input) => {
        const inputScenario = householdScenario({
          birthDate: "1970-06-15",
          planStartAge: 60,
          planEndAge: 90,
          horizon: { length: 35, unit: "Years" },
          accounts: [
            account("a_p1_rrsp", "RRSP", {
              owner: "person_1",
              startBalance: input.primaryBalance,
              contributionAmount: input.contribution,
              contributionFrequency: "Monthly",
              annualReturn: 0,
            }),
            account("a_p1_dc", "DC", {
              owner: "person_1",
              startBalance: input.primaryBalance,
              contributionAmount: input.contribution,
              contributionFrequency: "Monthly",
              employerContributionAmount: input.contribution,
              annualReturn: 0,
              conversion: "LIF",
            }),
            account("a_p1_tfsa", "TFSA", {
              owner: "person_1",
              startBalance: 1_000,
              contributionAmount: input.contribution,
              contributionFrequency: "Monthly",
              annualReturn: 0,
            }),
            account("a_p2_rrsp", "RRSP", {
              owner: "person_2",
              startBalance: input.partnerBalance,
              contributionAmount: input.contribution,
              contributionFrequency: "Monthly",
              annualReturn: 0,
            }),
            account("a_p2_tfsa", "TFSA", {
              owner: "person_2",
              startBalance: 1_000,
              contributionAmount: input.contribution,
              contributionFrequency: "Monthly",
              annualReturn: 0,
            }),
          ],
          partner: { planStartAge: 65, planEndAge: 88 },
          survivor: { spendingPercent: 0.7, cppSurvivorPercent: 0.6 },
        });
        const projection = buildProjection(inputScenario, TODAY);
        const stopYears = new Map(
          inputScenario.household.persons.map((person) => {
            const birthDate = parseLocalDate(person.birthDate);
            if (!birthDate) throw new Error("invalid birth date");
            return [
              person.id,
              {
                drawdownYear: firstDrawdownYear(
                  birthDate,
                  person.planStartAge,
                ),
                rrspStopYear: birthDate.year + person.rrspConversionAge,
              },
            ];
          }),
        );

        inputScenario.accounts.forEach((entry) => {
          const stops = stopYears.get(entry.owner);
          if (stops === undefined) throw new Error("missing owner");
          if (entry.type === "RRSP") {
            projection.contributionsByAccountYear
              .get(entry.id)
              ?.forEach((amount, year) => {
                if (year > stops.rrspStopYear && amount > 1e-9) {
                  throw new Error(
                    `contribution after RRSP conversion: ${entry.id} ${year}`,
                  );
                }
              });
          }
          projection.months.forEach((month) => {
            const year = Number(month.ym.slice(0, 4));
            const monthNumber = Number(month.ym.slice(5, 7));
            const allowed =
              entry.type === "RRSP"
                ? year <= stops.rrspStopYear
                : year < stops.drawdownYear ||
                  (year === stops.drawdownYear && monthNumber === 1);
            if (!allowed) {
              const flow = month.netFlows[entry.id] ?? 0;
              if (Math.abs(flow) > 1e-9) {
                throw new Error(
                  `flow after contribution stop: ${entry.id} ${month.ym}`,
                );
              }
            }
          });
        });
      }),
    );
  });
});
