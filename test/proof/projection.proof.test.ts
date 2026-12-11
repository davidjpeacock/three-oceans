import { describe, expect, it } from "vitest";

import { buildDebtModel } from "../../src/model/debt";
import {
  buildProjection,
  projectionBalanceAt,
} from "../../src/model/projection";
import type { Account } from "../../src/schema/scenario";
import {
  PAYMENT_FREQUENCIES,
  monthlyPaymentEquivalent,
  type PaymentFrequency,
} from "../../src/model/payments";
import {
  compoundBalance,
  referenceProjectionSeries,
} from "./reference/projection";
import {
  TODAY,
  account,
  baseScenario,
  event,
  loan,
} from "../fixtures/scenarios";
import { assertProofClose } from "./tolerance";

const NO_EXTENSION = {
  birthDate: "2020-06-15",
  planStartAge: 50,
  planEndAge: 55,
} as const;

function oneAccountProjection(
  startBalance: number,
  contributionAmount: number,
  annualReturn: number,
  months: number,
  events: ReturnType<typeof event>[] = [],
  contributionFrequency: PaymentFrequency = "Monthly",
) {
  return buildProjection(
    baseScenario({
      ...NO_EXTENSION,
      horizon: { length: months, unit: "Months" },
      accounts: [
        account("a_1", "RRSP", {
          startBalance,
          contributionAmount,
          contributionFrequency,
          annualReturn,
        }),
      ],
      events,
    }),
    TODAY,
  );
}

