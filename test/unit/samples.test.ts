import { describe, expect, it } from "vitest";

import { buildDebtModel } from "../../src/model/debt";
import { buildDrawdown } from "../../src/model/drawdown";
import { buildProjection } from "../../src/model/projection";
import { buildTimeline } from "../../src/model/timeline";
import { SAMPLE_SCENARIOS } from "../../src/schema/samples";
import { scenarioSchema } from "../../src/schema/scenario";

const TODAY = "2026-12-07";

function payoffOrder(
  model: ReturnType<typeof buildDebtModel>,
): readonly string[] {
  const order: string[] = [];
  for (const row of model.sim.rows) {
    for (const payment of row.perLoan) {
      if (payment.endBalance <= 0.005 && !order.includes(payment.loanId)) {
        order.push(payment.loanId);
      }
    }
  }
  return order;
}

describe("sample scenarios", () => {
  it("round-trips every sample through the schema", () => {
    for (const sample of SAMPLE_SCENARIOS) {
      const roundTripped = scenarioSchema.parse(
        JSON.parse(JSON.stringify(sample.scenario)),
      );
      expect(roundTripped).toEqual(sample.scenario);
    }
  });

  it("opens the already-retired sample from today's balances", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "already-retired",
    );
    if (!sample) throw new Error("missing already-retired sample");

    const scenario = scenarioSchema.parse(
      JSON.parse(JSON.stringify(sample.scenario)),
    );
    const debt = buildDebtModel(scenario, TODAY);
    const projection = buildProjection(
      scenario,
      TODAY,
      debt.rollover.projection,
    );
    const drawdown = buildDrawdown(scenario, TODAY, projection);
    const timeline = buildTimeline({ scenario, projection, drawdown, debt });

    expect(projection.retired).toBe(true);
    expect(projection.months).toEqual([]);
    expect(projection.openingBalanceSource).toBe("today");
    for (const account of scenario.accounts) {
      expect(projection.openingBalances[account.id]).toBe(
        account.startBalance,
      );
    }

    expect(drawdown.retired).toBe(true);
    expect(drawdown.startAge).toBe(78);
    expect(drawdown.endAge).toBe(95);
    expect(drawdown.firstDrawdownCalendarYear).toBe(2027);
    expect(drawdown.rows).toHaveLength(18);
    expect(drawdown.rows[0]?.values["account.a_rrif.startBalance"]).toBe(
      480000,
    );
    expect(drawdown.rows[0]?.values["account.a_tfsa.startBalance"]).toBe(
      90000,
    );
    expect(timeline.rows.every((row) => row.resolution === "annual")).toBe(
      true,
    );
  });

  it("keeps the multi-loan samples sensitive to the payoff strategy", () => {
    for (const id of ["public-sector-pension", "debt-payoff-only"]) {
      const sample = SAMPLE_SCENARIOS.find((entry) => entry.id === id);
      if (!sample) throw new Error(`missing ${id} sample`);
      const withStrategy = (strategy: "Avalanche" | "Snowball") =>
        buildDebtModel(
          {
            ...sample.scenario,
            debts: { ...sample.scenario.debts, strategy },
          },
          TODAY,
        );

      const avalanche = withStrategy("Avalanche");
      const snowball = withStrategy("Snowball");

      expect(payoffOrder(avalanche)).not.toEqual(payoffOrder(snowball));
      expect(avalanche.totalInterestPaid).not.toBe(
        snowball.totalInterestPaid,
      );
    }
  });
});
