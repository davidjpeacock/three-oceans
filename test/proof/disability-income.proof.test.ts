import { describe, expect, it } from "vitest";

import { buildDrawdown } from "../../src/model/drawdown";
import { buildProjection } from "../../src/model/projection";
import { GIS_2026 } from "../../src/model/tax-config";
import type { Account, Scenario } from "../../src/schema/scenario";
import {
  TODAY,
  account,
  baseScenario,
  householdScenario,
  pension,
  provincialSupport,
  type ScenarioOptions,
} from "../fixtures/scenarios";
import { referenceTax } from "./reference/tax";
import { assertProofClose } from "./tolerance";

type RetiredOptions = Omit<Partial<ScenarioOptions>, "accounts"> & {
  readonly accounts?: Account[];
};

/**
 * A retired one-person plan whose first drawdown year is 2027, so row ages are
 * exactly `firstAge`, `firstAge + 1`, ... and opening balances are today's
 * balances without an accumulation runway.
 */
function retiredScenario(firstAge: number, options: RetiredOptions = {}): Scenario {
  const birthYear = 2026 - firstAge;
  return baseScenario({
    birthDate: `${birthYear}-06-15`,
    planStartAge: 50,
    planEndAge: firstAge + 25,
    inflationRate: 0,
    desiredAfterTaxIncome: 0,
    desiredIncomeUnit: "Annual",
    accounts: [
      account("a_tfsa", "TFSA", {
        startBalance: 1_000_000,
        contributionAmount: 0,
        annualReturn: 0,
      }),
    ],
    ...options,
  });
}

function rowNumber(
  row:
    | { readonly values: Readonly<Record<string, number | string | boolean>> }
    | undefined,
  key: string,
): number {
  const value = row?.values[key];
  return typeof value === "number" ? value : 0;
}

function referenceLdapRate(age: number): number {
  return 1 / (Math.max(80, age) + 3 - age);
}

function referenceRdspTaxableShare(
  balance: number,
  basis: number,
): number {
  if (balance <= 0) return 0;
  return Math.min(1, Math.max(0, 1 - basis / balance));
}

function referenceSingleGis(countableIncome: number): number {
  const annualMaximum = GIS_2026.single.maxMonthly * 12;
  const cutoff = GIS_2026.single.incomeCutoff;
  return Math.max(0, annualMaximum * (1 - countableIncome / cutoff));
}

