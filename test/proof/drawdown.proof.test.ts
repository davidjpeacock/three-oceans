import { describe, expect, it } from "vitest";

import { buildDrawdown } from "../../src/model/drawdown";
import { turnedAgeForYear } from "../../src/model/dates";
import { parseLocalDate } from "../../src/model/parse";
import { buildProjection } from "../../src/model/projection";
import { referenceTax } from "./reference/tax";
import {
  referenceLifYear,
  referenceRrifYear,
  referenceRrspYear,
  referenceTfsaYear,
} from "./reference/drawdown";
import { LIF_ANCHORS, lifFamily, referenceCraRate } from "./reference/lif";
import {
  TODAY,
  account,
  baseScenario,
  pension,
  type ScenarioOptions,
} from "../fixtures/scenarios";
import { assertProofClose } from "./tolerance";

function oneYear(
  type: "RRSP" | "RRIF" | "LIF" | "TFSA",
  startBalance: number,
  target: number,
  annualReturn: number,
  overrides: {
    rrspConversionAge?: number;
    liraConversionAge?: number;
    liraUnlockPercent?: number;
    lifJurisdiction?: ScenarioOptions["lifJurisdiction"];
  } = {},
) {
  const scenario = baseScenario({
    birthDate: "1970-06-15",
    planStartAge: 65,
    planEndAge: 65,
    rrspConversionAge: overrides.rrspConversionAge ?? 71,
    liraConversionAge: overrides.liraConversionAge ?? 71,
    liraUnlockPercent: overrides.liraUnlockPercent ?? 0,
    ...(overrides.lifJurisdiction
      ? { lifJurisdiction: overrides.lifJurisdiction }
      : {}),
    desiredAfterTaxIncome: target,
    desiredIncomeUnit: "Annual",
    inflationRate: 0,
    accounts: [
      account("a_1", type, {
        startBalance,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn,
      }),
    ],
  });
  const projection = buildProjection(scenario, TODAY);
  const drawdown = buildDrawdown(scenario, TODAY, projection);
  return {
    scenario,
    projection,
    drawdown,
    opening: projection.openingBalances.a_1 ?? 0,
    row: drawdown.rows[0],
  };
}

function rowNumber(
  row: { values: Readonly<Record<string, number | string | boolean>> } | undefined,
  key: string,
): number {
  const value = row?.values[key];
  return typeof value === "number" ? value : 0;
}