describe("projection proof: closed forms", () => {
  it("matches compound growth with no cash flow", () => {
    for (const startBalance of [0, 1_000, 1_000_000]) {
      for (const annualReturn of [-1, -0.5, 0, 0.05, 0.12]) {
        for (const months of [1, 6, 12, 60]) {
          const projection = oneAccountProjection(
            startBalance,
            0,
            annualReturn,
            months,
          );
          for (let month = 1; month <= months; month += 1) {
            assertProofClose(
              projection.months[month - 1]?.balances.a_1 ?? 0,
              compoundBalance(startBalance, 0, annualReturn, month),
              `no-flow balance ${startBalance}/${annualReturn}/${month}`,
            );
          }
        }
      }
    }
  });

  it("matches the annuity-due closed form for constant contributions", () => {
    for (const startBalance of [0, 1_000]) {
      for (const contributionAmount of [100, 500]) {
        for (const annualReturn of [0, 0.05, 0.12]) {
          for (const months of [1, 12, 60]) {
            const projection = oneAccountProjection(
              startBalance,
              contributionAmount,
              annualReturn,
              months,
            );
            for (let month = 1; month <= months; month += 1) {
              assertProofClose(
                projection.months[month - 1]?.balances.a_1 ?? 0,
                compoundBalance(
                  startBalance,
                  contributionAmount,
                  annualReturn,
                  month,
                ),
                `annuity balance ${startBalance}/${contributionAmount}/${annualReturn}/${month}`,
              );
            }
          }
        }
      }
    }
  });

  it("stops RRSP contributions after the conversion year", () => {
    const projection = buildProjection(
      baseScenario({
        birthDate: "1955-06-15",
        planStartAge: 75,
        rrspConversionAge: 71,
        horizon: { length: 10, unit: "Years" },
        accounts: [
          account("a_1", "RRSP", {
            startBalance: 0,
            contributionAmount: 100,
            contributionFrequency: "Monthly",
            annualReturn: 0,
          }),
        ],
      }),
      TODAY,
    );
    const december = projection.ymIndex.get("2026-12");
    const january = projection.ymIndex.get("2027-01");
    if (december === undefined || january === undefined) {
      throw new Error("missing projection month");
    }
    assertProofClose(
      projection.months[december]?.balances.a_1 ?? 0,
      11 * 100,
      "RRSP conversion year balance",
    );
    assertProofClose(
      projection.months[january]?.balances.a_1 ?? 0,
      11 * 100,
      "RRSP balance after conversion",
    );
    assertProofClose(
      projection.months[january]?.netFlows.a_1 ?? 0,
      0,
      "RRSP flow after conversion",
    );
  });

  it("matches the monthly equivalent for non-monthly contributions", () => {
    for (const frequency of PAYMENT_FREQUENCIES) {
      const monthly = monthlyPaymentEquivalent(500, frequency);
      const projection = oneAccountProjection(
        0,
        500,
        0.06,
        24,
        [],
        frequency,
      );
      for (let month = 1; month <= 24; month += 1) {
        assertProofClose(
          projection.months[month - 1]?.balances.a_1 ?? 0,
          compoundBalance(0, monthly, 0.06, month),
          `cadence balance ${frequency}/${month}`,
        );
      }
    }
  });

  it("applies flows at the start of the month before growth", () => {
    const projection = oneAccountProjection(1_000, 100, 0.12, 1);
    const rate = Math.pow(1.12, 1 / 12) - 1;
    assertProofClose(
      projection.months[0]?.balances.a_1 ?? 0,
      (1_000 + 100) * (1 + rate),
      "start-of-month growth",
    );
    assertProofClose(
      projection.months[0]?.netFlows.a_1 ?? 0,
      100,
      "first-month net flow",
    );
  });

  it("compounds employee and employer DC contributions together", () => {
    for (const annualReturn of [0, 0.06]) {
      for (const months of [1, 12, 60]) {
        const projection = buildProjection(
          baseScenario({
            ...NO_EXTENSION,
            horizon: { length: months, unit: "Months" },
            accounts: [
              account("a_1", "DC", {
                conversion: "LIF",
                startBalance: 1_000,
                contributionAmount: 100,
                contributionFrequency: "Monthly",
                employerContributionAmount: 50,
                annualReturn,
              }),
            ],
          }),
          TODAY,
        );
        for (let month = 1; month <= months; month += 1) {
          assertProofClose(
            projection.months[month - 1]?.balances.a_1 ?? 0,
            compoundBalance(1_000, 150, annualReturn, month),
            `DC employer balance ${annualReturn}/${month}`,
          );
        }
      }
    }
  });

  it("converts salary percentages into a constant monthly flow", () => {
    const projection = buildProjection(
      baseScenario({
        ...NO_EXTENSION,
        horizon: { length: 12, unit: "Months" },
        accounts: [
          account("a_1", "DC", {
            conversion: "LIF",
            startBalance: 0,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            employerContributionAmount: 0,
            pensionableEarnings: 100_000,
            contributionBasis: "Percent",
            employeeContributionPercent: 0.05,
            employerContributionPercent: 0.06,
            annualReturn: 0,
          }),
        ],
      }),
      TODAY,
    );
    const monthly = (100_000 * 0.11) / 12;
    for (let month = 1; month <= 12; month += 1) {
      assertProofClose(
        projection.months[month - 1]?.balances.a_1 ?? 0,
        monthly * month,
        `percentage flow ${month}`,
      );
    }
  });

  it("pays the employer cap once per calendar year", () => {
    const projection = buildProjection(
      baseScenario({
        ...NO_EXTENSION,
        horizon: { length: 12, unit: "Months" },
        accounts: [
          account("a_1", "DC", {
            conversion: "LIF",
            startBalance: 0,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            employerContributionAmount: 0,
            pensionableEarnings: 100_000,
            contributionBasis: "Percent",
            employerContributionPercent: 0.06,
            employerAnnualCap: 1_000,
            annualReturn: 0,
          }),
        ],
      }),
      TODAY,
    );
    const yearly = new Map<number, number>();
    projection.months.forEach((month) => {
      const year = Number(month.ym.slice(0, 4));
      yearly.set(year, (yearly.get(year) ?? 0) + (month.netFlows.a_1 ?? 0));
    });
    // $500 a month against a $1,000 cap: two payments in 2026, then the next
    // calendar year resets and pays two more.
    assertProofClose(yearly.get(2026) ?? 0, 1_000, "2026 capped employer");
    assertProofClose(yearly.get(2027) ?? 0, 1_000, "2027 reset employer");
  });
});

describe("projection proof: event timing", () => {
  it("applies an event in the projection start month and ignores the current month", () => {
    const projection = oneAccountProjection(1_000, 100, 0.12, 6, [
      event("e_current", "2026-01", 9_999, "a_1"),
      event("e_first", "2026-02", 500, "a_1"),
      event("e_third", "2026-04", -200, "a_1"),
    ]);
    const reference = referenceProjectionSeries(1_000, 100, 0.12, 6, [
      { month: 1, amount: 500 },
      { month: 3, amount: -200 },
    ]);
    reference.forEach((expected, index) => {
      assertProofClose(
        projection.months[index]?.balances.a_1 ?? 0,
        expected,
        `event timing month ${index + 1}`,
      );
    });
  });

  it("sums multiple events in the same month and account", () => {
    const projection = oneAccountProjection(0, 0, 0, 1, [
      event("e_1", "2026-02", 300, "a_1"),
      event("e_2", "2026-02", 200, "a_1"),
    ]);
    expect(projection.months[0]?.balances.a_1).toBe(500);
    expect(projection.months[0]?.netFlows.a_1).toBe(500);
  });

  it("floors a negative flow at zero and does not accrue growth on it", () => {
    const projection = oneAccountProjection(1_000, 0, 0.12, 2, [
      event("e_1", "2026-02", -5_000, "a_1"),
    ]);
    expect(projection.months[0]?.balances.a_1).toBe(0);
    expect(projection.months[0]?.netFlows.a_1).toBe(-1_000);
    expect(projection.months[0]?.growth.a_1).toBe(0);
    expect(projection.months[1]?.balances.a_1).toBe(0);
  });
});

