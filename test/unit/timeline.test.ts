import { describe, expect, it } from "vitest";

import {
  columnsForSection,
  columnsForSurface,
  buildColumnRegistry,
} from "../../src/model/columns";
import { buildDebtModel } from "../../src/model/debt";
import { buildDrawdown } from "../../src/model/drawdown";
import { buildProjection } from "../../src/model/projection";
import { buildTimeline } from "../../src/model/timeline";
import { ENGINE_VERSION } from "../../src/model/version";
import { createEmptyScenario } from "../../src/schema/defaults";
import type {
  Account,
  Loan,
  PaymentLoan,
  Person,
  Scenario,
} from "../../src/schema/scenario";

const TODAY = "2026-01-15";

function account(
  id: string,
  type: Account["type"],
  overrides: Record<string, unknown> = {},
): Account {
  const base: Record<string, unknown> = {
    id,
    owner: "person_1",
    name: `Account ${id}`,
    vehicle: "VEQT",
    startBalance: 100000,
    contributionAmount: 0,
    contributionFrequency: "Monthly",
    annualReturn: 0,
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
    balance: 1000,
    paymentMode: "Payment",
    paymentAmount: 100,
    paymentFrequency: "Monthly",
    rate: 0,
    recycleFreedPayment: true,
    ...overrides,
  };
}

function scenario(options: {
  accounts?: Account[];
  loans?: Loan[];
  topUpAmount?: number;
  topUpFrequency?: Scenario["debts"]["topUpFrequency"];
  strategy?: Scenario["debts"]["strategy"];
  lumpSums?: Scenario["debts"]["lumpSums"];
  you?: Partial<Person>;
} = {}): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  const person = base.household.persons[0]!;
  return {
    ...base,
    household: {
      ...base.household,
      persons: [
        { ...person, planStartAge: 65, planEndAge: 67, ...options.you },
      ],
    },
    assumptions: {
      ...base.assumptions,
      horizon: { length: 25, unit: "Years" },
      desiredAfterTaxIncome: 60000,
      desiredIncomeUnit: "Annual",
    },
    accounts: options.accounts ?? [
      account("a_1", "RRSP"),
      account("a_2", "TFSA"),
    ],
    debts: {
      ...base.debts,
      loans: options.loans ?? [],
      topUpAmount: options.topUpAmount ?? 0,
      topUpFrequency: options.topUpFrequency ?? "Monthly",
      strategy: options.strategy ?? base.debts.strategy,
      lumpSums: options.lumpSums ?? [],
    },
  };
}

function timeline(input: Scenario) {
  const debt = buildDebtModel(input, TODAY);
  const projection = buildProjection(
    input,
    TODAY,
    debt.rollover.projection,
  );
  const drawdown = buildDrawdown(input, TODAY, projection);
  return { debt, projection, drawdown, result: buildTimeline({ scenario: input, projection, drawdown, debt }) };
}