describe("drawdown proof: single-account reference", () => {
  it("matches the RRIF minimum, extra draw, ending balance, and tax", () => {
    for (const startBalance of [0, 50_000, 200_000]) {
      for (const target of [0, 30_000, 100_000]) {
        for (const annualReturn of [0, 0.05]) {
          const result = oneYear("RRIF", startBalance, target, annualReturn);
          const reference = referenceRrifYear(
            result.opening,
            65,
            target,
            annualReturn,
            "ON",
          );

          assertProofClose(
            rowNumber(result.row, "account.a_1.craMin"),
            reference.minimum,
            "RRIF minimum",
          );
          assertProofClose(
            rowNumber(result.row, "account.a_1.extraDraw") +
              rowNumber(result.row, "account.a_1.overflowDraw"),
            reference.withdrawal - reference.minimum,
            "RRIF extra draw",
          );
          assertProofClose(
            rowNumber(result.row, "account.a_1.endBalance"),
            reference.endingBalance,
            "RRIF ending balance",
          );
          assertProofClose(
            rowNumber(result.row, "summary.tax"),
            reference.tax,
            "RRIF tax",
          );
          assertProofClose(
            rowNumber(result.row, "summary.netIncome"),
            reference.netIncome,
            "RRIF net income",
          );
        }
      }
    }
  });

  it("matches an unconverted RRSP with no mandatory minimum", () => {
    for (const startBalance of [0, 50_000, 200_000]) {
      for (const target of [0, 30_000, 100_000]) {
        for (const annualReturn of [0, 0.05]) {
          const result = oneYear(
            "RRSP",
            startBalance,
            target,
            annualReturn,
            { rrspConversionAge: 71 },
          );
          const reference = referenceRrspYear(
            result.opening,
            65,
            target,
            annualReturn,
            "ON",
            false,
          );
          expect(rowNumber(result.row, "account.a_1.craMin")).toBe(0);
          assertProofClose(
            rowNumber(result.row, "account.a_1.extraDraw") +
              rowNumber(result.row, "account.a_1.overflowDraw"),
            reference.withdrawal,
            "RRSP withdrawal",
          );
          assertProofClose(
            rowNumber(result.row, "account.a_1.endBalance"),
            reference.endingBalance,
            "RRSP ending balance",
          );
          assertProofClose(
            rowNumber(result.row, "summary.netIncome"),
            reference.netIncome,
            "RRSP net income",
          );
        }
      }
    }
  });

  it("matches a converted RRSP through the RRIF minimum rule", () => {
    const result = oneYear("RRSP", 200_000, 0, 0, {
      rrspConversionAge: 65,
    });
    const reference = referenceRrspYear(
      result.opening,
      65,
      0,
      0,
      "ON",
      true,
    );
    assertProofClose(
      rowNumber(result.row, "account.a_1.craMin"),
      reference.minimum,
      "converted RRSP minimum",
    );
    assertProofClose(
      rowNumber(result.row, "account.a_1.endBalance"),
      reference.endingBalance,
      "converted RRSP ending balance",
    );
  });

  it("matches the TFSA tax-free shortfall rule", () => {
    for (const startBalance of [0, 50_000, 200_000]) {
      for (const target of [0, 30_000, 100_000]) {
        for (const annualReturn of [0, 0.05]) {
          const result = oneYear("TFSA", startBalance, target, annualReturn);
          const reference = referenceTfsaYear(
            result.opening,
            target,
            annualReturn,
          );
          assertProofClose(
            rowNumber(result.row, "account.a_1.withdrawal"),
            reference.withdrawal,
            "TFSA withdrawal",
          );
          assertProofClose(
            rowNumber(result.row, "account.a_1.endBalance"),
            reference.endingBalance,
            "TFSA ending balance",
          );
          expect(rowNumber(result.row, "summary.tax")).toBe(0);
          assertProofClose(
            rowNumber(result.row, "summary.netIncome"),
            reference.netIncome,
            "TFSA net income",
          );
        }
      }
    }
  });
});