describe("projection proof: rollover conservation", () => {
  const accounts: Account[] = [
    account("a_1", "TFSA", {
      startBalance: 1_000,
      contributionAmount: 0,
      contributionFrequency: "Monthly",
      annualReturn: 0.05,
    }),
    account("a_2", "RRSP", {
      startBalance: 2_000,
      contributionAmount: 0,
      contributionFrequency: "Monthly",
      annualReturn: 0.05,
    }),
  ];

  it("adds exactly the debt rollover allocation to each account", () => {
    const debt = buildDebtModel(
      baseScenario({
        ...NO_EXTENSION,
        horizon: { length: 600, unit: "Months" },
        accounts,
        debts: {
          loans: [loan("l_1", { balance: 1_000, paymentAmount: 100, rate: 0 })],
          topUpAmount: 0,
          topUpFrequency: "Monthly",
          rollover: { enabled: true, account: "Proportional", vehicle: "Any" },
        },
      }),
      TODAY,
    );
    const projection = buildProjection(
      baseScenario({
        ...NO_EXTENSION,
        horizon: { length: 600, unit: "Months" },
        accounts,
        debts: {
          loans: [loan("l_1", { balance: 1_000, paymentAmount: 100, rate: 0 })],
          topUpAmount: 0,
          topUpFrequency: "Monthly",
          rollover: { enabled: true, account: "Proportional", vehicle: "Any" },
        },
      }),
      TODAY,
      debt.rollover.projection,
    );

    for (const month of projection.months) {
      const allocation = debt.rollover.allocationsByYm[month.ym] ?? {};
      for (const entry of accounts) {
        assertProofClose(
          month.netFlows[entry.id] ?? 0,
          allocation[entry.id] ?? 0,
          `rollover net flow ${month.ym}/${entry.id}`,
        );
      }
      assertProofClose(
        Object.values(month.netFlows).reduce((sum, value) => sum + value, 0),
        Object.values(allocation).reduce((sum, value) => sum + value, 0),
        `rollover month total ${month.ym}`,
      );
    }
  });

  it("keeps accountBalances and projectionBalanceAt aligned with every month", () => {
    const projection = oneAccountProjection(1_000, 100, 0.12, 12);
    projection.months.forEach((month, index) => {
      assertProofClose(
        projection.accountBalances.get("a_1")?.[index] ?? 0,
        month.balances.a_1 ?? 0,
        `accountBalances alignment ${index}`,
      );
      assertProofClose(
        projectionBalanceAt(projection, "a_1", month.ym) ?? 0,
        month.balances.a_1 ?? 0,
        `projectionBalanceAt ${month.ym}`,
      );
    });
    expect(projectionBalanceAt(projection, "a_1", "2000-01")).toBeUndefined();
    expect(projectionBalanceAt(projection, "missing", "2026-02")).toBeUndefined();
  });
});

