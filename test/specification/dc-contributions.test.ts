import { describe, expect, it } from "vitest";

import { buildProjection } from "../../src/model/projection";
import { validateScenario, type Account } from "../../src/schema/scenario";
import { account, baseScenario, householdScenario } from "../fixtures/scenarios";

function dcAccount(
  overrides: Partial<Account> = {},
): Account {
  return account("a_dc", "DC", {
    conversion: "LIF",
    startBalance: 0,
    monthlyContribution: 0,
    employerMonthlyContribution: 0,
    annualReturn: 0,
    ...overrides,
  });
}

function netFlow(
  projection: ReturnType<typeof buildProjection>,
  ym: string,
): number {
  const month = projection.months.find((entry) => entry.ym === ym);
  if (!month) throw new Error(`missing projection month ${ym}`);
  return month.netFlows["a_dc"] ?? 0;
}

describe("DC percentage contributions", () => {
  it("converts percentages of annual salary into monthly dollars", () => {
    const projection = buildProjection(
      baseScenario({
        accounts: [
          dcAccount({
            pensionableEarnings: 100_000,
            employeeContributionBasis: "Percent",
            employeeContributionPercent: 0.05,
            employerContributionBasis: "Percent",
            employerContributionPercent: 0.04,
          }),
        ],
        horizon: { length: 12, unit: "Months" },
      }),
      "2026-01-15",
    );

    expect(netFlow(projection, "2026-02")).toBeCloseTo(750, 9);
    expect(netFlow(projection, "2027-01")).toBeCloseTo(750, 9);

    const employeeTotal = projection.months
      .filter((entry) => entry.ym >= "2026-02" && entry.ym <= "2027-01")
      .reduce((total, entry) => total + (entry.netFlows["a_dc"] ?? 0), 0);
    // 5% + 4% of $100,000 over one calendar year.
    expect(employeeTotal).toBeCloseTo(9_000, 6);
  });

  it("leaves a zero-percent plan with no cash flow", () => {
    const projection = buildProjection(
      baseScenario({
        accounts: [
          dcAccount({
            pensionableEarnings: 100_000,
            employeeContributionBasis: "Percent",
            employeeContributionPercent: 0,
            employerContributionBasis: "Percent",
            employerContributionPercent: 0,
          }),
        ],
        horizon: { length: 2, unit: "Months" },
      }),
      "2026-01-15",
    );

    expect(projection.rows[0]?.values).not.toHaveProperty(
      "account.a_dc.netFlow",
    );
  });
});

