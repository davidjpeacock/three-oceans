import { describe, expect, it } from "vitest";

import { annualDebtPayments, buildDebtModel } from "../../src/model/debt";
import { buildProjection } from "../../src/model/projection";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Account, Debts, Loan, PaymentLoan, Scenario } from "../../src/schema/scenario";

function account(id: string, type: Account["type"], overrides: Record<string, unknown> = {}): Account {
  const base: Record<string, unknown> = {
    id,
    name: `Account ${id}`,
    vehicle: "VEQT",
    startBalance: 100000,
    contributionAmount: 0,
    contributionFrequency: "Monthly",
    annualReturn: 0.05,
    type,
    ...overrides,
  };
  if (type === "TFSA" && base["retirement"] === undefined) {
    base["retirement"] = true;
  }
  return base as Account;
}

function loan(id: string, overrides: Partial<PaymentLoan> = {}): Loan {
  return {
    id,
    name: `Loan ${id}`,
    balance: 5000,
    paymentMode: "Payment",
    paymentAmount: 100,
    paymentFrequency: "Monthly",
    rate: 0.1,
    recycleFreedPayment: true,
    ...overrides,
  };
}

function scenario(options: {
  accounts?: Account[];
  loans?: Loan[];
  debts?: Partial<Debts>;
} = {}): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  return {
    ...base,
    accounts: options.accounts ?? [],
    debts: {
      ...base.debts,
      loans: options.loans ?? [],
      ...options.debts,
      rollover: {
        ...base.debts.rollover,
        ...(options.debts?.rollover ?? {}),
      },
    },
  };
}

describe("debt simulation", () => {
  it("ignores a zero-balance loan instead of looping forever", () => {
    const model = buildDebtModel(
      scenario({ loans: [loan("l_1", { balance: 0, paymentAmount: 100, rate: 0.2 })], debts: { topUpAmount: 500, topUpFrequency: "Monthly" } }),
      "2026-01-15",
    );
    expect(model.sim.rows).toHaveLength(0);
    expect(model.scalars["debt.monthsToPayoff"]).toBe(0);
    expect(model.scalars["debt.empty"]).toBe(false);
  });

  it("orders avalanche by rate and snowball by balance", () => {
    const loans = [
      loan("l_1", { balance: 1000, rate: 0.2, paymentAmount: 100 }),
      loan("l_2", { balance: 500, rate: 0.05, paymentAmount: 100 }),
    ];
    const avalanche = buildDebtModel(
      scenario({ loans, debts: { strategy: "Avalanche" } }),
      "2026-01-15",
    );
    const snowball = buildDebtModel(
      scenario({ loans, debts: { strategy: "Snowball" } }),
      "2026-01-15",
    );
    expect(avalanche.sim.loans.map((entry) => entry.id)).toEqual(["l_1", "l_2"]);
    expect(snowball.sim.loans.map((entry) => entry.id)).toEqual(["l_2", "l_1"]);
  });

  it("produces baseline rows and savings scalars", () => {
    const model = buildDebtModel(
      scenario({
        loans: [loan("l_1", { balance: 5000, paymentAmount: 100, rate: 0.18 })],
        debts: { topUpAmount: 300, topUpFrequency: "Monthly" },
      }),
      "2026-01-15",
    );
    expect(model.rows.length).toBeGreaterThan(0);
    expect(model.baselineRows.length).toBeGreaterThanOrEqual(model.rows.length);
    expect(model.scalars["debt.interestSaved"]).toBeGreaterThanOrEqual(0);
    expect(model.scalars["debt.monthsSaved"]).toBeGreaterThanOrEqual(0);
    expect(model.rows[0]?.values).toHaveProperty("debt.l_1.paid");
  });
});

