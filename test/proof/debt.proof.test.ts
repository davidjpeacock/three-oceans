import { describe, expect, it } from "vitest";

import { simulateDebtPayoff, type DebtSimulation } from "../../src/model/debt";
import { PAYMENT_FREQUENCIES } from "../../src/model/payments";
import type { Loan } from "../../src/schema/scenario";
import {
  referenceAmortizedBalance,
  referenceDebt,
  referenceZeroRateMonths,
  type ReferenceDebtResult,
} from "./reference/debt";
import { TODAY, loan } from "../fixtures/scenarios";
import { assertProofClose } from "./tolerance";

function compareSimulation(
  engine: DebtSimulation,
  reference: ReferenceDebtResult,
  label: string,
): void {
  expect(engine.rows.length, `${label}: row count`).toBe(reference.rows.length);
  expect(engine.monthsToPayoff, `${label}: months`).toBe(
    reference.monthsToPayoff,
  );
  expect(engine.totalMin, `${label}: total minimums`).toBe(reference.totalMin);
  expect(engine.topUp, `${label}: top-up`).toBe(reference.topUp);
  expect(engine.effectiveBudget, `${label}: budget`).toBe(
    reference.effectiveBudget,
  );
  expect(engine.finalBudget, `${label}: final budget`).toBe(
    reference.finalBudget,
  );
  expect(
    engine.totalWindfallScheduled,
    `${label}: scheduled windfalls`,
  ).toBe(reference.totalWindfallScheduled);

  reference.rows.forEach((expected, index) => {
    const actual = engine.rows[index];
    if (!actual) throw new Error(`${label}: missing row ${index}`);
    expect(actual.ym, `${label}: ym ${index}`).toBe(expected.ym);
    assertProofClose(
      actual.budget,
      expected.budget,
      `${label}: budget ${index}`,
    );
    assertProofClose(
      actual.totalPayment,
      expected.totalPayment,
      `${label}: payment ${index}`,
    );
    assertProofClose(
      actual.totalPrincipal,
      expected.totalPrincipal,
      `${label}: principal ${index}`,
    );
    assertProofClose(
      actual.totalInterest,
      expected.totalInterest,
      `${label}: interest ${index}`,
    );
    assertProofClose(
      actual.cumulativeInterest,
      expected.cumulativeInterest,
      `${label}: cumulative interest ${index}`,
    );
    assertProofClose(
      actual.remainingDebt,
      expected.remainingDebt,
      `${label}: remaining ${index}`,
    );

    expected.perLoan.forEach((expectedLoan, loanIndex) => {
      const actualLoan = actual.perLoan[loanIndex];
      if (!actualLoan) throw new Error(`${label}: missing loan row ${loanIndex}`);
      expect(actualLoan.loanId).toBe(expectedLoan.loanId);
      assertProofClose(
        actualLoan.paid,
        expectedLoan.paid,
        `${label}: loan paid ${loanIndex}`,
      );
      assertProofClose(
        actualLoan.principalPaid,
        expectedLoan.principal,
        `${label}: loan principal ${loanIndex}`,
      );
      assertProofClose(
        actualLoan.interestPaid,
        expectedLoan.interest,
        `${label}: loan interest ${loanIndex}`,
      );
      assertProofClose(
        actualLoan.endBalance,
        expectedLoan.endBalance,
        `${label}: loan balance ${loanIndex}`,
      );
    });
  });

  assertProofClose(
    engine.totalInterestPaid,
    reference.totalInterestPaid,
    `${label}: total interest`,
  );
}