describe("drawdown proof: minimum and LIF boundaries", () => {
  it("applies the CRA minimum at every age from 50 through 100", () => {
    const scenario = baseScenario({
      birthDate: "1990-06-15",
      planStartAge: 50,
      planEndAge: 100,
      desiredAfterTaxIncome: 0,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      accounts: [
        account("a_1", "RRIF", {
          startBalance: 100_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0,
        }),
      ],
    });
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);
    expect(drawdown.rows).toHaveLength(51);

    drawdown.rows.forEach((row, index) => {
      const age = 50 + index;
      const expectedRate = referenceCraRate(age);
      assertProofClose(
        rowNumber(row, "account.a_1.craMinRate"),
        expectedRate,
        `CRA rate at ${age}`,
        "rate",
      );
      const startBalance = rowNumber(row, "account.a_1.startBalance");
      assertProofClose(
        rowNumber(row, "account.a_1.craMin"),
        startBalance * expectedRate,
        `CRA minimum at ${age}`,
      );
      assertProofClose(
        rowNumber(row, "account.a_1.extraDraw") +
          rowNumber(row, "account.a_1.overflowDraw"),
        0,
        `no extra draw at ${age}`,
      );
    });
  });

  it("matches the independent reference for a retired plan's first year", () => {
    const scenario = baseScenario({
      birthDate: "1948-03-10",
      planStartAge: 65,
      planEndAge: 80,
      desiredAfterTaxIncome: 0,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      accounts: [
        account("a_1", "RRIF", {
          startBalance: 100_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0.05,
        }),
      ],
    });
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);
    const reference = referenceRrifYear(100_000, 78, 0, 0.05, "ON");
    const row = drawdown.rows[0];

    expect(drawdown.retired).toBe(true);
    expect(drawdown.startAge).toBe(78);
    expect(drawdown.firstDrawdownCalendarYear).toBe(2027);
    expect(rowNumber(row, "timeline.year")).toBe(2027);
    expect(rowNumber(row, "timeline.age")).toBe(78);
    assertProofClose(
      rowNumber(row, "account.a_1.craMin"),
      reference.minimum,
      "retired CRA minimum",
    );
    assertProofClose(
      rowNumber(row, "account.a_1.endBalance"),
      reference.endingBalance,
      "retired ending balance",
    );
  });

  it("matches LIF anchors for every jurisdiction family", () => {
    for (const jurisdiction of [
      "ON",
      "MB",
      "FED",
      "QC",
    ] as const) {
      const scenario = baseScenario({
        birthDate: "1990-06-15",
        planStartAge: 50,
        planEndAge: 100,
        lifJurisdiction: jurisdiction,
        desiredAfterTaxIncome: 0,
        desiredIncomeUnit: "Annual",
        inflationRate: 0,
        accounts: [
          account("a_1", "LIF", {
            startBalance: 100_000,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            annualReturn: 0,
          }),
        ],
      });
      const projection = buildProjection(scenario, TODAY);
      const drawdown = buildDrawdown(scenario, TODAY, projection);
      const family = lifFamily(jurisdiction);
      const anchors = LIF_ANCHORS[family];

      drawdown.rows.forEach((row, index) => {
        const age = 50 + index;
        const expectedLifRate = anchors[age];
        if (expectedLifRate === undefined) return;
        assertProofClose(
          rowNumber(row, "account.a_1.lifMaxRate"),
          expectedLifRate,
          `${jurisdiction} LIF rate at ${age}`,
          "rate",
        );
        const startBalance = rowNumber(row, "account.a_1.startBalance");
        assertProofClose(
          rowNumber(row, "account.a_1.maxDraw"),
          startBalance * expectedLifRate,
          `${jurisdiction} LIF maximum at ${age}`,
        );
        assertProofClose(
          rowNumber(row, "account.a_1.minDraw"),
          startBalance * referenceCraRate(age),
          `${jurisdiction} LIF minimum at ${age}`,
        );
      });
    }
  });

  it("matches the single-account LIF reference at anchor ages", () => {
    for (const age of [50, 55, 65, 71, 90, 100]) {
      const scenario = baseScenario({
        birthDate: "1990-06-15",
        planStartAge: age,
        planEndAge: age,
        lifJurisdiction: "ON",
        desiredAfterTaxIncome: 0,
        desiredIncomeUnit: "Annual",
        inflationRate: 0,
        accounts: [
          account("a_1", "LIF", {
            startBalance: 200_000,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            annualReturn: 0,
          }),
        ],
      });
      const projection = buildProjection(scenario, TODAY);
      const drawdown = buildDrawdown(scenario, TODAY, projection);
      const opening = projection.openingBalances.a_1 ?? 0;
      const reference = referenceLifYear(
        opening,
        age,
        0,
        0,
        "ON",
        "ON",
      );
      const row = drawdown.rows[0];
      assertProofClose(
        rowNumber(row, "account.a_1.minDraw"),
        reference.minimum,
        `LIF min at ${age}`,
      );
      assertProofClose(
        rowNumber(row, "account.a_1.maxDraw"),
        reference.maximum,
        `LIF max at ${age}`,
      );
      assertProofClose(
        rowNumber(row, "account.a_1.endBalance"),
        reference.endingBalance,
        `LIF ending at ${age}`,
      );
    }
  });
});