describe("annual debt payments", () => {
  it("sums actual payments by calendar year", () => {
    const payments = annualDebtPayments(
      scenario({
        loans: [
          loan("l_1", {
            balance: 36_000,
            paymentMode: "Payment",
            paymentAmount: 1_000,
            paymentFrequency: "Monthly",
            rate: 0,
          }),
        ],
      }),
      "2026-01-15",
      2060,
    );

    expect(payments.get(2026)).toBe(11_000);
    expect(payments.get(2027)).toBe(12_000);
    expect(payments.get(2028)).toBe(12_000);
    expect(payments.get(2029)).toBe(1_000);
    expect(payments.get(2030) ?? 0).toBe(0);
  });

  it("returns an empty map with no loans", () => {
    expect(
      annualDebtPayments(scenario(), "2026-01-15", 2060).size,
    ).toBe(0);
  });

  it("carries the configured budget after the 360-month cap", () => {
    const payments = annualDebtPayments(
      scenario({
        loans: [
          loan("l_1", {
            balance: 10_000_000,
            paymentMode: "Payment",
            paymentAmount: 1_000,
            paymentFrequency: "Monthly",
            rate: 0.2,
          }),
        ],
      }),
      "2026-01-15",
      2066,
    );

    expect(payments.get(2060)).toBe(12_000);
    expect(payments.get(2066)).toBe(12_000);
  });
});

describe("debt rollover", () => {
  it("allocates nothing when an explicit target matches no account", () => {
    const model = buildDebtModel(
      scenario({
        accounts: [account("a_1", "TFSA")],
        loans: [loan("l_1", { balance: 5000, paymentAmount: 100, rate: 0.1 })],
        debts: {
          topUpAmount: 500,
          topUpFrequency: "Monthly",
          rollover: { enabled: true, account: "a_404", vehicle: "Any" },
        },
      }),
      "2026-01-15",
    );
    expect(model.rollover.hasAnyRollover).toBe(false);
    expect(model.rollover.projection.allocationsByYm).toEqual({});
    expect(model.scalars["debt.hasAnyRollover"]).toBe(false);
  });

  it("uses TFSA cap priority then starting-balance shares", () => {
    const model = buildDebtModel(
      scenario({
        accounts: [account("a_1", "TFSA"), account("a_2", "RRSP")],
        loans: [loan("l_1", { balance: 1000, paymentAmount: 100, rate: 0 })],
        debts: {
          topUpAmount: 500,
          topUpFrequency: "Monthly",
          rollover: { enabled: true, account: "Proportional", vehicle: "Any" },
        },
      }),
      "2026-01-15",
    );
    expect(model.rollover.hasAnyRollover).toBe(true);
    const firstRollover = Object.values(model.rollover.allocationsByYm)[0];
    const tfsaShare = 7000 / 12 + (600 - 7000 / 12) / 2;
    expect(firstRollover?.["a_1"]).toBeCloseTo(tfsaShare, 6);
    expect(firstRollover?.["a_2"]).toBeCloseTo((600 - 7000 / 12) / 2, 6);
  });

  it("allocates only to a targeted account", () => {
    const model = buildDebtModel(
      scenario({
        accounts: [account("a_1", "TFSA"), account("a_2", "RRSP")],
        loans: [loan("l_1", { balance: 1000, paymentAmount: 100, rate: 0 })],
        debts: {
          topUpAmount: 500,
          topUpFrequency: "Monthly",
          rollover: { enabled: true, account: "a_2", vehicle: "Any" },
        },
      }),
      "2026-01-15",
    );
    const firstRollover = Object.values(model.rollover.allocationsByYm)[0];
    expect(firstRollover).toEqual({ a_2: 600 });
  });

  it("feeds rollover allocations into the projection by account id", () => {
    const input = scenario({
      accounts: [account("a_1", "TFSA"), account("a_2", "RRSP")],
      loans: [loan("l_1", { balance: 1000, paymentAmount: 100, rate: 0 })],
      debts: {
        topUpAmount: 500,
        topUpFrequency: "Monthly",
        rollover: { enabled: true, account: "Proportional", vehicle: "Any" },
      },
    });
    const debt = buildDebtModel(input, "2026-01-15");
    const projection = buildProjection(
      input,
      "2026-01-15",
      debt.rollover.projection,
    );
    const firstRolloverYm = Object.keys(debt.rollover.allocationsByYm)[0];
    const month = projection.months.find(
      (entry) => entry.ym === firstRolloverYm,
    );
    expect(month).toBeDefined();
    const tfsaShare = 7000 / 12 + (600 - 7000 / 12) / 2;
    expect(month?.row.values["account.a_1.netFlow"]).toBeCloseTo(tfsaShare, 6);
    expect(month?.row.values["account.a_2.netFlow"]).toBeCloseTo(
      (600 - 7000 / 12) / 2,
      6,
    );
  });
});
