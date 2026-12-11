import { describe, expect, it } from "vitest";

import {
  allocateDebtRollover,
  buildDebtModel,
  evaluateRolloverMatch,
} from "../../src/model/debt";
import { buildProjection } from "../../src/model/projection";
import type { Account } from "../../src/schema/scenario";
import {
  referenceAllocateDebtRollover,
  referenceEvaluateRolloverMatch,
} from "./reference/rollover";
import { TODAY, account, baseScenario, loan } from "../fixtures/scenarios";
import { assertProofClose } from "./tolerance";

const ACCOUNT_SETS: Account[][] = [
  [account("a_1", "TFSA", { startBalance: 1_000, vehicle: "VEQT" })],
  [
    account("a_1", "RRSP", { startBalance: 5_000, vehicle: "VEQT" }),
    account("a_2", "TFSA", { startBalance: 1_000, vehicle: "XEQT" }),
  ],
  [
    account("a_1", "TFSA", { startBalance: 0, vehicle: "VEQT" }),
    account("a_2", "TFSA", { startBalance: 5_000, vehicle: "XEQT" }),
  ],
  [
    account("a_1", "RRSP", { startBalance: 0, vehicle: "VEQT" }),
    account("a_2", "Non-Registered", { startBalance: 0, vehicle: "XEQT" }),
  ],
  [
    account("a_1", "TFSA", { startBalance: 2_000, vehicle: "VEQT" }),
    account("a_2", "RRSP", { startBalance: 4_000, vehicle: "XEQT" }),
    account("a_3", "Non-Registered", { startBalance: 1_000, vehicle: "VEQT" }),
  ],
];

const TARGETS = ["Proportional", "a_1", "a_2", "missing"];
const VEHICLES = ["Any", "VEQT", "XEQT", "missing"];
const POOLS = [0, 1_000, 5_000];

function allocationValue(
  allocations: Readonly<Record<string, number>>,
  id: string,
): number {
  return allocations[id] ?? 0;
}

describe("rollover proof: target matching", () => {
  it("matches the independent rule across account and target spaces", () => {
    for (const accounts of ACCOUNT_SETS) {
      for (const target of TARGETS) {
        for (const vehicle of VEHICLES) {
          const engine = evaluateRolloverMatch(accounts, target, vehicle);
          const reference = referenceEvaluateRolloverMatch(
            accounts,
            target,
            vehicle,
          );
          expect(engine).toEqual(reference);
        }
      }
    }
  });

  it("treats Proportional/Any as the explicit no-target choice", () => {
    const accounts = ACCOUNT_SETS[1] ?? [];
    expect(evaluateRolloverMatch(accounts, "Proportional", "Any")).toEqual({
      isTargeted: false,
      isValid: true,
      matchedAccountIds: [],
      displayDesc: "Proportional",
      mismatchDesc: "",
    });
    expect(evaluateRolloverMatch(accounts, "proportional", "any")).toEqual(
      evaluateRolloverMatch(accounts, "Proportional", "Any"),
    );
  });

  it("never silently falls back for an explicit missing target", () => {
    const accounts = ACCOUNT_SETS[1] ?? [];
    const match = evaluateRolloverMatch(accounts, "a_404", "Any");
    expect(match.isTargeted).toBe(true);
    expect(match.isValid).toBe(false);
    expect(match.matchedAccountIds).toEqual([]);
    expect(match.mismatchDesc).toBe("a_404");
  });

  it("matches ids and vehicles case-insensitively", () => {
    expect(
      evaluateRolloverMatch(ACCOUNT_SETS[1] ?? [], "A_1", "veqt")
        .matchedAccountIds,
    ).toEqual(["a_1"]);
  });
});