describe("drawdown proof: conversion timing", () => {
  it("has no minimum in the conversion year and a minimum the following year", () => {
    const scenario = baseScenario({
      birthDate: "1970-06-15",
      planStartAge: 65,
      planEndAge: 67,
      rrspConversionAge: 66,
      desiredAfterTaxIncome: 0,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      accounts: [
        account("a_1", "RRSP", {
          startBalance: 500_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0,
        }),
      ],
    });
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);

    expect(drawdown.rows).toHaveLength(3);
    expect(rowNumber(drawdown.rows[0], "account.a_1.craMin")).toBe(0);
    expect(rowNumber(drawdown.rows[1], "account.a_1.craMin")).toBeGreaterThan(
      0,
    );
    expect(rowNumber(drawdown.rows[2], "account.a_1.craMin")).toBeGreaterThan(
      0,
    );
  });

  it("allows optional pre-conversion RRSP withdrawals", () => {
    const result = oneYear("RRSP", 500_000, 60_000, 0, {
      rrspConversionAge: 71,
    });
    expect(rowNumber(result.row, "account.a_1.craMin")).toBe(0);
    expect(
      rowNumber(result.row, "account.a_1.extraDraw") +
        rowNumber(result.row, "account.a_1.overflowDraw"),
    ).toBeGreaterThan(0);
    expect(rowNumber(result.row, "summary.netIncome")).toBeCloseTo(
      60_000,
      2,
    );
  });
});

describe("drawdown proof: TFSA shield and registered overflow", () => {
  function shieldScenario(tfsaBalance: number) {
    return baseScenario({
      birthDate: "1970-06-15",
      planStartAge: 65,
      planEndAge: 65,
      desiredAfterTaxIncome: 120_000,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      oas: { baseAt65: 20_000, unit: "Annual" as const, startAge: 65 },
      accounts: [
        account("a_1", "RRIF", {
          startBalance: 500_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0,
        }),
        account("a_2", "TFSA", {
          startBalance: tfsaBalance,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0,
        }),
      ],
    });
  }

  it("stops registered draws at the clawback threshold and fills the rest from the TFSA", () => {
    const scenario = shieldScenario(100_000);
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);
    const row = drawdown.rows[0];
    const threshold = 95_323;
    const baseTaxable = 20_000 + 20_000;

    assertProofClose(
      rowNumber(row, "account.a_1.extraDraw"),
      threshold - baseTaxable,
      "registered draw stops at clawback threshold",
    );
    expect(rowNumber(row, "account.a_1.overflowDraw")).toBe(0);
    expect(rowNumber(row, "account.a_2.withdrawal")).toBeGreaterThan(0);
    expect(rowNumber(row, "summary.netIncome")).toBeCloseTo(120_000, 2);
    const birthDate = parseLocalDate(scenario.household.persons[0]!.birthDate);
    if (!birthDate) throw new Error("Invalid birthDate");
    const age = turnedAgeForYear(
      birthDate,
      rowNumber(row, "timeline.age"),
    );
    assertProofClose(
      rowNumber(row, "summary.tax"),
      referenceTax(threshold, 20_000, 1, "ON", age),
      "shield tax at threshold",
    );
  });

  it("uses registered overflow and clawback once the TFSA is exhausted", () => {
    const scenario = shieldScenario(0);
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);
    const row = drawdown.rows[0];
    const threshold = 95_323;

    expect(rowNumber(row, "account.a_1.overflowDraw")).toBeGreaterThan(0);
    expect(rowNumber(row, "summary.netIncome")).toBeCloseTo(120_000, 2);
    const taxable =
      rowNumber(row, "gov.total") +
      rowNumber(row, "series.rrifDraw");
    expect(taxable).toBeGreaterThan(threshold);
    const birthDate = parseLocalDate(scenario.household.persons[0]!.birthDate);
    if (!birthDate) throw new Error("Invalid birthDate");
    const age = turnedAgeForYear(
      birthDate,
      rowNumber(row, "timeline.age"),
    );
    assertProofClose(
      rowNumber(row, "summary.tax"),
      referenceTax(taxable, 20_000, 1, "ON", age),
      "overflow tax includes clawback",
    );
  });
});

