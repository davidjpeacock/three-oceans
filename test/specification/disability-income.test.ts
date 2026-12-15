import { describe, expect, it } from "vitest";

import { buildDrawdown } from "../../src/model/drawdown";
import { computeCanadianTaxAndClawback } from "../../src/model/tax";
import { buildProjection } from "../../src/model/projection";
import { GIS_2026 } from "../../src/model/tax-config";
import {
  TODAY,
  account,
  baseScenario,
  householdScenario,
  provincialSupport,
} from "../fixtures/scenarios";

function drawdownFor(scenario: ReturnType<typeof baseScenario>) {
  const projection = buildProjection(scenario, TODAY);
  return buildDrawdown(scenario, TODAY, projection);
}

function rowFor(
  result: ReturnType<typeof buildDrawdown>,
  year: number,
) {
  const row = result.rows.find((entry) => entry.year === year);
  if (!row) throw new Error(`missing row for ${year}`);
  return row;
}

describe("RDSP drawdown", () => {
  it("uses the LDAP formula from the year the owner turns 60 and caps withdrawals", () => {
    const scenario = baseScenario({
      birthDate: "1967-06-15",
      planStartAge: 59,
      planEndAge: 62,
      inflationRate: 0,
      accounts: [
        account("a_rdsp", "RDSP", {
          startBalance: 100_000,
          startingContributionBasis: 100_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
      ],
    });
    const result = drawdownFor(scenario);
    const first = rowFor(result, 2027);
    expect(first.values["account.a_rdsp.ldapMinRate"]).toBeCloseTo(1 / 24, 10);
    expect(first.values["account.a_rdsp.ldapMin"]).toBeCloseTo(
      100_000 / 24,
      6,
    );
    expect(first.values["account.a_rdsp.ldapMaxRate"]).toBeCloseTo(0.1, 10);
    expect(first.values["account.a_rdsp.ldapMax"]).toBeCloseTo(10_000, 6);
    const second = rowFor(result, 2028);
    expect(second.values["account.a_rdsp.ldapMinRate"]).toBeCloseTo(1 / 23, 10);
  });

  it("draws RRSP before optional RDSP withdrawals and keeps TFSA last", () => {
    const rrspScenario = baseScenario({
      birthDate: "1966-06-15",
      planStartAge: 60,
      planEndAge: 62,
      inflationRate: 0,
      desiredAfterTaxIncome: 8_000,
      desiredIncomeUnit: "Annual",
      accounts: [
        account("a_rrsp", "RRSP", {
          startBalance: 10_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
        account("a_rdsp", "RDSP", {
          startBalance: 100_000,
          startingContributionBasis: 100_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
        account("a_tfsa", "TFSA", {
          startBalance: 10_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
      ],
    });
    const rrspResult = drawdownFor(rrspScenario);
    const rrspRow = rowFor(rrspResult, 2027);
    expect(Number(rrspRow.values["account.a_rrsp.extraDraw"])).toBeGreaterThan(0);
    expect(Number(rrspRow.values["account.a_rdsp.extraDraw"])).toBeCloseTo(0, 5);
    expect(Number(rrspRow.values["account.a_tfsa.withdrawal"])).toBeCloseTo(0, 5);

    const cappedScenario = baseScenario({
      birthDate: "1966-06-15",
      planStartAge: 60,
      planEndAge: 62,
      inflationRate: 0,
      desiredAfterTaxIncome: 12_000,
      desiredIncomeUnit: "Annual",
      accounts: [
        account("a_rdsp", "RDSP", {
          startBalance: 100_000,
          startingContributionBasis: 100_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
        account("a_tfsa", "TFSA", {
          startBalance: 10_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
      ],
    });
    const cappedResult = drawdownFor(cappedScenario);
    const cappedRow = rowFor(cappedResult, 2027);
    expect(cappedRow.values["series.rdspDraw"]).toBeCloseTo(10_000, 5);
    expect(Number(cappedRow.values["account.a_tfsa.withdrawal"])).toBeCloseTo(
      2_000,
      5,
    );
  });

  it("excludes the taxable RDSP portion from the OAS clawback base", () => {
    const scenario = baseScenario({
      birthDate: "1956-06-15",
      planStartAge: 60,
      planEndAge: 80,
      inflationRate: 0,
      oas: { baseAt65: 20_000, unit: "Annual", startAge: 65 },
      accounts: [
        account("a_rdsp", "RDSP", {
          startBalance: 1_000_000,
          startingContributionBasis: 0,
          contributionAmount: 0,
          annualReturn: 0,
        }),
      ],
    });
    const result = drawdownFor(scenario);
    const row = rowFor(result, 2027);
    const ldap = Number(row.values["account.a_rdsp.ldapMin"]);
    const oas = Number(row.values["gov.oas"]);
    const expectedTax = computeCanadianTaxAndClawback({
      netWorldIncome: ldap + oas,
      oasNetWorldIncome: oas,
      oasReceived: oas,
      inflationFactor: 1,
      provinceCode: "ON",
      age: 70,
    });
    expect(row.values["summary.tax"]).toBeCloseTo(expectedTax, 6);
  });

  it("excludes RDSP payments from GIS income", () => {
    const scenario = baseScenario({
      birthDate: "1956-06-15",
      planStartAge: 60,
      planEndAge: 80,
      inflationRate: 0,
      oas: { baseAt65: 12_000, unit: "Annual", startAge: 65 },
      accounts: [
        account("a_rdsp", "RDSP", {
          startBalance: 500_000,
          startingContributionBasis: 0,
          contributionAmount: 0,
          annualReturn: 0,
        }),
      ],
    });
    const result = drawdownFor(scenario);
    const row = rowFor(result, 2027);
    expect(row.values["gov.gis"]).toBeCloseTo(
      GIS_2026.single.maxMonthly * 12,
      6,
    );
  });

  it("does not roll an RDSP to the survivor at the first death", () => {
    const scenario = householdScenario({
      planStartAge: 65,
      planEndAge: 68,
      inflationRate: 0,
      accounts: [
        account("a_rdsp", "RDSP", {
          owner: "person_1",
          startBalance: 100_000,
          startingContributionBasis: 100_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
        account("a_tfsa", "TFSA", {
          owner: "person_1",
          startBalance: 20_000,
          contributionAmount: 0,
          annualReturn: 0,
          retirement: true,
        }),
      ],
      partner: { planStartAge: 65, planEndAge: 95 },
    });
    const result = drawdownFor(scenario);
    expect(result.firstDeathCalendarYear).not.toBeNull();
    const survivorStart = result.survivorStartCalendarYear;
    if (survivorStart === null) throw new Error("missing survivor start");
    const survivorRow = rowFor(result, survivorStart);
    expect(Number(survivorRow.values["account.a_rdsp.startBalance"])).toBe(0);
    expect(Number(survivorRow.values["account.a_rdsp.endBalance"])).toBe(0);
    expect(Number(survivorRow.values["account.a_tfsa.startBalance"])).toBeGreaterThan(0);
  });
});

describe("CPP/QPP disability and provincial support", () => {
  it("pays CPP/QPP disability until 65 and starts CPP/QPP retirement at 65", () => {
    const scenario = baseScenario({
      birthDate: "1970-06-15",
      planStartAge: 55,
      planEndAge: 70,
      inflationRate: 0,
      cpp: { baseAt65: 12_000, unit: "Annual", startAge: 60 },
      cppDisability: {
        benefitAmount: 1_200,
        benefitUnit: "Monthly",
        startAge: 55,
      },
      accounts: [
        account("a_tfsa", "TFSA", {
          startBalance: 1_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
      ],
    });
    const result = drawdownFor(scenario);
    const before65 = rowFor(result, 2035);
    expect(before65.values["gov.cppDisability"]).toBeCloseTo(14_400, 6);
    expect(Number(before65.values["gov.cpp"] ?? 0)).toBe(0);
    const at65 = rowFor(result, 2036);
    expect(Number(at65.values["gov.cppDisability"] ?? 0)).toBe(0);
    expect(at65.values["gov.cpp"]).toBeCloseTo(12_000, 6);
  });

  it("treats provincial support as non-taxable income over its age range", () => {
    const scenario = baseScenario({
      birthDate: "1967-06-15",
      planStartAge: 59,
      planEndAge: 70,
      inflationRate: 0,
      desiredAfterTaxIncome: 10_000,
      desiredIncomeUnit: "Annual",
      accounts: [
        account("a_tfsa", "TFSA", {
          startBalance: 50_000,
          contributionAmount: 0,
          annualReturn: 0,
        }),
      ],
      provincialDisabilitySupports: [
        provincialSupport("s_1", {
          name: "ODSP",
          benefitAmount: 1_200,
          benefitUnit: "Monthly",
          startAge: 60,
          endAge: 65,
          indexingShare: 0,
        }),
      ],
    });
    const result = drawdownFor(scenario);
    const beforeStart = rowFor(result, 2027);
    expect(Number(beforeStart.values["gov.provincialSupport"] ?? 0)).toBe(0);
    const during = rowFor(result, 2028);
    expect(during.values["gov.provincialSupport"]).toBeCloseTo(14_400, 6);
    expect(during.values["summary.tax"]).toBe(0);
    expect(Number(during.values["account.a_tfsa.withdrawal"] ?? 0)).toBe(0);
    const afterEnd = rowFor(result, 2033);
    expect(Number(afterEnd.values["gov.provincialSupport"] ?? 0)).toBe(0);
  });
});
