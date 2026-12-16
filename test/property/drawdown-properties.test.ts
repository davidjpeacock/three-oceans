import fc from "fast-check";
import { describe, it } from "vitest";

import { buildDrawdown } from "../../src/model/drawdown";
import { inflationFactorForYear } from "../../src/model/dates";
import { entersDrawdown } from "../../src/model/inclusion";
import { buildProjection } from "../../src/model/projection";
import { createEmptyScenario } from "../../src/schema/defaults";
import {
  ACCOUNT_TYPES,
  type Account,
  type Scenario,
} from "../../src/schema/scenario";
import { account, baseScenario, pension } from "../fixtures/scenarios";
import { assertClose, runProperty, sum } from "./property-helpers";

const TODAY = "2026-01-15";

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

function scenario(
  rrspBalance: number,
  tfsaBalance: number,
  desiredIncome: number,
  rrspReturn: number,
  tfsaReturn: number,
): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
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
      horizon: { length: 25, unit: "Years" },
      desiredAfterTaxIncome: desiredIncome,
      desiredIncomeUnit: "Annual",
      inflationRate: 0.02,
    },
    accounts: [
      account("a_1", "RRSP", {
        name: "Personal RRSP",
        startBalance: rrspBalance,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: rrspReturn,
      }),
      account("a_2", "TFSA", {
        name: "Personal TFSA",
        retirement: true,
        startBalance: tfsaBalance,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: tfsaReturn,
      }),
    ],
  };
}

type AllTypesInput = {
  types: Account["type"][];
  tfsaRetirement: boolean;
  dcConversion: "LIF" | "RRSP";
  balance: number;
  annualReturn: number;
  target: number;
  inflation: number;
  planEnd: number;
  cpp: number;
  oas: number;
  dbPension: number;
};

function allTypesScenario(input: AllTypesInput): Scenario {
  const accounts = input.types.map((type, index): Account => {
    const id = `a_${index + 1}`;
    const common = {
      owner: "person_1",
      startBalance: input.balance,
      contributionAmount: 0,
      contributionFrequency: "Monthly" as const,
      annualReturn: input.annualReturn,
    };
    if (type === "TFSA") {
      return account(id, "TFSA", {
        ...common,
        retirement: input.tfsaRetirement,
      });
    }
    if (type === "DC") {
      return account(id, "DC", {
        ...common,
        employerContributionAmount: 0,
        conversion: input.dcConversion,
      });
    }
    if (type === "FHSA") {
      return account(id, "FHSA", {
        ...common,
        openedOn: "2024-05",
      });
    }
    return account(id, type, common);
  });
  return baseScenario({
    planStartAge: 65,
    planEndAge: input.planEnd,
    desiredAfterTaxIncome: input.target,
    desiredIncomeUnit: "Annual",
    inflationRate: input.inflation,
    cpp: { baseAt65: input.cpp, startAge: 65 },
    oas: { baseAt65: input.oas, startAge: 65 },
    accounts,
    pensions: [
      pension("p_db", {
        startAge: 65,
        benefitAmount: input.dbPension,
        benefitUnit: "Annual",
        indexingShare: 0.5,
      }),
    ],
  });
}