describe("drawdown proof: cash-flow and tax conservation", () => {
  it("conserves gross, tax, net, withdrawals, and ending balances", () => {
    const scenario = baseScenario({
      birthDate: "1970-06-15",
      planStartAge: 65,
      planEndAge: 75,
      rrspConversionAge: 71,
      liraConversionAge: 65,
      liraUnlockPercent: 0.5,
      desiredAfterTaxIncome: 90_000,
      desiredIncomeUnit: "Annual",
      inflationRate: 0.02,
      cpp: { baseAt65: 1_200, unit: "Annual" as const, startAge: 65 },
      oas: { baseAt65: 700, unit: "Annual" as const, startAge: 65 },
      accounts: [
        account("a_rrsp", "RRSP", { startBalance: 300_000 }),
        account("a_rrif", "RRIF", { startBalance: 200_000 }),
        account("a_lira", "LIRA", { startBalance: 150_000 }),
        account("a_lif", "LIF", { startBalance: 120_000 }),
        account("a_tfsa", "TFSA", { startBalance: 80_000 }),
      ],
      pensions: [
        pension("p_1", {
          startAge: 60,
          benefitAmount: 24_000,
          benefitUnit: "Annual",
          bridgeTo65: 6_000,
          indexingShare: 0.5,
        }),
      ],
    });
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);
    expect(drawdown.rows.length).toBe(11);

    drawdown.rows.forEach((row, index) => {
      const year = rowNumber(row, "timeline.year");
      const factor = Math.pow(
        1 + scenario.assumptions.inflationRate,
        Math.max(0, year - drawdown.baseCalendarYear),
      );
      const gross =
        rowNumber(row, "summary.portfolioWithdrawal") +
        rowNumber(row, "gov.total") +
        rowNumber(row, "pension.total");
      const tax = rowNumber(row, "summary.tax");
      const net = rowNumber(row, "summary.netIncome");
      const taxable =
        rowNumber(row, "gov.total") +
        rowNumber(row, "pension.total") +
        rowNumber(row, "series.lifDraw") +
        rowNumber(row, "series.rrifDraw") +
        rowNumber(row, "series.rrspDraw") +
        rowNumber(row, "series.unlockedLiraDraw");
      const withdrawalTotal =
        rowNumber(row, "series.lifDraw") +
        rowNumber(row, "series.rrifDraw") +
        rowNumber(row, "series.rrspDraw") +
        rowNumber(row, "series.unlockedLiraDraw") +
        rowNumber(row, "series.tfsaDraw");
      const endingTotal =
        rowNumber(row, "series.lifEndBalance") +
        rowNumber(row, "series.rrifEndBalance") +
        rowNumber(row, "series.rrspEndBalance") +
        rowNumber(row, "series.unlockedLiraEndBalance") +
        rowNumber(row, "series.tfsaEndBalance");

      assertProofClose(net, gross - tax, `net = gross - tax at ${index}`);
      assertProofClose(
        rowNumber(row, "summary.totalGross"),
        gross,
        `total gross at ${index}`,
      );
      assertProofClose(
        rowNumber(row, "summary.portfolioWithdrawal"),
        withdrawalTotal,
        `portfolio withdrawal at ${index}`,
      );
      assertProofClose(
        rowNumber(row, "summary.totalEndBalance"),
        endingTotal,
        `total ending balance at ${index}`,
      );
      const birthDate = parseLocalDate(scenario.household.persons[0]!.birthDate);
      if (!birthDate) throw new Error("Invalid birthDate");
      const age = turnedAgeForYear(
        birthDate,
        rowNumber(row, "timeline.age"),
      );
      assertProofClose(
        tax,
        referenceTax(
          taxable,
          rowNumber(row, "gov.oas"),
          factor,
          scenario.household.province,
          age,
        ),
        `tax recomputation at ${index}`,
      );
      expect(gross).toBeGreaterThanOrEqual(0);
      expect(tax).toBeGreaterThanOrEqual(0);
      expect(net).toBeGreaterThanOrEqual(0);
    });
  });

  it("conserves each account's start, withdrawal, and ending balance", () => {
    const scenario = baseScenario({
      birthDate: "1970-06-15",
      planStartAge: 65,
      planEndAge: 70,
      rrspConversionAge: 66,
      liraConversionAge: 65,
      liraUnlockPercent: 0.5,
      desiredAfterTaxIncome: 80_000,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      accounts: [
        account("a_rrsp", "RRSP", { startBalance: 200_000, annualReturn: 0.04 }),
        account("a_rrif", "RRIF", { startBalance: 100_000, annualReturn: 0.03 }),
        account("a_lira", "LIRA", { startBalance: 150_000, annualReturn: 0.02 }),
        account("a_lif", "LIF", { startBalance: 120_000, annualReturn: 0.01 }),
        account("a_tfsa", "TFSA", { startBalance: 80_000, annualReturn: 0.05 }),
      ],
    });
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);

    const previousEnd = new Map<string, number>(
      drawdown.accounts.map((entry) => [
        entry.key,
        projection.openingBalances[entry.sourceAccountId] ?? entry.initialBalance,
      ]),
    );
    // A split LIRA divides the opening balance between its two keys.
    const lira = drawdown.accounts.filter(
      (entry) => entry.sourceAccountId === "a_lira",
    );
    if (lira.length === 2) {
      const opening = projection.openingBalances.a_lira ?? 0;
      const locked = lira.find((entry) => entry.qualifier === "locked");
      const unlocked = lira.find((entry) => entry.qualifier === "unlocked");
      if (locked) previousEnd.set("a_lira.locked", locked.initialBalance);
      if (unlocked) previousEnd.set("a_lira.unlocked", unlocked.initialBalance);
      expect(locked?.initialBalance ?? 0).toBeCloseTo(opening * 0.5, 6);
    }

    drawdown.rows.forEach((row, rowIndex) => {
      drawdown.accounts.forEach((entry) => {
        const base = `account.${entry.key}`;
        const start = rowNumber(row, `${base}.startBalance`);
        const field =
          entry.type === "TFSA"
            ? "withdrawal"
            : entry.type === "LIF" || entry.type === "LIRA"
              ? "minDraw"
              : "craMin";
        const withdrawal =
          rowNumber(row, `${base}.${field}`) +
          rowNumber(row, `${base}.extraDraw`) +
          rowNumber(row, `${base}.overflowDraw`);
        const ending = rowNumber(row, `${base}.endBalance`);
        assertProofClose(
          start,
          previousEnd.get(entry.key) ?? 0,
          `${entry.key} start continuity at row ${rowIndex}`,
        );
        assertProofClose(
          ending,
          Math.max(0, (start - withdrawal) * (1 + entry.annualReturn)),
          `${entry.key} ending identity at row ${rowIndex}`,
        );
        previousEnd.set(entry.key, ending);
      });
    });
  });
});