describe("debt proof: closed forms", () => {
  it("follows the fixed-payment amortization identity before payoff", () => {
    const input = loan("l_1", {
      balance: 20_000,
      paymentMode: "Payment",
      paymentAmount: 650,
      paymentFrequency: "Monthly",
      rate: 0.12,
    });
    const result = simulateDebtPayoff([input], "Avalanche", 0, [], TODAY);

    for (let index = 0; index < result.rows.length - 1; index += 1) {
      const expected = referenceAmortizedBalance(
        20_000,
        0.12,
        650,
        index + 1,
      );
      assertProofClose(
        result.rows[index]?.remainingDebt ?? 0,
        expected,
        `amortized balance at month ${index + 1}`,
      );
    }
    expect(result.monthsToPayoff).toBeLessThan(360);
    expect(result.rows[result.rows.length - 1]?.remainingDebt).toBe(0);
    assertProofClose(
      result.totalInterestPaid,
      result.rows.reduce((sum, row) => sum + row.totalPayment, 0) - 20_000,
      "single-loan interest identity",
    );
  });

  it("pays a zero-rate balance in exactly balance / budget months", () => {
    const loans = [
      loan("l_1", { balance: 1_200, paymentAmount: 100, rate: 0 }),
      loan("l_2", { balance: 1_800, paymentAmount: 100, rate: 0 }),
    ];
    const result = simulateDebtPayoff(loans, "Avalanche", 50, [], TODAY);
    const expectedMonths = referenceZeroRateMonths(3_000, 250);

    expect(result.monthsToPayoff).toBe(expectedMonths);
    expect(result.totalInterestPaid).toBe(0);
    expect(result.rows[result.rows.length - 1]?.remainingDebt).toBe(0);
  });

  it("caps at 360 months when the budget cannot cover interest", () => {
    const result = simulateDebtPayoff(
      [loan("l_1", { balance: 10_000, paymentAmount: 100, rate: 0.24 })],
      "Avalanche",
      0,
      [],
      TODAY,
    );
    expect(result.rows).toHaveLength(360);
    expect(result.monthsToPayoff).toBe(360);
    expect(result.rows[359]?.remainingDebt).toBeGreaterThan(10_000);
  });
});

describe("debt proof: ordering", () => {
  it("routes the extra pool to the highest rate under avalanche", () => {
    const loans = [
      loan("l_high", { balance: 2_000, paymentAmount: 0, rate: 0.2 }),
      loan("l_low", { balance: 500, paymentAmount: 0, rate: 0.05 }),
    ];
    const result = simulateDebtPayoff(loans, "Avalanche", 100, [], TODAY);
    const first = result.rows[0];
    expect(first?.perLoan.find((entry) => entry.loanId === "l_high")?.paid).toBe(
      100,
    );
    expect(first?.perLoan.find((entry) => entry.loanId === "l_low")?.paid).toBe(
      0,
    );
  });

  it("routes the extra pool to the lowest balance under snowball", () => {
    const loans = [
      loan("l_high", { balance: 2_000, paymentAmount: 0, rate: 0.2 }),
      loan("l_low", { balance: 500, paymentAmount: 0, rate: 0.05 }),
    ];
    const result = simulateDebtPayoff(loans, "Snowball", 100, [], TODAY);
    const first = result.rows[0];
    expect(first?.perLoan.find((entry) => entry.loanId === "l_low")?.paid).toBe(
      100,
    );
    expect(first?.perLoan.find((entry) => entry.loanId === "l_high")?.paid).toBe(
      0,
    );
  });
});