describe("projection proof: horizon and opening balances", () => {
  it("extends to the drawdown opening month", () => {
    const projection = buildProjection(
      baseScenario({
        planStartAge: 65,
        planEndAge: 70,
        horizon: { length: 1, unit: "Months" },
        accounts: [
          account("a_1", "RRSP", {
            startBalance: 1_000,
            contributionAmount: 100,
            contributionFrequency: "Monthly",
            annualReturn: 0.12,
          }),
        ],
      }),
      TODAY,
    );
    expect(projection.months).toHaveLength(120);
    expect(projection.matchingJanIndex).toBe(119);
    assertProofClose(
      projection.openingBalances.a_1 ?? 0,
      compoundBalance(1_000, 100, 0.12, 120),
      "opening balance at drawdown",
    );
  });

  it("uses the last projected month for a projection-only horizon", () => {
    const projection = buildProjection(
      baseScenario({
        birthDate: "1970-06-15",
        planStartAge: 65,
        planEndAge: 70,
        horizon: { length: 3, unit: "Months" },
        accounts: [
          account("a_1", "Non-Registered", {
            startBalance: 1_000,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            annualReturn: 0.12,
          }),
        ],
      }),
      TODAY,
    );
    expect(projection.retired).toBe(false);
    expect(projection.months).toHaveLength(3);
    expect(projection.matchingJanIndex).toBe(-1);
    expect(projection.openingBalanceSource).toBe("horizon-end");
    assertProofClose(
      projection.openingBalances.a_1 ?? 0,
      compoundBalance(1_000, 0, 0.12, 3),
      "projection-only horizon end",
    );
  });

  it("opens a retired drawdown plan at today's balances", () => {
    const projection = buildProjection(
      baseScenario({
        birthDate: "1970-06-15",
        planStartAge: 50,
        planEndAge: 70,
        horizon: { length: 3, unit: "Months" },
        accounts: [
          account("a_1", "RRSP", {
            startBalance: 1_000,
            contributionAmount: 100,
            contributionFrequency: "Monthly",
            annualReturn: 0.12,
          }),
        ],
      }),
      TODAY,
    );
    expect(projection.retired).toBe(true);
    expect(projection.months).toEqual([]);
    expect(projection.openingBalanceSource).toBe("today");
    expect(projection.openingBalances.a_1).toBe(1_000);
  });
});

describe("projection proof: exhaustive small spaces", () => {
  it("matches the independent recurrence for one account", () => {
    for (const startBalance of [0, 1, 2, 3]) {
      for (const contributionAmount of [0, 1, 2]) {
        for (const annualReturn of [0, 0.12]) {
          for (const months of [1, 2, 3, 4, 5, 6]) {
            const projection = oneAccountProjection(
              startBalance,
              contributionAmount,
              annualReturn,
              months,
            );
            const reference = referenceProjectionSeries(
              startBalance,
              contributionAmount,
              annualReturn,
              months,
            );
            reference.forEach((expected, index) => {
              assertProofClose(
                projection.months[index]?.balances.a_1 ?? 0,
                expected,
                `one-account ${startBalance}/${contributionAmount}/${annualReturn}/${months}/${index}`,
              );
            });
          }
        }
      }
    }
  });

  it("matches the independent recurrence for two accounts with events", () => {
    for (const firstStart of [0, 1, 2]) {
      for (const secondStart of [0, 2]) {
        for (const firstContribution of [0, 1]) {
          for (const secondContribution of [0, 1]) {
            for (const firstReturn of [0, 0.12]) {
              for (const secondReturn of [0, 0.12]) {
                for (const months of [1, 2, 4]) {
                  const first = account("a_1", "RRSP", {
                    startBalance: firstStart,
                    contributionAmount: firstContribution,
                    contributionFrequency: "Monthly",
                    annualReturn: firstReturn,
                  });
                  const second = account("a_2", "TFSA", {
                    startBalance: secondStart,
                    contributionAmount: secondContribution,
                    contributionFrequency: "Monthly",
                    annualReturn: secondReturn,
                  });
                  const projection = buildProjection(
                    baseScenario({
                      ...NO_EXTENSION,
                      horizon: { length: months, unit: "Months" },
                      accounts: [first, second],
                      events: [
                        event("e_1", "2026-02", 1, "a_1"),
                        event("e_2", "2026-03", -1, "a_2"),
                      ],
                    }),
                    TODAY,
                  );
                  const firstReference = referenceProjectionSeries(
                    firstStart,
                    firstContribution,
                    firstReturn,
                    months,
                    [{ month: 1, amount: 1 }],
                  );
                  const secondReference = referenceProjectionSeries(
                    secondStart,
                    secondContribution,
                    secondReturn,
                    months,
                    [{ month: 2, amount: -1 }],
                  );

                  for (let index = 0; index < months; index += 1) {
                    assertProofClose(
                      projection.months[index]?.balances.a_1 ?? 0,
                      firstReference[index] ?? 0,
                      `two-account a_1 ${index}`,
                    );
                    assertProofClose(
                      projection.months[index]?.balances.a_2 ?? 0,
                      secondReference[index] ?? 0,
                      `two-account a_2 ${index}`,
                    );
                  }
                }
              }
            }
          }
        }
      }
    }
  });
});