function numeric(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

describe("unified timeline", () => {
  it("switches from monthly accumulation to annual drawdown at retirement", () => {
    const { result } = timeline(scenario());

    const monthly = result.rows.filter((row) => row.resolution === "monthly");
    const annual = result.rows.filter((row) => row.resolution === "annual");

    expect(monthly[0]?.key).toBe("2026-02");
    expect(monthly[0]?.values["timeline.period"]).toBe("2026-02");
    expect(monthly[0]?.values["timeline.age"]).toBe(55);
    expect(monthly[monthly.length - 1]?.key).toBe("2035-12");
    expect(annual[0]?.key).toBe("2036");
    expect(annual[annual.length - 1]?.key).toBe("2038");
    expect(annual[0]?.values["portfolio.balance"]).toBe(
      annual[0]?.values["summary.totalEndBalance"],
    );
    expect(annual[0]?.values["timeline.age"]).toBe(65);
  });

  it("starts a retired plan with annual drawdown and no accumulation rows", () => {
    const { result, projection } = timeline(
      scenario({
        you: {
          birthDate: "1948-03-10",
          planStartAge: 65,
          planEndAge: 80,
        },
        accounts: [account("a_1", "RRIF")],
      }),
    );

    expect(projection.months).toHaveLength(0);
    expect(result.retired).toBe(true);
    expect(result.rows).toHaveLength(3);
    expect(result.rows.every((row) => row.resolution === "annual")).toBe(true);
    expect(result.rows[0]?.key).toBe("2027");
    expect(result.rows[0]?.values["timeline.age"]).toBe(78);
    expect(result.markers.retirement).toMatchObject({ year: 2027, age: 78 });
    expect(result.markers.planEnd).toMatchObject({ year: 2029, age: 80 });
    expect(result.summary.retirementBalance).toBe(100000);
  });

  it("keeps the projection-only timeline for a retired plan with no drawdown", () => {
    const { result, projection } = timeline(
      scenario({
        you: {
          birthDate: "1948-03-10",
          planStartAge: 65,
          planEndAge: 80,
        },
        accounts: [account("a_1", "Non-Registered")],
      }),
    );

    expect(projection.months).toHaveLength(300);
    expect(result.retired).toBe(true);
    expect(result.rows).toHaveLength(300);
    expect(result.rows.every((row) => row.resolution === "monthly")).toBe(true);
  });

  it("exposes markers, summary cards, and an assumptions stamp", () => {
    const { result } = timeline(scenario());

    expect(result.markers.retirement).toMatchObject({ year: 2036, age: 65 });
    expect(result.markers.planEnd).toMatchObject({ year: 2038, age: 67 });
    expect(result.summary.retirementBalance).toBe(200000);
    expect(result.summary.firstDrawdownTargetIncome).toBeGreaterThan(0);
    expect(result.summary.firstDrawdownProjectedIncome).not.toBeNull();
    expect(result.assumptions).toEqual({
      province: "ON",
      taxYear: 2026,
      taxRuleVersion: "2026.1",
      craMinimumTableVersion: "2026",
      oasClawbackThresholdYear: 2026,
      oasClawbackThreshold: 95323,
      gisYear: 2026,
      gisVersion: "2026.1",
      engineVersion: ENGINE_VERSION,
      schemaVersion: 7,
    });
    expect(result.overviewSeries[0]?.netWorth).toBeGreaterThan(0);
    expect(
      result.overviewSeries.some(
        (point) => point.year === 2036 && point.age === 65,
      ),
    ).toBe(true);
  });

  it("adds a separate debt panel and debt-free marker", () => {
    const { result } = timeline(
      scenario({
        loans: [loan("l_1")],
        topUpAmount: 500,
        topUpFrequency: "Monthly",
      }),
    );

    expect(result.debtSeries).toHaveLength(2);
    expect(result.debtSeries[0]?.remainingDebt).toBeGreaterThan(0);
    expect(result.debtSeries[result.debtSeries.length - 1]?.remainingDebt).toBe(
      0,
    );
    expect(result.markers.debtFree).toMatchObject({
      year: 2026,
      ym: "2026-03",
    });
    expect(result.columns.map((column) => column.id)).toContain(
      "debt.total.remainingDebt",
    );
    expect(result.rows[0]?.values["debt.total.remainingDebt"]).toBeGreaterThan(
      0,
    );
  });

  it("stops debt flows after payoff while keeping cumulative interest", () => {
    const { result, debt } = timeline(
      scenario({
        loans: [loan("l_1", { rate: 0.12 })],
        topUpAmount: 500,
        topUpFrequency: "Monthly",
      }),
    );

    const payoff = result.markers.debtFree?.ym;
    expect(payoff).toBeDefined();
    const finalInterest = numeric(
      debt.rows[debt.rows.length - 1]?.values[
        "debt.total.cumulativeInterest"
      ],
    );
    expect(finalInterest).toBeGreaterThan(0);

    const afterPayoff = result.rows.filter((row) => {
      const period =
        row.resolution === "monthly"
          ? String(row.key)
          : `${numeric(row.values["timeline.year"])}-12`;
      return payoff !== undefined && period > payoff;
    });
    expect(afterPayoff.length).toBeGreaterThan(0);

    for (const row of afterPayoff) {
      expect(row.values["debt.l_1.paid"]).toBe(0);
      expect(row.values["debt.l_1.principal"]).toBe(0);
      expect(row.values["debt.l_1.interest"]).toBe(0);
      expect(row.values["debt.l_1.endBalance"]).toBe(0);
      expect(row.values["debt.total.payment"]).toBe(0);
      expect(row.values["debt.total.principal"]).toBe(0);
      expect(row.values["debt.total.interest"]).toBe(0);
      expect(row.values["debt.total.remainingDebt"]).toBe(0);
      expect(row.values["debt.total.cumulativeInterest"]).toBe(finalInterest);
    }
  });

  it("stops accelerated flows while the minimums-only series continues", () => {
    const { result, debt } = timeline(
      scenario({
        loans: [loan("l_1")],
        topUpAmount: 500,
        topUpFrequency: "Monthly",
      }),
    );

    expect(result.markers.debtFree?.ym).toBe("2026-03");
    expect(debt.baselineRows[debt.baselineRows.length - 1]?.ym).toBe(
      "2026-11",
    );

    const april = result.rows.find((row) => row.key === "2026-04");
    expect(april).toBeDefined();
    expect(april?.values["debt.l_1.paid"]).toBe(0);
    expect(april?.values["debt.total.payment"]).toBe(0);
    expect(april?.values["debtBaseline.l_1.paid"]).toBe(100);
    expect(april?.values["debtBaseline.total.payment"]).toBe(100);
    expect(
      april?.values["debtBaseline.total.remainingDebt"],
    ).toBeGreaterThan(0);

    const december = result.rows.find((row) => row.key === "2026-12");
    expect(december).toBeDefined();
    expect(december?.values["debtBaseline.l_1.paid"]).toBe(0);
    expect(december?.values["debtBaseline.total.payment"]).toBe(0);
    expect(december?.values["debtBaseline.total.remainingDebt"]).toBe(0);
  });

  it("exposes per-loan balances and interest that reconcile with each total", () => {
    const { result } = timeline(
      scenario({
        loans: [
          loan("l_high", { balance: 5000, paymentAmount: 120, rate: 0.22 }),
          loan("l_low", { balance: 1500, paymentAmount: 80, rate: 0.04 }),
        ],
        topUpAmount: 700,
        topUpFrequency: "Monthly",
      }),
    );

    expect(result.debtLoans).toHaveLength(2);
    expect(result.debtSeries.length).toBeGreaterThan(0);

    for (const point of result.debtSeries) {
      expect(point.loans).toHaveLength(2);
      expect(
        point.loans.reduce((sum, entry) => sum + entry.remainingDebt, 0),
      ).toBe(point.remainingDebt);
      expect(
        point.loans.reduce(
          (sum, entry) => sum + entry.cumulativeInterest,
          0,
        ),
      ).toBeCloseTo(point.cumulativeInterest, 6);
    }

    const last = result.debtSeries[result.debtSeries.length - 1];
    for (const loanSummary of result.debtLoans) {
      expect(loanSummary.payoffYm).not.toBeNull();
      expect(loanSummary.totalInterest).toBeCloseTo(
        last?.loans.find((entry) => entry.loanId === loanSummary.loanId)
          ?.cumulativeInterest ?? -1,
        6,
      );
    }
  });

  it("orders loans by the payoff focus used by the selected strategy", () => {
    const loans = [
      loan("l_high", { balance: 5000, paymentAmount: 100, rate: 0.25 }),
      loan("l_low", { balance: 1000, paymentAmount: 100, rate: 0.05 }),
    ];
    const avalanche = timeline(
      scenario({ loans, topUpAmount: 800, strategy: "Avalanche" }),
    ).result;
    const snowball = timeline(
      scenario({ loans, topUpAmount: 800, strategy: "Snowball" }),
    ).result;

    expect(avalanche.debtLoans.map((entry) => entry.loanId)).toEqual([
      "l_high",
      "l_low",
    ]);
    expect(snowball.debtLoans.map((entry) => entry.loanId)).toEqual([
      "l_low",
      "l_high",
    ]);
    expect(avalanche.debtLoans.map((entry) => entry.payoffOrder)).toEqual([
      1, 2,
    ]);
    expect(avalanche.debtLoans[0]?.payoffYm).not.toBeNull();
  });

  it("keeps duplicate loan names as separate series", () => {
    const { result } = timeline(
      scenario({
        loans: [
          loan("l_a", { name: "Visa", balance: 2000, paymentAmount: 100, rate: 0.2 }),
          loan("l_b", { name: "Visa", balance: 800, paymentAmount: 50, rate: 0.05 }),
        ],
        topUpAmount: 300,
        topUpFrequency: "Monthly",
      }),
    );

    expect(result.debtLoans.map((entry) => entry.loanId).sort()).toEqual([
      "l_a",
      "l_b",
    ]);
    expect(result.debtLoans.every((entry) => entry.name === "Visa")).toBe(true);
    expect(result.debtSeries[0]?.loans.map((entry) => entry.loanId).sort())
      .toEqual(["l_a", "l_b"]);
  });

  it("applies a targeted lump sum to the named loan's series", () => {
    const loans = [
      loan("l_1", { balance: 1000, paymentAmount: 100, rate: 0 }),
      loan("l_2", { balance: 1000, paymentAmount: 100, rate: 0 }),
    ];
    const plain = timeline(scenario({ loans })).result;
    const targeted = timeline(
      scenario({
        loans,
        lumpSums: [
          { id: "lump_1", date: "2026-03-01", amount: 500, target: "l_2" },
        ],
      }),
    ).result;

    const loanAt = (result: typeof plain, ym: string, loanId: string) =>
      result.debtSeries
        .find((point) => point.ym === ym)
        ?.loans.find((entry) => entry.loanId === loanId)?.remainingDebt ?? 0;

    const plainSecond = loanAt(plain, "2026-03", "l_2");
    const targetedSecond = loanAt(targeted, "2026-03", "l_2");
    expect(plainSecond - targetedSecond).toBeCloseTo(500, 6);
    expect(loanAt(plain, "2026-03", "l_1")).toBeCloseTo(
      loanAt(targeted, "2026-03", "l_1"),
      6,
    );
  });
});

describe("column registry", () => {
  it("contains stable core and dynamic ids without duplicates", () => {
    const { result } = timeline(
      scenario({ loans: [loan("l_1")], topUpAmount: 500 }),
    );
    const ids = result.columns.map((column) => column.id);

    for (const id of [
      "timeline.period",
      "timeline.year",
      "timeline.age",
      "portfolio.balance",
      "summary.netIncome",
      "series.targetNet",
      "gov.total",
      "account.a_1.balance",
      "account.a_1.startBalance",
      "debt.total.remainingDebt",
      "debt.l_1.endBalance",
    ]) {
      expect(ids).toContain(id);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("filters by section and by desktop/mobile/print surface", () => {
    const { result } = timeline(scenario());
    const accumulation = columnsForSection(result.columns, "accumulation");
    const drawdown = columnsForSection(result.columns, "drawdown");

    expect(accumulation.map((column) => column.id)).toContain(
      "account.a_1.balance",
    );
    expect(accumulation.map((column) => column.id)).not.toContain(
      "account.a_1.startBalance",
    );
    expect(drawdown.map((column) => column.id)).toContain(
      "account.a_1.startBalance",
    );

    const mobile = columnsForSurface(result.columns, "mobile");
    const print = columnsForSurface(result.columns, "print");
    expect(mobile.every((column) => column.mobile <= 1)).toBe(true);
    expect(
      print.every(
        (column) => (column.print ?? (column.mobile <= 2 ? 0 : 2)) < 2,
      ),
    ).toBe(true);
    expect(mobile.map((column) => column.id)).toEqual(
      expect.arrayContaining([
        "timeline.period",
        "timeline.age",
        "portfolio.balance",
        "summary.netIncome",
      ]),
    );
  });

  it("gives each timeline table one time column", () => {
    const { result } = timeline(scenario());
    const accumulation = columnsForSection(result.columns, "accumulation").map(
      (column) => column.id,
    );
    const drawdown = columnsForSection(result.columns, "drawdown").map(
      (column) => column.id,
    );

    expect(accumulation).toContain("timeline.period");
    expect(accumulation).not.toContain("timeline.year");
    expect(drawdown).toContain("timeline.year");
    expect(drawdown).not.toContain("timeline.period");
  });

  it("keeps the frozen time column in its own group and the ages with the summary", () => {
    const { result } = timeline(scenario());
    const groupOf = (section: "accumulation" | "drawdown", id: string) =>
      columnsForSection(result.columns, section).find(
        (column) => column.id === id,
      )?.group;

    expect(groupOf("drawdown", "timeline.year")).toEqual({
      kind: "core",
      key: "timeline",
    });
    expect(groupOf("accumulation", "timeline.period")).toEqual({
      kind: "core",
      key: "timeline",
    });
    expect(groupOf("drawdown", "timeline.age")).toEqual({
      kind: "core",
      key: "summary",
    });
    expect(groupOf("accumulation", "timeline.age")).toEqual({
      kind: "core",
      key: "summary",
    });
    expect(groupOf("drawdown", "portfolio.balance")).toEqual({
      kind: "core",
      key: "summary",
    });
  });

  it("keeps totals and drops component columns from the print surface", () => {
    const columns = buildColumnRegistry({
      accounts: [],
      drawdownAccounts: [],
      persons: [],
      loans: [
        {
          id: "l_1",
          name: "Loan",
          initialBalance: 1000,
          balance: 1000,
          paymentMode: "Payment",
          paymentAmount: 100,
          paymentFrequency: "Monthly",
          monthlyMinimum: 100,
          rate: 0.1,
          recycleFreedPayment: true,
          totalInterestPaid: 0,
        },
      ],
      hasDbPensions: true,
    });
    const print = columnsForSurface(columns, "print").map((column) => column.id);

    expect(print).toEqual(
      expect.arrayContaining([
        "timeline.period",
        "timeline.year",
        "timeline.age",
        "portfolio.balance",
        "summary.netIncome",
        "summary.totalGross",
        "summary.tax",
        "gov.total",
        "pension.total",
        "debt.total.remainingDebt",
        "debt.total.cumulativeInterest",
      ]),
    );
    expect(print).not.toContain("gov.cpp");
    expect(print).not.toContain("gov.oas");
    expect(print).not.toContain("pension.lifetime");
    expect(print).not.toContain("pension.bridge");
    expect(
      columnsForSurface(columnsForSection(columns, "drawdown"), "print")[0]
        ?.id,
    ).toBe("timeline.year");
  });

  it("adds DB pension columns when a pension is present", () => {
    const columns = buildColumnRegistry({
      accounts: [],
      drawdownAccounts: [],
      persons: [],
      loans: [],
      hasDbPensions: true,
    });
    expect(columns.map((column) => column.id)).toEqual(
      expect.arrayContaining([
        "pension.lifetime",
        "pension.bridge",
        "pension.total",
      ]),
    );
  });

  it("adds partner age and per-person columns only for two people", () => {
    const single = buildColumnRegistry({
      accounts: [],
      drawdownAccounts: [],
      persons: scenario().household.persons,
      loans: [],
      hasDbPensions: true,
    });
    expect(single.map((column) => column.id)).not.toContain(
      "timeline.age.person2",
    );
    expect(single.map((column) => column.id)).not.toContain(
      "person.2.tax",
    );

    const base = scenario();
    const person = base.household.persons[0]!;
    const couple: Scenario = {
      ...base,
      household: {
        ...base.household,
        survivor: {
          spendingPercent: 1,
          cppSurvivorPercent: 0,
        },
        persons: [
          person,
          {
            ...person,
            id: "person_2",
            cpp: { baseAt65: 9000, unit: "Annual" as const, startAge: 65 },
            oas: { baseAt65: 7000, unit: "Annual" as const, startAge: 65 },
          },
        ],
      },
    };
    const projection = buildProjection(couple, TODAY);
    const drawdown = buildDrawdown(couple, TODAY, projection);
    const columns = buildColumnRegistry({
      accounts: couple.accounts,
      drawdownAccounts: drawdown.accounts,
      persons: couple.household.persons,
      loans: [],
      hasDbPensions: false,
    });
    const ids = columns.map((column) => column.id);
    expect(ids).toContain("timeline.age.person2");
    expect(
      columns.find((column) => column.id === "timeline.age.person2")?.group,
    ).toEqual({ kind: "core", key: "summary" });
    expect(ids).toEqual(
      expect.arrayContaining([
        "person.1.tax",
        "person.1.netIncome",
        "person.2.cpp",
        "person.2.oas",
        "person.2.tax",
        "person.2.netIncome",
      ]),
    );

    const result = timeline(couple).result;
    const drawdownColumns = columnsForSection(result.columns, "drawdown");
    const primaryAge = drawdownColumns.findIndex(
      (column) => column.id === "timeline.age",
    );
    const partnerAge = drawdownColumns.findIndex(
      (column) => column.id === "timeline.age.person2",
    );
    expect(primaryAge).toBeGreaterThanOrEqual(0);
    expect(partnerAge).toBe(primaryAge + 1);
    expect(drawdownColumns[0]?.id).toBe("timeline.year");

    const print = columnsForSurface(result.columns, "print").map(
      (column) => column.id,
    );
    expect(print).toContain("timeline.age.person2");
    expect(print).not.toContain("person.1.tax");
    expect(print).not.toContain("person.2.netIncome");
    const mobile = columnsForSurface(result.columns, "mobile").map(
      (column) => column.id,
    );
    expect(mobile).not.toContain("person.1.tax");
    expect(mobile).not.toContain("timeline.age.person2");
  });

  it("adds unlocked LIRA columns only when the LIRA is split", () => {
    const columnsFor = (input: Scenario) => {
      const projection = buildProjection(input, TODAY);
      const drawdown = buildDrawdown(input, TODAY, projection);
      return buildColumnRegistry({
        accounts: input.accounts,
        drawdownAccounts: drawdown.accounts,
        persons: input.household.persons,
        loans: [],
        hasDbPensions: false,
      }).map((column) => column.id);
    };

    const split = columnsFor(
      scenario({
        accounts: [account("a_lira", "LIRA")],
        you: { liraUnlockPercent: 0.5 },
      }),
    );
    expect(split).toEqual(
      expect.arrayContaining([
        "series.unlockedLiraDraw",
        "series.unlockedLiraEndBalance",
      ]),
    );

    const unsplit = columnsFor(
      scenario({
        accounts: [account("a_lira", "LIRA")],
        you: { liraUnlockPercent: 0 },
      }),
    );
    expect(unsplit).not.toContain("series.unlockedLiraDraw");
    expect(unsplit).not.toContain("series.unlockedLiraEndBalance");
  });
});