describe("debt proof: conservation and cascade", () => {
  it("conserves payment, principal, interest, and remaining balance every month", () => {
    const cases = [
      { balance: 1_000, min: 50, rate: 0.12, topUp: 0 },
      { balance: 1_000, min: 0, rate: 0.24, topUp: 100 },
      { balance: 5_000, min: 500, rate: 0.18, topUp: 250 },
      { balance: 10_000, min: 100, rate: 0.24, topUp: 0 },
    ];
    for (const testCase of cases) {
      const result = simulateDebtPayoff(
        [loan("l_1", { balance: testCase.balance, paymentAmount: testCase.min, rate: testCase.rate })],
        "Avalanche",
        testCase.topUp,
        [],
        TODAY,
      );
      let previous = testCase.balance;
      for (const row of result.rows) {
        assertProofClose(
          row.remainingDebt,
          previous + row.totalInterest - row.totalPayment,
          "remaining-balance identity",
        );
        if (row.totalPayment >= row.totalInterest - 1e-9) {
          assertProofClose(
            row.totalPayment,
            row.totalPrincipal + row.totalInterest,
            "payment split",
          );
        } else {
          assertProofClose(row.totalPrincipal, 0, "negative-amortization principal");
        }
        assertProofClose(
          row.totalPayment,
          row.perLoan.reduce((sum, entry) => sum + entry.paid, 0),
          "per-loan payment sum",
        );
        assertProofClose(
          row.totalPrincipal,
          row.perLoan.reduce((sum, entry) => sum + entry.principalPaid, 0),
          "per-loan principal sum",
        );
        assertProofClose(
          row.totalInterest,
          row.perLoan.reduce((sum, entry) => sum + entry.interestPaid, 0),
          "per-loan interest sum",
        );
        assertProofClose(
          row.remainingDebt,
          row.perLoan.reduce((sum, entry) => sum + entry.endBalance, 0),
          "per-loan balance sum",
        );
        previous = row.remainingDebt;
      }
      assertProofClose(
        result.totalInterestPaid,
        result.rows.reduce((sum, row) => sum + row.totalInterest, 0),
        "cumulative interest total",
      );
    }
  });

  it("returns a targeted excess to the general pool without double interest", () => {
    const loans = [
      loan("l_1", { balance: 1_000, paymentAmount: 50, rate: 0.12 }),
      loan("l_2", { balance: 2_000, paymentAmount: 50, rate: 0.06 }),
    ];
    const lumpSums = [{ id: "ls_1", date: "2026-02-01", amount: 3_000, target: "l_1" }];
    const engine = simulateDebtPayoff(loans, "Avalanche", 0, lumpSums, TODAY);
    const reference = referenceDebt(loans, "Avalanche", 0, lumpSums, TODAY);

    compareSimulation(engine, reference, "targeted excess");
    expect(engine.monthsToPayoff).toBe(1);
    expect(engine.rows[0]?.remainingDebt).toBe(0);
    assertProofClose(
      engine.rows[0]?.totalPayment ?? 0,
      3_020,
      "targeted excess payment",
    );
  });

  it("routes an unmatched targeted sum into the general pool", () => {
    const loans = [
      loan("l_1", { balance: 1_000, paymentAmount: 50, rate: 0.12 }),
      loan("l_2", { balance: 500, paymentAmount: 50, rate: 0.06 }),
    ];
    const lumpSums = [{ id: "ls_1", date: "2026-02-01", amount: 2_000, target: "missing" }];
    const engine = simulateDebtPayoff(loans, "Avalanche", 0, lumpSums, TODAY);
    const reference = referenceDebt(loans, "Avalanche", 0, lumpSums, TODAY);

    compareSimulation(engine, reference, "unmatched target");
    expect(engine.monthsToPayoff).toBe(1);
    expect(engine.rows[0]?.remainingDebt).toBe(0);
  });
});