describe("drawdown property invariants", () => {
  const balance = fc.integer({ min: 0, max: 2000000 });
  const tfsaBalance = fc.integer({ min: 0, max: 1000000 });
  const desired = fc.integer({ min: 0, max: 300000 });
  const annualReturn = fc.integer({ min: 0, max: 800 }).map((value) => value / 10000);

  it("adds a one-off expense only to its containing drawdown year", () => {
    const amount = fc.integer({ min: 0, max: 100000 });
    runProperty(
      fc.property(
        balance,
        tfsaBalance,
        desired,
        annualReturn,
        annualReturn,
        amount,
        (rrspBalance, tfBalance, desiredIncome, rrspReturn, tfsaReturn, oneOff) => {
          const base = scenario(
            rrspBalance,
            tfBalance,
            desiredIncome,
            rrspReturn,
            tfsaReturn,
          );
          const withExpense: Scenario = {
            ...base,
            oneOffExpenses: [
              { id: "x_1", date: "2040-06-15", amount: oneOff },
            ],
          };
          const baseRows = buildDrawdown(
            base,
            TODAY,
            buildProjection(base, TODAY),
          ).rows;
          const expenseRows = buildDrawdown(
            withExpense,
            TODAY,
            buildProjection(withExpense, TODAY),
          ).rows;
          const factor = inflationFactorForYear(0.02, 2040, 2026);
          baseRows.forEach((row, index) => {
            const year = Number(row.values["timeline.year"]);
            const delta =
              Number(expenseRows[index]?.values["series.targetNet"] ?? 0) -
              Number(row.values["series.targetNet"] ?? 0);
            assertClose(
              delta,
              year === 2040 ? oneOff * factor : 0,
              "one-off target delta",
            );
          });
        },
      ),
    );
  });

  it("conserves gross, tax, net, and ending balances", () => {
    runProperty(
      fc.property(
        balance,
        tfsaBalance,
        desired,
        annualReturn,
        annualReturn,
        (rrspBalance, tfBalance, desiredIncome, rrspReturn, tfsaReturn) => {
          const input = scenario(
            rrspBalance,
            tfBalance,
            desiredIncome,
            rrspReturn,
            tfsaReturn,
          );
          const projection = buildProjection(input, TODAY);
          const drawdown = buildDrawdown(input, TODAY, projection);
          if (drawdown.rows.length !== drawdown.drawdownYearCount) {
            throw new Error("row count does not match drawdownYearCount");
          }
          if (drawdown.endAge - drawdown.startAge + 1 !== drawdown.rows.length) {
            throw new Error("row count does not match the age span");
          }

          for (const row of drawdown.rows) {
            const gross = Number(row.values["summary.totalGross"] ?? 0);
            const tax = Number(row.values["summary.tax"] ?? 0);
            const net = Number(row.values["summary.netIncome"] ?? 0);
            const totalEnd = Number(row.values["summary.totalEndBalance"] ?? 0);
            const lifEnd = Number(row.values["series.lifEndBalance"] ?? 0);
            const rrifEnd = Number(row.values["series.rrifEndBalance"] ?? 0);
            const rrspEnd = Number(row.values["series.rrspEndBalance"] ?? 0);
            const unlockedLiraEnd = Number(
              row.values["series.unlockedLiraEndBalance"] ?? 0,
            );
            const tfsaEnd = Number(row.values["series.tfsaEndBalance"] ?? 0);
            const tfsaStart = Number(row.values["account.a_2.startBalance"] ?? 0);
            const tfsaWithdrawal = Number(
              row.values["account.a_2.withdrawal"] ?? 0,
            );

            [
              gross,
              tax,
              net,
              totalEnd,
              lifEnd,
              rrifEnd,
              rrspEnd,
              unlockedLiraEnd,
              tfsaEnd,
            ].forEach((value) => {
              if (!Number.isFinite(value)) {
                throw new Error("non-finite drawdown value");
              }
            });

            assertClose(net, gross - tax, "net = gross - tax", 1e-6);
            assertClose(
              totalEnd,
              lifEnd + rrifEnd + rrspEnd + unlockedLiraEnd + tfsaEnd,
              "total ending balance",
              1e-6,
            );
            if (gross < -1e-9 || tax < -1e-9 || net < -1e-9) {
              throw new Error("negative gross, tax, or net income");
            }
            if (
              totalEnd < -1e-9 ||
              lifEnd < -1e-9 ||
              rrifEnd < -1e-9 ||
              rrspEnd < -1e-9 ||
              unlockedLiraEnd < -1e-9
            ) {
              throw new Error("negative ending balance");
            }
            if (tfsaWithdrawal < -1e-9 || tfsaWithdrawal > tfsaStart + 1e-6) {
              throw new Error("TFSA withdrawal exceeds starting balance");
            }
          }

          return true;
        },
      ),
      { numRuns: 50 },
    );
  });

  it("conserves every account type and derives drawdown membership", () => {
    const allTypesInput = fc.record({
      types: fc.array(fc.constantFrom(...ACCOUNT_TYPES), {
        minLength: 1,
        maxLength: 6,
      }),
      tfsaRetirement: fc.boolean(),
      dcConversion: fc.constantFrom("LIF" as const, "RRSP" as const),
      balance: fc.double({
        min: 0,
        max: 1_000_000,
        noNaN: true,
        noDefaultInfinity: true,
      }),
      annualReturn: fc.double({
        min: 0,
        max: 0.08,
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
        max: 0.04,
        noNaN: true,
        noDefaultInfinity: true,
      }),
      planEnd: fc.integer({ min: 70, max: 90 }),
      cpp: fc.double({
        min: 0,
        max: 15_000,
        noNaN: true,
        noDefaultInfinity: true,
      }),
      oas: fc.double({
        min: 0,
        max: 12_000,
        noNaN: true,
        noDefaultInfinity: true,
      }),
      dbPension: fc.double({
        min: 0,
        max: 40_000,
        noNaN: true,
        noDefaultInfinity: true,
      }),
    });

    runProperty(
      fc.property(allTypesInput, (generated) => {
        const input = allTypesScenario(generated);
        const projection = buildProjection(input, TODAY);
        const drawdown = buildDrawdown(input, TODAY, projection);
        if (drawdown.empty) throw new Error("drawdown unexpectedly empty");
        if (drawdown.rows.length !== drawdown.drawdownYearCount) {
          throw new Error("row count does not match drawdownYearCount");
        }
        if (drawdown.endAge - drawdown.startAge + 1 !== drawdown.rows.length) {
          throw new Error("row count does not match the age span");
        }

        const expectedSources = new Set(
          input.accounts.filter(entersDrawdown).map((entry) => entry.id),
        );
        const actualSources = new Set(
          drawdown.accounts.map((entry) => entry.sourceAccountId),
        );
        expectedSources.forEach((id) => {
          if (!actualSources.has(id)) {
            throw new Error(`missing drawdown account ${id}`);
          }
        });
        actualSources.forEach((id) => {
          if (!expectedSources.has(id)) {
            throw new Error(`unexpected drawdown account ${id}`);
          }
        });

        drawdown.rows.forEach((row) => {
          const gross = numeric(row, "summary.totalGross");
          const tax = numeric(row, "summary.tax");
          const net = numeric(row, "summary.netIncome");
          const portfolio = numeric(row, "summary.portfolioWithdrawal");
          const government = numeric(row, "gov.total");
          const dbPension = numeric(row, "pension.total");
          const accountEnd = sum(
            drawdown.accounts.map((entry) =>
              numeric(row, `account.${entry.key}.endBalance`),
            ),
          );

          assertClose(net, gross - tax, "net = gross - tax", 1e-6);
          assertClose(
            government,
            numeric(row, "gov.cpp") +
              numeric(row, "gov.oas") +
              numeric(row, "gov.gis"),
            "government total",
            1e-6,
          );
          assertClose(
            gross,
            portfolio + government + dbPension,
            "gross conservation",
            1e-6,
          );
          assertClose(
            dbPension,
            numeric(row, "series.dbPension"),
            "pension series total",
            1e-6,
          );
          assertClose(
            numeric(row, "summary.totalEndBalance"),
            accountEnd,
            "drawdown account ending sum",
            1e-6,
          );

          drawdown.accounts.forEach((entry) => {
            const base = `account.${entry.key}`;
            const start = numeric(row, `${base}.startBalance`);
            const end = numeric(row, `${base}.endBalance`);
            const withdrawn =
              entry.type === "TFSA"
                ? numeric(row, `${base}.withdrawal`)
                : entry.type === "RDSP"
                  ? numeric(row, `${base}.ldapMin`) +
                    numeric(row, `${base}.extraDraw`) +
                    numeric(row, `${base}.overflowDraw`)
                  : entry.type === "RRSP" || entry.type === "RRIF"
                    ? numeric(row, `${base}.craMin`) +
                      numeric(row, `${base}.extraDraw`) +
                      numeric(row, `${base}.overflowDraw`)
                    : numeric(row, `${base}.minDraw`) +
                      numeric(row, `${base}.extraDraw`) +
                      numeric(row, `${base}.overflowDraw`);

            if (
              !Number.isFinite(start) ||
              !Number.isFinite(end) ||
              start < -1e-6 ||
              end < -1e-6
            ) {
              throw new Error(`invalid balance for ${entry.key}`);
            }
            if (withdrawn < -1e-6 || withdrawn > start + 1e-6) {
              throw new Error(
                `withdrawal ${withdrawn} exceeds ${start} for ${entry.key}`,
              );
            }
            assertClose(
              end,
              Math.max(0, (start - withdrawn) * (1 + entry.annualReturn)),
              `account continuity for ${entry.key}`,
              1e-6,
            );

            if (entry.type === "LIF" || entry.type === "LIRA") {
              const minimum = numeric(row, `${base}.minDraw`);
              const maximum = numeric(row, `${base}.maxDraw`);
              if (minimum < -1e-6 || maximum < minimum - 1e-6) {
                throw new Error(
                  `invalid LIF bounds for ${entry.key}: ${minimum}/${maximum}`,
                );
              }
              if (maximum > start + 1e-6) {
                throw new Error(`LIF maximum exceeds starting balance`);
              }
            }
          });
        });
      }),
      { numRuns: 40 },
    );
  });
});