describe("rollover proof: allocation conservation", () => {
  it("matches the independent allocation rule across account, target, and pool spaces", () => {
    for (const accounts of ACCOUNT_SETS) {
      for (const target of TARGETS) {
        for (const vehicle of VEHICLES) {
          const engineMatch = evaluateRolloverMatch(accounts, target, vehicle);
          const referenceMatch = referenceEvaluateRolloverMatch(
            accounts,
            target,
            vehicle,
          );
          for (const pool of POOLS) {
            const engine = allocateDebtRollover(accounts, pool, engineMatch);
            const reference = referenceAllocateDebtRollover(
              accounts,
              pool,
              referenceMatch,
            );
            const ids = new Set([
              ...Object.keys(engine),
              ...Object.keys(reference),
            ]);
            ids.forEach((id) => {
              assertProofClose(
                allocationValue(engine, id),
                allocationValue(reference, id),
                `${target}/${vehicle}/${pool}: ${id}`,
              );
            });
          }
        }
      }
    }
  });

  it("conserves the pool and never allocates negatively", () => {
    for (const accounts of ACCOUNT_SETS) {
      for (const target of TARGETS) {
        for (const vehicle of VEHICLES) {
          const match = evaluateRolloverMatch(accounts, target, vehicle);
          for (const pool of POOLS) {
            const allocations = allocateDebtRollover(accounts, pool, match);
            const values = Object.values(allocations);
            expect(values.every((value) => value >= 0)).toBe(true);
            const total = values.reduce((sum, value) => sum + value, 0);
            if (pool === 0 || (match.isTargeted && !match.isValid)) {
              assertProofClose(total, 0, "empty allocation");
            } else {
              assertProofClose(total, pool, "conserved allocation");
            }
          }
        }
      }
    }
  });

  it("routes a targeted pool only to matched accounts", () => {
    const accounts = ACCOUNT_SETS[4] ?? [];
    const match = evaluateRolloverMatch(accounts, "a_2", "Any");
    const allocations = allocateDebtRollover(accounts, 1_000, match);
    expect(allocations).toEqual({ a_2: 1_000 });
  });

  it("fills TFSA capacity before balance shares in Proportional mode", () => {
    const accounts = [
      account("a_tfsa", "TFSA", { startBalance: 500 }),
      account("a_rrsp", "RRSP", { startBalance: 2_000 }),
    ];
    const match = evaluateRolloverMatch(accounts, "Proportional", "Any");
    const allocations = allocateDebtRollover(accounts, 1_000, match);
    const cap = 7000 / 12;
    expect(allocations["a_tfsa"]).toBeCloseTo(cap + (1_000 - cap) * 0.2, 6);
    expect(allocations["a_rrsp"]).toBeCloseTo((1_000 - cap) * 0.8, 6);
  });

  it("splits evenly when every account is a TFSA", () => {
    const accounts = [
      account("a_1", "TFSA", { startBalance: 100 }),
      account("a_2", "TFSA", { startBalance: 900 }),
    ];
    const allocations = allocateDebtRollover(
      accounts,
      1_000,
      evaluateRolloverMatch(accounts, "Proportional", "Any"),
    );
    expect(allocations).toEqual({ a_1: 500, a_2: 500 });
  });

  it("splits evenly when every matched balance is zero", () => {
    const accounts = [
      account("a_1", "TFSA", { startBalance: 0 }),
      account("a_2", "TFSA", { startBalance: 0 }),
    ];
    const allocations = allocateDebtRollover(
      accounts,
      1_000,
      evaluateRolloverMatch(accounts, "Proportional", "Any"),
    );
    expect(allocations).toEqual({ a_1: 500, a_2: 500 });
  });
});

describe("rollover proof: payoff plan", () => {
  const accounts = [
    account("a_1", "TFSA", { startBalance: 1_000 }),
    account("a_2", "RRSP", { startBalance: 2_000 }),
  ];

  function model(options: {
    loans?: ReturnType<typeof loan>[];
    enabled?: boolean;
    target?: string;
    topUp?: number;
  } = {}) {
    return buildDebtModel(
      baseScenario({
        accounts,
        debts: {
          loans: options.loans ?? [loan("l_1", { balance: 1_000, paymentAmount: 100, rate: 0 })],
          topUpAmount: options.topUp ?? 0,
          topUpFrequency: "Monthly",
          rollover: {
            enabled: options.enabled ?? true,
            account: options.target ?? "Proportional",
            vehicle: "Any",
          },
        },
      }),
      TODAY,
    );
  }

  it("starts rollover in the payoff month and conserves the freed pool", () => {
    const debt = model();
    expect(debt.rollover.hasAnyRollover).toBe(true);
    expect(debt.paidOffMonthIdx).toBeGreaterThanOrEqual(0);
    const firstYm = Object.keys(debt.rollover.rolloverByYm)[0];
    expect(firstYm).toBe(debt.sim.rows[debt.paidOffMonthIdx]?.ym);

    const freed = debt.sim.totalMin + debt.sim.topUp;
    for (const [ym, amount] of Object.entries(debt.rollover.rolloverByYm)) {
      assertProofClose(amount, freed, `rollover amount ${ym}`);
      const allocation = debt.rollover.allocationsByYm[ym] ?? {};
      assertProofClose(
        Object.values(allocation).reduce((sum, value) => sum + value, 0),
        freed,
        `rollover allocation ${ym}`,
      );
    }
  });

  it("emits rollover for every month after payoff up to the plan cap", () => {
    const debt = model();
    expect(Object.keys(debt.rollover.rolloverByYm)).toHaveLength(
      720 - debt.paidOffMonthIdx,
    );
  });

  it("does nothing when rollover is disabled", () => {
    const debt = model({ enabled: false });
    expect(debt.rollover.hasAnyRollover).toBe(false);
    expect(debt.rollover.rolloverByYm).toEqual({});
    expect(debt.rollover.projection.allocationsByYm).toEqual({});
  });

  it("does nothing for an invalid explicit target", () => {
    const debt = model({ target: "a_404" });
    expect(debt.rollover.hasAnyRollover).toBe(false);
    expect(debt.rollover.rolloverByYm).toEqual({});
  });

  it("does nothing when there are no loans or the debt never pays off", () => {
    const noLoans = model({ loans: [] });
    expect(noLoans.rollover.hasAnyRollover).toBe(false);

    const never = model({
      loans: [loan("l_1", { balance: 10_000, paymentAmount: 100, rate: 0.24 })],
    });
    expect(never.paidOffMonthIdx).toBe(-1);
    expect(never.rollover.hasAnyRollover).toBe(false);
  });

  it("feeds the same allocations into the projection by account id", () => {
    const debt = model();
    const projection = buildProjection(
      baseScenario({
        accounts,
        horizon: { length: 600, unit: "Months" },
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

    const firstYm = Object.keys(debt.rollover.rolloverByYm)[0];
    const month = projection.months.find((entry) => entry.ym === firstYm);
    expect(month).toBeDefined();
    const allocation = debt.rollover.allocationsByYm[firstYm ?? ""] ?? {};
    for (const entry of accounts) {
      assertProofClose(
        month?.netFlows[entry.id] ?? 0,
        allocation[entry.id] ?? 0,
        `projection rollover ${entry.id}`,
      );
    }
  });
});