describe("debt proof: exhaustive small loan spaces", () => {
  it("matches the independent simulation for every recycling combination", () => {
    for (const firstBalance of [1, 2]) {
      for (const secondBalance of [1, 2]) {
        for (const firstMin of [0, 1]) {
          for (const secondMin of [0, 1]) {
            for (const firstRate of [0, 0.12]) {
              for (const secondRate of [0, 0.24]) {
                for (const topUp of [1]) {
                  for (const strategy of ["Avalanche", "Snowball"] as const) {
                    for (const firstRecycles of [true, false]) {
                      for (const secondRecycles of [true, false]) {
                        const loans: Loan[] = [
                          {
                            id: "l_1",
                            name: "l_1",
                            balance: firstBalance,
                            paymentMode: "Payment",
                            paymentAmount: firstMin,
                            paymentFrequency: "Monthly",
                            rate: firstRate,
                            recycleFreedPayment: firstRecycles,
                          },
                          {
                            id: "l_2",
                            name: "l_2",
                            balance: secondBalance,
                            paymentMode: "Payment",
                            paymentAmount: secondMin,
                            paymentFrequency: "Monthly",
                            rate: secondRate,
                            recycleFreedPayment: secondRecycles,
                          },
                        ];
                        const label = `${firstBalance}/${secondBalance}/${firstMin}/${secondMin}/${firstRate}/${secondRate}/${topUp}/${strategy}/${firstRecycles}/${secondRecycles}`;
                        compareSimulation(
                          simulateDebtPayoff(
                            loans,
                            strategy,
                            topUp,
                            [],
                            TODAY,
                          ),
                          referenceDebt(
                            loans,
                            strategy,
                            topUp,
                            [],
                            TODAY,
                          ),
                          label,
                        );
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  });

  it("matches the independent simulation across payment frequencies", () => {
    for (const frequency of PAYMENT_FREQUENCIES) {
      const loans = [
        loan("l_1", {
          balance: 20_000,
          paymentMode: "Payment",
          paymentAmount: 650,
          paymentFrequency: frequency,
          rate: 0.06,
        }),
      ];
      const engine = simulateDebtPayoff(loans, "Avalanche", 0, [], TODAY);
      const reference = referenceDebt(loans, "Avalanche", 0, [], TODAY);
      compareSimulation(engine, reference, frequency);
    }
  });

  it("matches the independent simulation for one and two loans", () => {
    const singles: Loan[] = [];
    for (const balance of [0, 1, 2, 3, 4]) {
      for (const paymentAmount of [0, 1, 2, 3]) {
        for (const rate of [0, 0.12, 0.24]) {
          for (const topUp of [0, 1, 2]) {
            for (const strategy of ["Avalanche", "Snowball"] as const) {
              const id = `s_${balance}_${paymentAmount}_${rate}_${topUp}_${strategy}`;
              singles.push({
                id,
                name: id,
                balance,
                paymentMode: "Payment",
                paymentAmount,
                paymentFrequency: "Monthly",
                rate,
                recycleFreedPayment: true,
              });
              const engine = simulateDebtPayoff(
                [singles[singles.length - 1] as Loan],
                strategy,
                topUp,
                [],
                TODAY,
              );
              const reference = referenceDebt(
                [singles[singles.length - 1] as Loan],
                strategy,
                topUp,
                [],
                TODAY,
              );
              compareSimulation(engine, reference, id);
            }
          }
        }
      }
    }

    for (const firstBalance of [1, 2, 3]) {
      for (const secondBalance of [1, 2, 3]) {
        for (const firstMin of [0, 1, 2]) {
          for (const secondMin of [0, 1, 2]) {
            for (const firstRate of [0, 0.12]) {
              for (const secondRate of [0, 0.24]) {
                for (const topUp of [0, 1]) {
                  for (const strategy of ["Avalanche", "Snowball"] as const) {
                    const loans: Loan[] = [
                      {
                        id: "l_1",
                        name: "l_1",
                        balance: firstBalance,
                        paymentMode: "Payment",
                        paymentAmount: firstMin,
                        paymentFrequency: "Monthly",
                        rate: firstRate,
                        recycleFreedPayment: true,
                      },
                      {
                        id: "l_2",
                        name: "l_2",
                        balance: secondBalance,
                        paymentMode: "Payment",
                        paymentAmount: secondMin,
                        paymentFrequency: "Monthly",
                        rate: secondRate,
                        recycleFreedPayment: true,
                      },
                    ];
                    const label = `${firstBalance}/${secondBalance}/${firstMin}/${secondMin}/${firstRate}/${secondRate}/${topUp}/${strategy}`;
                    const engine = simulateDebtPayoff(
                      loans,
                      strategy,
                      topUp,
                      [],
                      TODAY,
                    );
                    const reference = referenceDebt(
                      loans,
                      strategy,
                      topUp,
                      [],
                      TODAY,
                    );
                    compareSimulation(engine, reference, label);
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

describe("debt proof: term-mode loans", () => {
  it("matches the independent simulation for a monthly term loan", () => {
    const loans: Loan[] = [
      {
        id: "l_1",
        name: "Mortgage",
        balance: 500_000,
        paymentMode: "Term",
        amortizationTerm: 25,
        termUnit: "Years",
        paymentFrequency: "Monthly",
        rate: 0.05,
        recycleFreedPayment: true,
      },
    ];
    const engine = simulateDebtPayoff(loans, "Avalanche", 0, [], TODAY);
    const reference = referenceDebt(loans, "Avalanche", 0, [], TODAY);
    compareSimulation(engine, reference, "term monthly");
    expect(engine.monthsToPayoff).toBe(300);
  });

  it("matches the independent simulation for a bi-weekly term loan", () => {
    const loans: Loan[] = [
      {
        id: "l_1",
        name: "Mortgage",
        balance: 320_000,
        paymentMode: "Term",
        amortizationTerm: 18,
        termUnit: "Years",
        paymentFrequency: "BiWeekly",
        rate: 0.0419,
        recycleFreedPayment: true,
      },
    ];
    const engine = simulateDebtPayoff(loans, "Avalanche", 250, [], TODAY);
    const reference = referenceDebt(loans, "Avalanche", 250, [], TODAY);
    compareSimulation(engine, reference, "term bi-weekly");
  });
});