describe("RDSP and disability income proof", () => {
  it("matches the LDAP formula and the 10% PGAP cap across ages 59–95", () => {
    const scenario = retiredScenario(59, {
      planEndAge: 95,
      accounts: [
        account("a_rdsp", "RDSP", {
          startBalance: 1_000_000,
          startingContributionBasis: 1_000_000,
          contributionAmount: 0,
          annualReturn: 0.04,
        }),
      ],
    });
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);
    expect(drawdown.firstDrawdownCalendarYear).toBe(2027);
    expect(drawdown.startAge).toBe(59);

    let expectedBalance = 1_000_000;
    drawdown.rows.forEach((row, index) => {
      const age = 59 + index;
      const rate = referenceLdapRate(age);
      const minimum = Math.min(expectedBalance, expectedBalance * rate);
      const maximumRate = Math.max(rate, 0.1);
      const maximum = Math.min(expectedBalance, expectedBalance * maximumRate);
      const expectedEnd = Math.max(
        0,
        (expectedBalance - minimum) * (1 + 0.04),
      );

      assertProofClose(
        rowNumber(row, "timeline.age"),
        age,
        `RDSP LDAP age ${age}`,
        "rate",
      );
      assertProofClose(
        rowNumber(row, "account.a_rdsp.startBalance"),
        expectedBalance,
        `RDSP starting balance at ${age}`,
      );
      assertProofClose(
        rowNumber(row, "account.a_rdsp.ldapMinRate"),
        rate,
        `LDAP rate at ${age}`,
        "rate",
      );
      assertProofClose(
        rowNumber(row, "account.a_rdsp.ldapMin"),
        minimum,
        `LDAP minimum at ${age}`,
      );
      assertProofClose(
        rowNumber(row, "account.a_rdsp.ldapMaxRate"),
        maximumRate,
        `LDAP maximum rate at ${age}`,
        "rate",
      );
      assertProofClose(
        rowNumber(row, "account.a_rdsp.ldapMax"),
        maximum,
        `LDAP maximum at ${age}`,
      );
      expect(rowNumber(row, "account.a_rdsp.extraDraw")).toBeCloseTo(0, 8);
      expect(rowNumber(row, "account.a_rdsp.overflowDraw")).toBeCloseTo(0, 8);
      assertProofClose(
        rowNumber(row, "account.a_rdsp.endBalance"),
        expectedEnd,
        `RDSP ending balance at ${age}`,
      );
      expectedBalance = expectedEnd;
    });
  });

  it("splits an RDSP withdrawal pro-rata between taxable and non-taxable portions", () => {
    const ages = [75];
    for (const basis of [0, 500_000, 1_000_000, 2_000_000]) {
      const scenario = retiredScenario(ages[0]!, {
        planEndAge: ages[0]!,
        accounts: [
          account("a_rdsp", "RDSP", {
            startBalance: 2_000_000,
            startingContributionBasis: basis,
            contributionAmount: 0,
            annualReturn: 0,
          }),
        ],
      });
      const drawdown = buildDrawdown(
        scenario,
        TODAY,
        buildProjection(scenario, TODAY),
      );
      const row = drawdown.rows[0];
      if (!row) throw new Error("missing RDSP row");
      const minimum = 2_000_000 * referenceLdapRate(75);
      const taxableShare = referenceRdspTaxableShare(2_000_000, basis);
      const expectedTax = referenceTax(
        minimum * taxableShare,
        0,
        1,
        "ON",
        75 + 1,
      );
      expect(rowNumber(row, "account.a_rdsp.ldapMin")).toBeCloseTo(
        minimum,
        6,
      );
      assertProofClose(
        rowNumber(row, "summary.tax"),
        expectedTax,
        `RDSP taxable share with basis ${basis}`,
        "tax",
      );
      assertProofClose(
        rowNumber(row, "summary.totalGross"),
        minimum,
        `RDSP gross withdrawal with basis ${basis}`,
      );
      assertProofClose(
        rowNumber(row, "summary.netIncome"),
        minimum - expectedTax,
        `RDSP net income with basis ${basis}`,
      );
    }
  });

  it("pays indexed CPP/QPP disability through age 64 and starts CPP/QPP retirement at 65", () => {
    const scenario = retiredScenario(64, {
      planEndAge: 67,
      inflationRate: 0.02,
      cpp: { baseAt65: 12_000, unit: "Annual", startAge: 60 },
      cppDisability: {
        benefitAmount: 1_200,
        benefitUnit: "Monthly",
        startAge: 55,
      },
      accounts: [
        account("a_tfsa", "TFSA", {
          startBalance: 500_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
      ],
    });
    const drawdown = buildDrawdown(
      scenario,
      TODAY,
      buildProjection(scenario, TODAY),
    );
    const byAge = new Map(
      drawdown.rows.map((row) => [
        rowNumber(row, "timeline.age"),
        row,
      ]),
    );
    const factor = (age: number) => Math.pow(1.02, 2027 + age - 64 - 2026);
    expect(byAge.get(64)?.values["gov.cppDisability"]).toBeCloseTo(
      14_400 * factor(64),
      6,
    );
    expect(byAge.get(64)?.values["gov.cpp"]).toBe(0);
    expect(byAge.get(64)?.values["gov.gis"]).toBe(0);
    expect(byAge.get(65)?.values["gov.cppDisability"]).toBe(0);
    expect(byAge.get(65)?.values["gov.cpp"]).toBeCloseTo(
      12_000 * factor(65),
      6,
    );
    expect(byAge.get(66)?.values["gov.cppDisability"]).toBe(0);
    expect(byAge.get(66)?.values["gov.cpp"]).toBeCloseTo(
      12_000 * factor(66),
      6,
    );
  });

  it("indexes provincial support by inflation times its indexing share and keeps it non-taxable", () => {
    const scenario = retiredScenario(60, {
      planEndAge: 63,
      inflationRate: 0.02,
      accounts: [
        account("a_tfsa", "TFSA", {
          startBalance: 500_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
      ],
      provincialDisabilitySupports: [
        provincialSupport("s_1", {
          benefitAmount: 10_000,
          benefitUnit: "Annual",
          startAge: 60,
          endAge: 63,
          indexingShare: 0.5,
        }),
      ],
    });
    const drawdown = buildDrawdown(
      scenario,
      TODAY,
      buildProjection(scenario, TODAY),
    );
    drawdown.rows.forEach((row, index) => {
      const age = 60 + index;
      const year = rowNumber(row, "timeline.year");
      const expected =
        age < 63
          ? 10_000 * Math.pow(1 + 0.02 * 0.5, year - 2026)
          : 0;
      assertProofClose(
        rowNumber(row, "gov.provincialSupport"),
        expected,
        `provincial support at ${age}`,
      );
      assertProofClose(
        rowNumber(row, "summary.tax"),
        0,
        `provincial support tax at ${age}`,
        "tax",
      );
      assertProofClose(
        rowNumber(row, "summary.netIncome"),
        expected,
        `provincial support net at ${age}`,
      );
    });
  });

  it("excludes RDSP payments from the OAS clawback base while taxing their taxable share", () => {
    const scenario = retiredScenario(75, {
      planEndAge: 75,
      cpp: { baseAt65: 0, unit: "Annual", startAge: 65 },
      oas: { baseAt65: 20_000, unit: "Annual", startAge: 65 },
      pensions: [
        pension("p_db", {
          startAge: 65,
          benefitAmount: 80_000,
          benefitUnit: "Annual",
          indexingShare: 0,
        }),
      ],
      accounts: [
        account("a_rdsp", "RDSP", {
          startBalance: 1_000_000,
          startingContributionBasis: 0,
          contributionAmount: 0,
          annualReturn: 0,
        }),
      ],
    });
    const drawdown = buildDrawdown(
      scenario,
      TODAY,
      buildProjection(scenario, TODAY),
    );
    const row = drawdown.rows[0];
    if (!row) throw new Error("missing high-income RDSP row");
    const rdspMinimum = 1_000_000 * referenceLdapRate(75);
    const oasReceived = 20_000 * 1.1;
    const taxableIncome = rdspMinimum + 80_000 + oasReceived;
    const oasWorldIncome = 80_000 + oasReceived;
    const expectedTax = referenceTax(
      taxableIncome,
      oasReceived,
      1,
      "ON",
      76,
      oasWorldIncome,
    );
    assertProofClose(
      rowNumber(row, "summary.tax"),
      expectedTax,
      "RDSP excluded from OAS clawback base",
      "tax",
    );
    // Including the RDSP income in the clawback base would cap the clawback
    // at the full OAS amount and produce a materially different tax.
    const includingRdsp = referenceTax(
      taxableIncome,
      oasReceived,
      1,
      "ON",
      76,
      taxableIncome,
    );
    expect(includingRdsp).toBeGreaterThan(expectedTax);
  });

  it("includes provincial support in the OAS clawback base but not in taxable income", () => {
    const scenario = retiredScenario(75, {
      planEndAge: 75,
      cpp: { baseAt65: 0, unit: "Annual", startAge: 65 },
      oas: { baseAt65: 20_000, unit: "Annual", startAge: 65 },
      pensions: [
        pension("p_db", {
          startAge: 65,
          benefitAmount: 80_000,
          benefitUnit: "Annual",
          indexingShare: 0,
        }),
      ],
      provincialDisabilitySupports: [
        provincialSupport("s_1", {
          benefitAmount: 12_000,
          benefitUnit: "Annual",
          startAge: 50,
          endAge: 90,
          indexingShare: 0,
        }),
      ],
    });
    const drawdown = buildDrawdown(
      scenario,
      TODAY,
      buildProjection(scenario, TODAY),
    );
    const row = drawdown.rows[0];
    if (!row) throw new Error("missing provincial-support OAS row");
    assertProofClose(
      rowNumber(row, "gov.provincialSupport"),
      12_000,
      "provincial support amount",
    );
    const oasReceived = 20_000 * 1.1;
    assertProofClose(
      rowNumber(row, "summary.tax"),
      referenceTax(
        80_000 + oasReceived,
        oasReceived,
        1,
        "ON",
        76,
        80_000 + oasReceived + 12_000,
      ),
      "provincial support in OAS base, excluded from tax",
      "tax",
    );
    expect(
      referenceTax(
        80_000 + oasReceived,
        oasReceived,
        1,
        "ON",
        76,
        80_000 + oasReceived + 12_000,
      ),
    ).toBeGreaterThan(
      referenceTax(
        80_000 + oasReceived,
        oasReceived,
        1,
        "ON",
        76,
        80_000 + oasReceived,
      ),
    );
  });

  it("excludes RDSP withdrawals and provincial support from the GIS income test", () => {
    const scenario = retiredScenario(65, {
      planEndAge: 65,
      cpp: { baseAt65: 0, unit: "Annual", startAge: 65 },
      oas: { baseAt65: 10_000, unit: "Annual", startAge: 65 },
      accounts: [
        account("a_rdsp", "RDSP", {
          startBalance: 1_000_000,
          startingContributionBasis: 0,
          contributionAmount: 0,
          annualReturn: 0,
        }),
      ],
      provincialDisabilitySupports: [
        provincialSupport("s_1", {
          benefitAmount: 12_000,
          benefitUnit: "Annual",
          startAge: 50,
          endAge: 90,
          indexingShare: 0,
        }),
      ],
    });
    const drawdown = buildDrawdown(
      scenario,
      TODAY,
      buildProjection(scenario, TODAY),
    );
    const row = drawdown.rows[0];
    if (!row) throw new Error("missing GIS row");
    const rdspMinimum = 1_000_000 * referenceLdapRate(65);
    const taxableIncome = rdspMinimum + 10_000;
    const oasWorldIncome = 10_000 + 12_000;
    const expectedGis = referenceSingleGis(0);
    assertProofClose(
      rowNumber(row, "gov.gis"),
      expectedGis,
      "GIS excludes RDSP and provincial support",
    );
    expect(expectedGis).toBeCloseTo(
      GIS_2026.single.maxMonthly * 12,
      6,
    );
    assertProofClose(
      rowNumber(row, "summary.tax"),
      referenceTax(taxableIncome, 10_000, 1, "ON", 66, oasWorldIncome),
      "GIS and RDSP/provincial measures in tax",
      "tax",
    );
    assertProofClose(
      rowNumber(row, "summary.totalGross"),
      rdspMinimum + 10_000 + 12_000 + expectedGis,
      "gross income includes non-taxable support and GIS",
    );
  });

  it("removes an RDSP at the survivor transition instead of rolling it over", () => {
    const scenario = householdScenario({
      birthDate: "1960-06-15",
      planStartAge: 65,
      planEndAge: 80,
      inflationRate: 0,
      desiredAfterTaxIncome: 0,
      desiredIncomeUnit: "Annual",
      accounts: [
        account("a_rdsp", "RDSP", {
          owner: "person_1",
          startBalance: 500_000,
          startingContributionBasis: 500_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
        account("a_rrsp", "RRSP", {
          owner: "person_1",
          startBalance: 200_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
      ],
      partner: {
        birthDate: "1960-06-15",
        planStartAge: 65,
        planEndAge: 90,
      },
      survivor: { spendingPercent: 0.7, cppSurvivorPercent: 0 },
    });
    const drawdown = buildDrawdown(
      scenario,
      TODAY,
      buildProjection(scenario, TODAY),
    );
    expect(drawdown.survivorStartCalendarYear).not.toBeNull();
    const survivor = drawdown.rows.find(
      (row) =>
        rowNumber(row, "timeline.year") ===
        drawdown.survivorStartCalendarYear,
    );
    if (!survivor) throw new Error("missing survivor row");
    expect(rowNumber(survivor, "account.a_rdsp.startBalance")).toBe(0);
    expect(rowNumber(survivor, "account.a_rdsp.endBalance")).toBe(0);
    expect(rowNumber(survivor, "series.rdspDraw")).toBe(0);
    expect(rowNumber(survivor, "series.rdspEndBalance")).toBe(0);
    expect(
      rowNumber(survivor, "account.a_rrsp.startBalance"),
    ).toBeGreaterThan(0);
  });
});