describe("drawdown proof: LIRA split", () => {
  it("splits the opening balance according to the jurisdiction cap", () => {
    const scenario = baseScenario({
      birthDate: "1970-06-15",
      planStartAge: 65,
      planEndAge: 65,
      liraConversionAge: 65,
      liraUnlockPercent: 0.5,
      lifJurisdiction: "ON",
      desiredAfterTaxIncome: 0,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      accounts: [
        account("a_1", "LIRA", {
          startBalance: 500_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0,
        }),
      ],
    });
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);
    expect(drawdown.accounts.map((entry) => entry.key)).toEqual([
      "a_1.locked",
      "a_1.unlocked",
    ]);
    assertProofClose(
      drawdown.accounts.find((entry) => entry.qualifier === "locked")
        ?.initialBalance ?? 0,
      250_000,
      "locked LIRA share",
    );
    assertProofClose(
      drawdown.accounts.find((entry) => entry.qualifier === "unlocked")
        ?.initialBalance ?? 0,
      250_000,
      "unlocked LIRA share",
    );
  });
});

describe("drawdown proof: DC pension", () => {
  it("defers the first LIF minimum to the year after conversion", () => {
    const scenario = baseScenario({
      birthDate: "1970-06-15",
      planStartAge: 65,
      planEndAge: 67,
      desiredAfterTaxIncome: 0,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      accounts: [
        account("a_dc", "DC", {
          conversion: "LIF",
          startBalance: 500_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          employerContributionAmount: 0,
          annualReturn: 0,
        }),
      ],
    });
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);

    expect(drawdown.rows).toHaveLength(3);
    expect(rowNumber(drawdown.rows[0], "account.a_dc.minDraw")).toBe(0);
    assertProofClose(
      rowNumber(drawdown.rows[1], "account.a_dc.minDraw"),
      500_000 * referenceCraRate(66),
      "DC first LIF minimum",
    );
  });

  it("splits a locked DC balance using the LIRA jurisdiction cap", () => {
    const scenario = baseScenario({
      birthDate: "1970-06-15",
      planStartAge: 65,
      planEndAge: 65,
      liraUnlockPercent: 0.5,
      lifJurisdiction: "ON",
      desiredAfterTaxIncome: 0,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      accounts: [
        account("a_dc", "DC", {
          conversion: "LIF",
          startBalance: 500_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          employerContributionAmount: 0,
          annualReturn: 0,
        }),
      ],
    });
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);

    expect(drawdown.accounts.map((entry) => entry.key)).toEqual([
      "a_dc.locked",
      "a_dc.unlocked",
    ]);
    expect(drawdown.accounts.every((entry) => entry.sourceType === "DC")).toBe(
      true,
    );
    expect(drawdown.accounts.every((entry) => entry.qualifier === null)).toBe(
      true,
    );
    assertProofClose(
      drawdown.accounts.find((entry) => entry.key === "a_dc.locked")
        ?.initialBalance ?? 0,
      250_000,
      "locked DC share",
    );
    assertProofClose(
      drawdown.accounts.find((entry) => entry.key === "a_dc.unlocked")
        ?.initialBalance ?? 0,
      250_000,
      "unlocked DC share",
    );
  });
});

