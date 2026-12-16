import { describe, expect, it } from "vitest";

import { buildDebtModel } from "../../src/model/debt";
import { buildDrawdown } from "../../src/model/drawdown";
import { buildCapacityReport } from "../../src/model/capacity";
import { buildHomeModel } from "../../src/model/home";
import {
  buildProjection,
  NO_PROJECTION_ROLLOVER,
} from "../../src/model/projection";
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
  const EXPECTED_OUTCOMES: Readonly<Record<string, boolean>> = {
    "public-sector-pension": true,
    "renter-car-loan": true,
    "modest-income-renter": true,
    "tfsa-only-saver": true,
    "early-retirement-bridge": true,
    "late-starter": false,
    "lira-job-change": false,
    "retiring-with-mortgage": true,
    "visa-car-mortgage": true,
    "already-retired": true,
    "quebec-qpp": true,
    "couple-retiring-together": true,
    "couple-retiring-apart": true,
    "staggered-retirement-allocation": true,
    "first-home-purchase": true,
    "first-home-near-retirement": false,
    "workplace-dc-pension": true,
    "rdsp-disability-income": true,
  };

  it("round-trips every sample through the schema", () => {
    for (const sample of SAMPLE_SCENARIOS) {
      const roundTripped = scenarioSchema.parse(
        JSON.parse(JSON.stringify(sample.scenario)),
      );
      expect(roundTripped).toEqual(sample.scenario);
      expect(sample.scenario.schemaVersion).toBe(8);
    }
  });

  it("keeps the sample outcomes intentional", () => {
    for (const sample of SAMPLE_SCENARIOS) {
      if (sample.scenario.assumptions.desiredAfterTaxIncome <= 0) continue;
      expect(EXPECTED_OUTCOMES).toHaveProperty(sample.id);

      const report = buildCapacityReport(sample.scenario, TODAY);
      expect(report, sample.id).not.toBeNull();
      expect(report?.meetsTarget, sample.id).toBe(
        EXPECTED_OUTCOMES[sample.id],
      );
    }
  });

  it("models the survivor transition in the couple sample", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "couple-retiring-together",
    );
    if (!sample) throw new Error("missing couple-retiring-together sample");

    const debt = buildDebtModel(sample.scenario, TODAY);
    const projection = buildProjection(
      sample.scenario,
      TODAY,
      debt.rollover.projection,
    );
    const drawdown = buildDrawdown(sample.scenario, TODAY, projection);

    expect(drawdown.firstDeathCalendarYear).not.toBeNull();
    expect(drawdown.survivorPersonId).toBe("person_2");
    const survivorStart = drawdown.survivorStartCalendarYear;
    expect(survivorStart).not.toBeNull();
    const row = drawdown.rows.find(
      (entry) => entry.values["timeline.year"] === survivorStart,
    );
    expect(row).toBeDefined();
    expect(row?.values["person.1.netIncome"]).toBe(0);
    expect(row?.values["person.2.cpp"]).toBeGreaterThan(0);
    expect(row?.values["person.2.netIncome"]).toBeGreaterThan(0);
  });

  it("models a modest-income renter that meets a frugal target", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "modest-income-renter",
    );
    if (!sample) throw new Error("missing modest-income-renter sample");

    const report = buildCapacityReport(sample.scenario, TODAY);
    expect(report).not.toBeNull();
    if (!report) throw new Error("missing capacity report");

    expect(report.hasTarget).toBe(true);
    expect(report.meetsTarget).toBe(true);
    expect(report.shortfalls).toEqual([]);
    expect(report.sustainableIncome).toBeGreaterThan(report.targetIncome);
  });

  it("models a Quebec sample with QPP", () => {
    const sample = SAMPLE_SCENARIOS.find((entry) => entry.id === "quebec-qpp");
    if (!sample) throw new Error("missing quebec-qpp sample");

    const person = sample.scenario.household.persons[0]!;
    expect(sample.scenario.household.province).toBe("QC");
    expect(person.lifJurisdiction).toBe("QC");
    expect(person.cpp.baseAt65).toBeGreaterThan(0);
    expect(person.oas.baseAt65).toBeGreaterThan(0);
    expect(buildCapacityReport(sample.scenario, TODAY)?.meetsTarget).toBe(true);
  });

  it("models a TFSA-only plan through the bridge to CPP and OAS", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "tfsa-only-saver",
    );
    if (!sample) throw new Error("missing tfsa-only-saver sample");

    const report = buildCapacityReport(sample.scenario, TODAY);
    expect(report?.meetsTarget).toBe(true);

    const debt = buildDebtModel(sample.scenario, TODAY);
    const projection = buildProjection(
      sample.scenario,
      TODAY,
      debt.rollover.projection,
    );
    const drawdown = buildDrawdown(sample.scenario, TODAY, projection);

    expect(drawdown.accounts.map((account) => account.type)).toEqual(["TFSA"]);
    expect(drawdown.firstDrawdownCalendarYear).toBe(2042);
    expect(drawdown.rows[0]?.values["gov.total"]).toBe(0);
    expect(
      Number(drawdown.rows.at(-1)?.values["gov.total"] ?? 0),
    ).toBeGreaterThan(0);
  });

  it("models a projection-only saver that uses the projection length", () => {
    const sample = SAMPLE_SCENARIOS.find((entry) => entry.id === "saver-only");
    if (!sample) throw new Error("missing saver-only sample");

    const debt = buildDebtModel(sample.scenario, TODAY);
    const projection = buildProjection(
      sample.scenario,
      TODAY,
      debt.rollover.projection,
    );
    const drawdown = buildDrawdown(sample.scenario, TODAY, projection);

    expect(drawdown.empty).toBe(true);
    expect(drawdown.rows).toHaveLength(0);
    expect(projection.totalMonths).toBe(35 * 12);
    expect(projection.months).toHaveLength(35 * 12);
  });

  it("models an early-retirement bridge before CPP and OAS start", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "early-retirement-bridge",
    );
    if (!sample) throw new Error("missing early-retirement-bridge sample");

    const report = buildCapacityReport(sample.scenario, TODAY);
    expect(report?.meetsTarget).toBe(true);

    const debt = buildDebtModel(sample.scenario, TODAY);
    const projection = buildProjection(
      sample.scenario,
      TODAY,
      debt.rollover.projection,
    );
    const drawdown = buildDrawdown(sample.scenario, TODAY, projection);

    expect(drawdown.firstDrawdownCalendarYear).toBe(2031);
    expect(drawdown.rows[0]?.values["gov.total"]).toBe(0);
    expect(
      Number(drawdown.rows.at(-1)?.values["gov.total"] ?? 0),
    ).toBeGreaterThan(0);
  });

  it("tags the public-sector one-off roof expense in the drawdown year", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "public-sector-pension",
    );
    if (!sample) throw new Error("missing public-sector-pension sample");

    const debt = buildDebtModel(sample.scenario, TODAY);
    const projection = buildProjection(
      sample.scenario,
      TODAY,
      debt.rollover.projection,
    );
    const drawdown = buildDrawdown(sample.scenario, TODAY, projection);

    expect(drawdown.oneOffExpensesByYear.get(2044)).toEqual([
      {
        id: "x_roof",
        label: "Roof replacement",
        amount: 22000,
      },
    ]);
  });

  it("applies the mortgage lump sum and lowers total interest", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "retiring-with-mortgage",
    );
    if (!sample) throw new Error("missing retiring-with-mortgage sample");

    const withLumpSum = buildDebtModel(sample.scenario, TODAY);
    const withoutLumpSum = buildDebtModel(
      {
        ...sample.scenario,
        debts: { ...sample.scenario.debts, lumpSums: [] },
      },
      TODAY,
    );

    expect(sample.scenario.debts.lumpSums).toHaveLength(1);
    expect(withLumpSum.totalInterestPaid).toBeLessThan(
      withoutLumpSum.totalInterestPaid,
    );
  });

  it("models the first-home-purchase sample", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "first-home-purchase",
    );
    if (!sample) throw new Error("missing first-home-purchase sample");

    const home = buildHomeModel(sample.scenario, TODAY);
    expect(home.hbp.participations).toHaveLength(1);
    expect(home.hbp.participations[0]?.startYear).toBe(2032);
    expect(home.hbp.participations[0]?.rows[0]?.required).toBeCloseTo(
      35000 / 15,
      6,
    );
    expect(home.fhsa.withdrawals).toHaveLength(1);
    expect(home.fhsa.deadlines[0]?.deadlineYear).toBe(2028);
    expect(home.transfers).toHaveLength(1);
    expect(home.problems).toEqual([]);
  });

  it("models the workplace DC pension sample", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "workplace-dc-pension",
    );
    if (!sample) throw new Error("missing workplace-dc-pension sample");

    const dc = sample.scenario.accounts.find((entry) => entry.type === "DC");
    expect(dc).toMatchObject({
      pensionableEarnings: 112_000,
      contributionBasis: "Percent",
      employeeContributionPercent: 0.075,
      employerContributionPercent: 0.06,
      employerCapBasis: "Percent",
      employerAnnualCapPercent: 0.05,
    });

    const projection = buildProjection(sample.scenario, TODAY);
    expect(projection.openingBalances["a_dc"] ?? 0).toBeGreaterThan(370_000);

    // $700 employee + $560 employer from January to October, then the cap
    // leaves only the employee share in November and December.
    const january = projection.months.find((month) => month.ym === "2027-01");
    const november = projection.months.find((month) => month.ym === "2027-11");
    expect(january?.netFlows["a_dc"]).toBeCloseTo(1_260, 9);
    expect(november?.netFlows["a_dc"]).toBeCloseTo(700, 9);

    const report = buildCapacityReport(sample.scenario, TODAY);
    expect(report?.meetsTarget).toBe(true);

    const drawdown = buildDrawdown(sample.scenario, TODAY, projection);
    const dcAccounts = drawdown.accounts.filter(
      (account) => account.sourceType === "DC",
    );
    expect(dcAccounts).toHaveLength(2);
    expect(dcAccounts.every((account) => account.qualifier === null)).toBe(
      true,
    );
    expect(drawdown.rows.length).toBeGreaterThan(0);
  });

  it("models the first-home-near-retirement HBP drawdown overlap", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "first-home-near-retirement",
    );
    if (!sample) throw new Error("missing first-home-near-retirement sample");

    const home = buildHomeModel(sample.scenario, TODAY);
    const projection = buildProjection(
      sample.scenario,
      TODAY,
      NO_PROJECTION_ROLLOVER,
      home,
    );
    const drawdown = buildDrawdown(
      sample.scenario,
      TODAY,
      projection,
      undefined,
      home,
    );

    expect(drawdown.firstDrawdownCalendarYear).toBe(2036);
    expect(home.paymentsByYear.get(2036)).toBeCloseTo(4_000, 6);
    expect(
      Number(drawdown.rows[0]?.values["series.targetNet"] ?? 0),
    ).toBeGreaterThan(sample.scenario.assumptions.desiredAfterTaxIncome);
    expect(home.problems).toEqual([]);

    const report = buildCapacityReport(sample.scenario, TODAY);
    expect(report?.meetsTarget).toBe(false);
    expect(report?.shortfalls.length).toBeGreaterThan(0);
    // GIS delays the first shortfall from the pre-GIS age 84.
    expect(report?.firstShortfall?.age).toBe(86);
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
      690000,
    );
    expect(drawdown.rows[0]?.values["account.a_tfsa.startBalance"]).toBe(
      90000,
    );
    expect(timeline.rows.every((row) => row.resolution === "annual")).toBe(
      true,
    );

    const report = buildCapacityReport(sample.scenario, TODAY);
    expect(report?.meetsTarget).toBe(true);
  });

  it("models a mortgage that outlives retirement and then steps down", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "retiring-with-mortgage",
    );
    if (!sample) throw new Error("missing retiring-with-mortgage sample");

    const debt = buildDebtModel(sample.scenario, TODAY);
    const projection = buildProjection(
      sample.scenario,
      TODAY,
      debt.rollover.projection,
    );
    const drawdown = buildDrawdown(sample.scenario, TODAY, projection);
    const timeline = buildTimeline({
      scenario: sample.scenario,
      projection,
      drawdown,
      debt,
    });

    const debtFree = timeline.markers.debtFree;
    expect(debtFree).not.toBeNull();
    if (!debtFree) throw new Error("missing debt-free marker");

    expect(debtFree.year).toBeGreaterThan(
      drawdown.firstDrawdownCalendarYear,
    );
    expect(
      drawdown.debtPaymentsByYear.get(drawdown.firstDrawdownCalendarYear),
    ).toBeGreaterThan(0);

    const firstTarget = Number(
      drawdown.rows[0]?.values["series.targetNet"] ?? 0,
    );
    const firstBase =
      sample.scenario.assumptions.desiredAfterTaxIncome *
      Math.pow(
        1 + sample.scenario.assumptions.inflationRate,
        drawdown.firstDrawdownCalendarYear - drawdown.baseCalendarYear,
      );
    expect(firstTarget).toBeGreaterThan(firstBase);

    const ongoing = drawdown.rows.find(
      (row) => Number(row.values["timeline.year"] ?? 0) > debtFree.year,
    );
    if (!ongoing) throw new Error("missing ongoing year");
    const ongoingYear = Number(ongoing.values["timeline.year"] ?? 0);
    const ongoingBase =
      sample.scenario.assumptions.desiredAfterTaxIncome *
      Math.pow(
        1 + sample.scenario.assumptions.inflationRate,
        ongoingYear - drawdown.baseCalendarYear,
      );
    expect(Number(ongoing.values["series.targetNet"] ?? 0)).toBeCloseTo(
      ongoingBase,
      6,
    );
  });

  it("frees the mortgage payment from the three-loan sample's rollover", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "visa-car-mortgage",
    );
    if (!sample) throw new Error("missing visa-car-mortgage sample");
    const model = buildDebtModel(sample.scenario, TODAY);

    expect(
      model.sim.loans.find((loan) => loan.id === "l_visa")
        ?.recycleFreedPayment,
    ).toBe(true);
    expect(
      model.sim.loans.find((loan) => loan.id === "l_car")
        ?.recycleFreedPayment,
    ).toBe(true);
    expect(
      model.sim.loans.find((loan) => loan.id === "l_mortgage")
        ?.recycleFreedPayment,
    ).toBe(false);
    expect(payoffOrder(model)).toEqual(["l_mortgage", "l_visa", "l_car"]);
    expect(model.freedMonthlyPool).toBe(2050);
    expect(model.rollover.hasAnyRollover).toBe(true);
    expect(Object.values(model.rollover.rolloverByYm)[0]).toBe(2050);

    const mortgageOn = buildDebtModel(
      {
        ...sample.scenario,
        debts: {
          ...sample.scenario.debts,
          loans: sample.scenario.debts.loans.map((loan) =>
            loan.id === "l_mortgage"
              ? { ...loan, recycleFreedPayment: true }
              : loan,
          ),
        },
      },
      TODAY,
    );
    expect(mortgageOn.freedMonthlyPool).toBe(3000);
    expect(mortgageOn.payoffYm).not.toBe(model.payoffYm);
    expect(model.monthsToPayoff - mortgageOn.monthsToPayoff).toBeGreaterThanOrEqual(6);
    expect(model.totalInterestPaid - mortgageOn.totalInterestPaid).toBeGreaterThan(
      1000,
    );
  });

  it("keeps the multi-loan samples sensitive to the payoff strategy", () => {
    for (const id of [
      "public-sector-pension",
      "debt-payoff-only",
      "visa-car-mortgage",
    ]) {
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

  it("models the RDSP and disability income sample", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "rdsp-disability-income",
    );
    if (!sample) throw new Error("missing rdsp-disability-income sample");
    const projection = buildProjection(sample.scenario, TODAY);
    const rdspMonth = projection.months[0];
    expect(rdspMonth?.ym).toBe("2027-01");
    expect(rdspMonth?.netFlows["a_rdsp"]).toBeCloseTo(
      300 + (3500 + 1000) / 12,
      6,
    );
    expect(projection.accountBasisBalances.get("a_rdsp")?.[0]).toBe(
      30300,
    );

    const drawdown = buildDrawdown(sample.scenario, TODAY, projection);
    expect(drawdown.firstDrawdownCalendarYear).toBe(2044);
    const first = drawdown.rows[0];
    expect(Number(first?.values["gov.cppDisability"] ?? 0)).toBeGreaterThan(
      0,
    );
    expect(
      Number(first?.values["gov.provincialSupport"] ?? 0),
    ).toBeGreaterThan(0);
    expect(Number(first?.values["account.a_rdsp.ldapMin"] ?? 0)).toBeGreaterThan(
      0,
    );
    const at65 = drawdown.rows.find(
      (row) => Number(row.values["timeline.age"] ?? 0) === 65,
    );
    expect(Number(at65?.values["gov.cppDisability"] ?? 0)).toBe(0);
    expect(Number(at65?.values["gov.cpp"] ?? 0)).toBeGreaterThan(0);
  });

  it("switches each account in the staggered allocation sample at its own entry", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "staggered-retirement-allocation",
    );
    if (!sample) {
      throw new Error("missing staggered-retirement-allocation sample");
    }
    const projection = buildProjection(sample.scenario, TODAY);
    const drawdown = buildDrawdown(sample.scenario, TODAY, projection);
    const entries = drawdown.accounts.map((entry) => ({
      source: entry.sourceAccountId,
      entryYear: entry.entryYear,
      annualReturn: entry.annualReturn,
    }));

    expect(
      entries.map((entry) => [entry.source, entry.entryYear]),
    ).toEqual([
      ["a_rrsp_1", 2028],
      ["a_rrsp_2", 2036],
    ]);
    expect(entries[0]?.annualReturn).toBeCloseTo(0.051, 12);
    expect(entries[1]?.annualReturn).toBeCloseTo(0.045, 12);
  });
});
