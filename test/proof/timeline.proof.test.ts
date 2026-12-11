import { describe, expect, it } from "vitest";

import { addMonths, yearMonth } from "../../src/model/dates";
import { columnsForSurface } from "../../src/model/columns";
import {
  buildModel,
  comprehensiveScenario,
  account,
  baseScenario,
  loan,
} from "../fixtures/scenarios";
import { assertProofClose } from "./tolerance";

function numeric(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function periodKey(ym: string): string {
  return ym;
}

describe("timeline proof: period coverage", () => {
  it("covers every month before retirement and every plan year after it", () => {
    const model = buildModel(
      baseScenario({
        planStartAge: 65,
        planEndAge: 70,
        accounts: [account("a_1", "RRSP", { startBalance: 100_000 })],
      }),
    );
    const monthly = model.timeline.rows.filter(
      (row) => row.resolution === "monthly",
    );
    const annual = model.timeline.rows.filter(
      (row) => row.resolution === "annual",
    );

    const firstMonthly = monthly[0]?.key;
    const lastMonthly = monthly[monthly.length - 1]?.key;
    expect(firstMonthly).toBe(model.projection.months[0]?.ym);
    expect(lastMonthly).toBe(
      addMonths(yearMonth(model.drawdown.firstDrawdownCalendarYear, 1), -1).ym,
    );

    for (let index = 1; index < monthly.length; index += 1) {
      const previous = monthly[index - 1]?.key;
      const current = monthly[index]?.key;
      if (!previous || !current) throw new Error("missing monthly key");
      expect(current).toBe(
        addMonths(
          yearMonth(Number(previous.slice(0, 4)), Number(previous.slice(5, 7))),
          1,
        ).ym,
      );
    }

    expect(annual.map((row) => row.key)).toEqual(
      Array.from({ length: 6 }, (_, index) =>
        String(model.drawdown.firstDrawdownCalendarYear + index),
      ),
    );
    expect(new Set(model.timeline.rows.map((row) => row.key)).size).toBe(
      model.timeline.rows.length,
    );
  });

  it("starts a retired plan with annual drawdown and no monthly rows", () => {
    const model = buildModel(
      baseScenario({
        birthDate: "1948-03-10",
        planStartAge: 65,
        planEndAge: 80,
        accounts: [account("a_1", "RRIF", { startBalance: 100_000 })],
      }),
    );
    const monthly = model.timeline.rows.filter(
      (row) => row.resolution === "monthly",
    );
    const annual = model.timeline.rows.filter(
      (row) => row.resolution === "annual",
    );

    expect(model.projection.months).toHaveLength(0);
    expect(model.timeline.retired).toBe(true);
    expect(monthly).toHaveLength(0);
    expect(annual.map((row) => row.key)).toEqual(["2027", "2028", "2029"]);
    expect(model.timeline.markers.retirement).toMatchObject({
      year: 2027,
      age: 78,
    });
    expect(model.timeline.markers.planEnd).toMatchObject({
      year: 2029,
      age: 80,
    });
    expect(model.timeline.summary.retirementBalance).toBe(100_000);
    expect(model.timeline.overviewSeries[0]).toMatchObject({
      year: 2027,
      age: 78,
      netWorth: 100_000,
    });
  });

  it("keeps every projection month when there is no drawdown", () => {
    const model = buildModel(
      baseScenario({
        accounts: [
          account("a_1", "Non-Registered", { startBalance: 100_000 }),
        ],
      }),
    );
    expect(model.drawdown.empty).toBe(true);
    expect(
      model.timeline.rows.filter((row) => row.resolution === "annual"),
    ).toHaveLength(0);
    expect(
      model.timeline.rows.filter((row) => row.resolution === "monthly"),
    ).toHaveLength(model.projection.months.length);
  });

  it("leaves the timeline empty for a debt-only plan", () => {
    const model = buildModel(
      baseScenario({
        accounts: [],
        debts: {
          loans: [loan("l_1", { balance: 1_000, paymentAmount: 100, rate: 0 })],
        },
      }),
    );
    expect(model.timeline.rows).toEqual([]);
    expect(model.timeline.debtSeries.length).toBeGreaterThan(0);
  });

  it("leaves the timeline empty when there is nothing to model", () => {
    const model = buildModel(baseScenario());
    expect(model.timeline.rows).toEqual([]);
    expect(model.timeline.debtSeries).toEqual([]);
    expect(model.timeline.overviewSeries).toEqual([]);
  });
});

describe("timeline proof: age monotonicity and markers", () => {
  it("keeps monthly ages non-decreasing and annual ages consecutive", () => {
    const model = buildModel(
      baseScenario({
        birthDate: "1970-12-31",
        planStartAge: 65,
        planEndAge: 70,
        accounts: [account("a_1", "RRSP", { startBalance: 100_000 })],
      }),
    );
    const monthly = model.timeline.rows.filter(
      (row) => row.resolution === "monthly",
    );
    let previousAge = -Infinity;
    monthly.forEach((row) => {
      const age = numeric(row.values["timeline.age"]);
      expect(age).toBeGreaterThanOrEqual(previousAge);
      previousAge = age;
    });

    const annual = model.timeline.rows.filter(
      (row) => row.resolution === "annual",
    );
    annual.forEach((row, index) => {
      expect(numeric(row.values["timeline.age"])).toBe(65 + index);
      expect(numeric(row.values["timeline.year"])).toBe(
        model.drawdown.firstDrawdownCalendarYear + index,
      );
    });
  });

  it("exposes consistent retirement, plan-end, and debt-free markers", () => {
    const model = buildModel(
      baseScenario({
        planStartAge: 65,
        planEndAge: 70,
        accounts: [account("a_1", "RRSP", { startBalance: 100_000 })],
        debts: {
          loans: [loan("l_1", { balance: 1_000, paymentAmount: 100, rate: 0 })],
        },
      }),
    );

    expect(model.timeline.markers.retirement).toMatchObject({
      year: model.drawdown.firstDrawdownCalendarYear,
      age: 65,
    });
    expect(model.timeline.markers.planEnd).toMatchObject({
      year: model.drawdown.firstDrawdownCalendarYear + 5,
      age: 70,
    });
    if (model.debt.paidOffMonthIdx >= 0) {
      const row = model.debt.rows[model.debt.paidOffMonthIdx];
      expect(model.timeline.markers.debtFree).toMatchObject({
        ym: row?.ym,
        year: Number(row?.ym.slice(0, 4)),
      });
      expect(model.timeline.summary.debtFree).toEqual(
        model.timeline.markers.debtFree,
      );
    }
  });
});

describe("timeline proof: source conservation", () => {
  it("derives the retirement balance from projection opening balances", () => {
    const model = buildModel(comprehensiveScenario());
    const openingTotal = Object.values(model.projection.openingBalances).reduce(
      (sum, value) => sum + value,
      0,
    );
    assertProofClose(
      model.timeline.summary.retirementBalance,
      openingTotal,
      "retirement balance source",
    );
    assertProofClose(
      model.timeline.overviewSeries.find(
        (point) => point.year === model.drawdown.firstDrawdownCalendarYear,
      )?.netWorth ?? 0,
      openingTotal,
      "retirement overview point",
    );
  });

  it("conserves the drawdown opening balances for retirement accounts", () => {
    const model = buildModel(
      baseScenario({
        planStartAge: 65,
        planEndAge: 70,
        accounts: [
          account("a_1", "RRSP", { startBalance: 100_000 }),
          account("a_2", "TFSA", { startBalance: 50_000 }),
        ],
      }),
    );
    const firstRow = model.drawdown.rows[0];
    const startTotal = model.drawdown.accounts.reduce(
      (sum, entry) => sum + numeric(firstRow?.values[`account.${entry.key}.startBalance`]),
      0,
    );
    assertProofClose(
      startTotal,
      model.timeline.summary.retirementBalance,
      "drawdown opening conservation",
    );
  });

  it("sets annual portfolio balance from the drawdown ending total", () => {
    const model = buildModel(comprehensiveScenario());
    const annual = model.timeline.rows.filter(
      (row) => row.resolution === "annual",
    );
    annual.forEach((row) => {
      assertProofClose(
        numeric(row.values["portfolio.balance"]),
        numeric(row.values["summary.totalEndBalance"]),
        "annual portfolio balance",
      );
    });
    const monthly = model.timeline.rows.filter(
      (row) => row.resolution === "monthly",
    );
    monthly.forEach((row) => {
      assertProofClose(
        numeric(row.values["portfolio.balance"]),
        numeric(row.values["account.a_rrsp.balance"]) +
          numeric(row.values["account.a_rrif.balance"]) +
          numeric(row.values["account.a_lira.balance"]) +
          numeric(row.values["account.a_lif.balance"]) +
          numeric(row.values["account.a_tfsa.balance"]) +
          numeric(row.values["account.a_tfsa_house.balance"]) +
          numeric(row.values["account.a_nonreg.balance"]),
        "monthly portfolio balance",
      );
    });
  });

  it("aligns debt series and timeline debt values to the debt rows", () => {
    const model = buildModel(comprehensiveScenario());
    expect(model.timeline.debtSeries).toHaveLength(model.debt.rows.length);
    model.debt.rows.forEach((row, index) => {
      const point = model.timeline.debtSeries[index];
      expect(point?.ym).toBe(row.ym);
      assertProofClose(
        point?.remainingDebt ?? 0,
        numeric(row.values["debt.total.remainingDebt"]),
        "debt series remaining",
      );
      assertProofClose(
        point?.cumulativeInterest ?? 0,
        numeric(row.values["debt.total.cumulativeInterest"]),
        "debt series interest",
      );
    });

    const lastDebtYm = model.debt.rows.at(-1)?.ym ?? null;
    const lastBaselineYm = model.debt.baselineRows.at(-1)?.ym ?? null;

    model.timeline.rows.forEach((row) => {
      const period =
        row.resolution === "monthly"
          ? periodKey(String(row.key))
          : `${numeric(row.values["timeline.year"])}-12`;
      const source = [...model.debt.rows]
        .reverse()
        .find((entry) => entry.ym <= period);
      const baselineSource = [...model.debt.baselineRows]
        .reverse()
        .find((entry) => entry.ym <= period);
      const acceleratedAfterEnd = lastDebtYm !== null && period > lastDebtYm;
      const baselineAfterEnd =
        lastBaselineYm !== null && period > lastBaselineYm;

      assertProofClose(
        numeric(row.values["debt.total.remainingDebt"]),
        source ? numeric(source.values["debt.total.remainingDebt"]) : 0,
        `timeline debt ${period}`,
      );
      assertProofClose(
        numeric(row.values["debt.total.cumulativeInterest"]),
        source ? numeric(source.values["debt.total.cumulativeInterest"]) : 0,
        `timeline debt interest ${period}`,
      );
      assertProofClose(
        numeric(row.values["debtBaseline.total.remainingDebt"]),
        baselineSource
          ? numeric(baselineSource.values["debtBaseline.total.remainingDebt"])
          : 0,
        `timeline baseline debt ${period}`,
      );
      assertProofClose(
        numeric(row.values["debtBaseline.total.cumulativeInterest"]),
        baselineSource
          ? numeric(
              baselineSource.values["debtBaseline.total.cumulativeInterest"],
            )
          : 0,
        `timeline baseline debt interest ${period}`,
      );

      const acceleratedKeys = [
        "debt.total.payment",
        "debt.total.principal",
        "debt.total.interest",
        ...model.debt.sim.loans.flatMap((loan) =>
          ["paid", "principal", "interest", "endBalance"].map(
            (field) => `debt.${loan.id}.${field}`,
          ),
        ),
      ];
      for (const key of acceleratedKeys) {
        const expected =
          source && !acceleratedAfterEnd ? numeric(source.values[key]) : 0;
        assertProofClose(
          numeric(row.values[key]),
          expected,
          `timeline ${key} ${period}`,
        );
      }

      const baselineKeys = [
        "debtBaseline.total.payment",
        "debtBaseline.total.principal",
        "debtBaseline.total.interest",
        ...model.debt.sim.loans.flatMap((loan) =>
          ["paid", "principal", "interest", "endBalance"].map(
            (field) => `debtBaseline.${loan.id}.${field}`,
          ),
        ),
      ];
      for (const key of baselineKeys) {
        const expected =
          baselineSource && !baselineAfterEnd
            ? numeric(baselineSource.values[key])
            : 0;
        assertProofClose(
          numeric(row.values[key]),
          expected,
          `timeline ${key} ${period}`,
        );
      }
    });
  });

  it("reconciles every per-loan chart point with the debt simulation", () => {
    const model = buildModel(comprehensiveScenario());
    const cumulativeByLoan = new Map<string, number>();

    expect(model.timeline.debtSeries).toHaveLength(model.debt.sim.rows.length);
    model.timeline.debtSeries.forEach((point, index) => {
      const row = model.debt.sim.rows[index];
      if (!row) throw new Error("missing debt simulation row");
      expect(point.ym).toBe(row.ym);
      expect(point.loans).toHaveLength(row.perLoan.length);

      row.perLoan.forEach((payment) => {
        const cumulative =
          (cumulativeByLoan.get(payment.loanId) ?? 0) + payment.interestPaid;
        cumulativeByLoan.set(payment.loanId, cumulative);

        const pointLoan = point.loans.find(
          (entry) => entry.loanId === payment.loanId,
        );
        expect(pointLoan).toBeDefined();
        assertProofClose(
          pointLoan?.remainingDebt ?? -1,
          payment.endBalance,
          `per-loan balance ${payment.loanId} ${point.ym}`,
        );
        assertProofClose(
          pointLoan?.cumulativeInterest ?? -1,
          cumulative,
          `per-loan interest ${payment.loanId} ${point.ym}`,
        );
      });

      assertProofClose(
        point.loans.reduce((sum, entry) => sum + entry.remainingDebt, 0),
        point.remainingDebt,
        `per-loan balance total ${point.ym}`,
      );
      assertProofClose(
        point.loans.reduce(
          (sum, entry) => sum + entry.cumulativeInterest,
          0,
        ),
        point.cumulativeInterest,
        `per-loan interest total ${point.ym}`,
      );
    });

    expect(model.timeline.debtLoans).toHaveLength(model.debt.sim.loans.length);
    model.timeline.debtLoans.forEach((summary) => {
      const source = model.debt.sim.loans.find(
        (entry) => entry.id === summary.loanId,
      );
      expect(source).toBeDefined();
      expect(summary.startingBalance).toBe(source?.initialBalance);
      expect(summary.rate).toBe(source?.rate);
      expect(summary.paymentAmount).toBe(source?.paymentAmount);
      assertProofClose(
        summary.totalInterest,
        cumulativeByLoan.get(summary.loanId) ?? 0,
        `loan total interest ${summary.loanId}`,
      );
    });
  });

  it("stamps the tax data versions and scenario province", () => {
    const model = buildModel(comprehensiveScenario());
    expect(model.timeline.assumptions).toMatchObject({
      province: "ON",
      taxYear: 2026,
      taxRuleVersion: "2026.1",
      craMinimumTableVersion: "2026",
      oasClawbackThresholdYear: 2026,
      oasClawbackThreshold: 95_323,
      schemaVersion: 7,
    });
  });
});

describe("timeline proof: registry completeness", () => {
  it("has a registry column for every output id", () => {
    const model = buildModel(comprehensiveScenario());
    const registryIds = new Set(model.timeline.columns.map((column) => column.id));
    const outputIds = new Set<string>();

    const collect = (rows: ReadonlyArray<{ values: Record<string, unknown> }>) => {
      rows.forEach((row) => {
        Object.keys(row.values).forEach((id) => outputIds.add(id));
      });
    };
    collect(model.projection.rows);
    collect(model.drawdown.rows);
    collect(model.debt.rows);
    collect(model.debt.baselineRows);
    collect(model.timeline.rows as ReadonlyArray<{ values: Record<string, unknown> }>);

    const missing = [...outputIds].filter((id) => !registryIds.has(id));
    expect(missing).toEqual([]);
  });

  it("exercises every registry column in the comprehensive scenario", () => {
    const model = buildModel(comprehensiveScenario());
    const registryIds = new Set(model.timeline.columns.map((column) => column.id));
    const outputIds = new Set<string>();
    const collect = (rows: ReadonlyArray<{ values: Record<string, unknown> }>) => {
      rows.forEach((row) => {
        Object.keys(row.values).forEach((id) => outputIds.add(id));
      });
    };
    collect(model.projection.rows);
    collect(model.drawdown.rows);
    collect(model.debt.rows);
    collect(model.debt.baselineRows);
    collect(model.timeline.rows as ReadonlyArray<{ values: Record<string, unknown> }>);

    const unused = [...registryIds].filter((id) => !outputIds.has(id));
    expect(unused).toEqual([]);
  });

  it("keeps the chart-only month column out of every rendered surface", () => {
    const model = buildModel(comprehensiveScenario());
    const month = model.timeline.columns.find(
      (column) => column.id === "timeline.month",
    );
    expect(month).toBeDefined();
    expect(month?.defaultVisible).toBe(false);
    for (const surface of ["desktop", "mobile", "print"] as const) {
      expect(
        columnsForSurface(model.timeline.columns, surface).some(
          (column) => column.id === "timeline.month",
        ),
      ).toBe(false);
    }
  });
});