describe("DC employer annual cap", () => {
  it("stops the employer share after the cap, then resumes in January", () => {
    const projection = buildProjection(
      baseScenario({
        accounts: [
          dcAccount({
            pensionableEarnings: 100_000,
            employeeContributionBasis: "Percent",
            employeeContributionPercent: 0.05,
            employerContributionBasis: "Percent",
            employerContributionPercent: 0.04,
            employerAnnualCap: 3_000,
          }),
        ],
        horizon: { length: 12, unit: "Months" },
      }),
      "2026-01-15",
    );

    // $3,000 cap / $333.33 monthly employer = nine payments, February to October.
    expect(netFlow(projection, "2026-10")).toBeCloseTo(750, 9);
    expect(netFlow(projection, "2026-11")).toBeCloseTo(5_000 / 12, 9);
    expect(netFlow(projection, "2026-12")).toBeCloseTo(5_000 / 12, 9);
    // A new calendar year resets the cap.
    expect(netFlow(projection, "2027-01")).toBeCloseTo(750, 9);
  });

  it("pays a partial first month when the cap is below one contribution", () => {
    const projection = buildProjection(
      baseScenario({
        accounts: [
          dcAccount({
            pensionableEarnings: 100_000,
            employeeContributionBasis: "Percent",
            employeeContributionPercent: 0.05,
            employerContributionBasis: "Percent",
            employerContributionPercent: 0.04,
            employerAnnualCap: 100,
          }),
        ],
        horizon: { length: 2, unit: "Months" },
      }),
      "2026-01-15",
    );

    expect(netFlow(projection, "2026-02")).toBeCloseTo(5_000 / 12 + 100, 9);
    expect(netFlow(projection, "2026-03")).toBeCloseTo(5_000 / 12, 9);
  });

  it("caps a dollar employer contribution without touching the employee", () => {
    const projection = buildProjection(
      baseScenario({
        accounts: [
          dcAccount({
            monthlyContribution: 500,
            employerMonthlyContribution: 400,
            employerAnnualCap: 1_000,
          }),
        ],
        horizon: { length: 6, unit: "Months" },
      }),
      "2026-01-15",
    );

    expect(netFlow(projection, "2026-02")).toBeCloseTo(900, 9);
    expect(netFlow(projection, "2026-03")).toBeCloseTo(900, 9);
    expect(netFlow(projection, "2026-04")).toBeCloseTo(700, 9);
    expect(netFlow(projection, "2026-05")).toBeCloseTo(500, 9);
  });

  it("treats a zero cap as no employer cash flow", () => {
    const projection = buildProjection(
      baseScenario({
        accounts: [
          dcAccount({
            monthlyContribution: 0,
            employerMonthlyContribution: 400,
            employerAnnualCap: 0,
          }),
        ],
        horizon: { length: 2, unit: "Months" },
      }),
      "2026-01-15",
    );

    expect(projection.rows[0]?.values).not.toHaveProperty(
      "account.a_dc.netFlow",
    );
    expect(netFlow(projection, "2026-02")).toBe(0);
  });

  it("applies the remaining first-year cap when the projection starts mid-year", () => {
    const projection = buildProjection(
      baseScenario({
        accounts: [
          dcAccount({
            pensionableEarnings: 100_000,
            employeeContributionBasis: "Percent",
            employeeContributionPercent: 0.05,
            employerContributionBasis: "Percent",
            employerContributionPercent: 0.04,
            employerAnnualCap: 1_000,
          }),
        ],
        horizon: { length: 12, unit: "Months" },
      }),
      "2026-06-15",
    );

    // The projection starts in July. $1,000 / $333.33 pays July to September.
    expect(netFlow(projection, "2026-09")).toBeCloseTo(750, 9);
    expect(netFlow(projection, "2026-10")).toBeCloseTo(5_000 / 12, 9);
    expect(netFlow(projection, "2027-01")).toBeCloseTo(750, 9);
  });

  it("still stops at the owner's plan start", () => {
    const projection = buildProjection(
      householdScenario({
        planStartAge: 60,
        accounts: [
          dcAccount({
            monthlyContribution: 500,
            employerMonthlyContribution: 400,
          }),
        ],
      }),
      "2026-01-15",
    );

    expect(netFlow(projection, "2031-01")).toBeCloseTo(900, 9);
    expect(netFlow(projection, "2031-02")).toBe(0);
  });
});

describe("DC percentage validation", () => {
  it("rejects a percentage contribution without annual salary", () => {
    const result = validateScenario(
      baseScenario({
        accounts: [
          dcAccount({
            employeeContributionBasis: "Percent",
            employeeContributionPercent: 0.05,
          }),
        ],
      }),
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]?.code).toBe("dcPercentWithoutEarnings");
    expect(result.errors[0]?.path).toBe("accounts.0.pensionableEarnings");
  });

  it("rejects a percentage cap without annual salary", () => {
    const result = validateScenario(
      baseScenario({
        accounts: [
          dcAccount({
            employerCapBasis: "Percent",
            employerAnnualCapPercent: 0.05,
          }),
        ],
      }),
    );

    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0]?.code).toBe("dcPercentWithoutEarnings");
  });

  it("accepts a percentage plan with annual salary", () => {
    const result = validateScenario(
      baseScenario({
        accounts: [
          dcAccount({
            pensionableEarnings: 100_000,
            employeeContributionBasis: "Percent",
            employeeContributionPercent: 0.05,
            employerContributionBasis: "Percent",
            employerContributionPercent: 0.04,
            employerAnnualCapPercent: 0.04,
          }),
        ],
      }),
    );

    expect(result.ok).toBe(true);
  });

  it("keeps a fixed dollar plan valid without salary", () => {
    const result = validateScenario(
      baseScenario({
        accounts: [
          dcAccount({
            monthlyContribution: 500,
            employerMonthlyContribution: 400,
          }),
        ],
      }),
    );

    expect(result.ok).toBe(true);
  });
});