describe("drawdown proof: one-off retirement expenses", () => {
  it("adds the amount to the containing year's target", () => {
    const accounts = [
      account("a_1", "RRSP", {
        startBalance: 1_000_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.04,
      }),
    ];
    const base = baseScenario({
      desiredAfterTaxIncome: 40_000,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      accounts,
    });
    const withExpense = baseScenario({
      desiredAfterTaxIncome: 40_000,
      desiredIncomeUnit: "Annual",
      inflationRate: 0,
      accounts,
      oneOffExpenses: [
        { id: "x_1", date: "2040-06-15", amount: 12_000 },
      ],
    });
    const baseDrawdown = buildDrawdown(
      base,
      TODAY,
      buildProjection(base, TODAY),
    );
    const expenseDrawdown = buildDrawdown(
      withExpense,
      TODAY,
      buildProjection(withExpense, TODAY),
    );
    const baseRow = baseDrawdown.rows.find(
      (row) => row.values["timeline.year"] === 2040,
    );
    const expenseRow = expenseDrawdown.rows.find(
      (row) => row.values["timeline.year"] === 2040,
    );
    assertProofClose(
      rowNumber(expenseRow, "series.targetNet") -
        rowNumber(baseRow, "series.targetNet"),
      12_000,
      "one-off expense target add-on",
    );
    expect(rowNumber(expenseRow, "summary.totalGross")).toBeGreaterThanOrEqual(
      rowNumber(baseRow, "summary.totalGross"),
    );
  });
});
