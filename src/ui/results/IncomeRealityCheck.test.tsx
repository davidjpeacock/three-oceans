import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { CapacityReport } from "../../model/capacity";
import { createEmptyScenario } from "../../schema/defaults";
import { SAMPLE_SCENARIOS, SAMPLE_SCENARIO } from "../../schema/samples";
import type { Scenario } from "../../schema/scenario";
import { formattersFor } from "../format";
import { en } from "../i18n/messages";
import { renderWithI18n } from "../i18n/test-support";
import { buildScenarioView } from "./buildView";
import { IncomeRealityCheck } from "./IncomeRealityCheck";
import { shortfallStatus } from "./shortfallStatus";

const TODAY = "2026-12-03";
const FORMAT = formattersFor("en-CA");

function customScenario({
  balance,
  target,
  contribution = 0,
  annualReturn = 0.04,
  type = "TFSA",
}: {
  balance: number;
  target: number;
  contribution?: number;
  annualReturn?: number;
  type?: "TFSA" | "Non-Registered";
}): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T12:00:00-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });

  const account: Scenario["accounts"][number] =
    type === "TFSA"
      ? {
          id: "a_1",
          owner: "person_1",
          name: "Account",
          type: "TFSA",
          retirement: true,
          startBalance: balance,
          contributionAmount: contribution,
          contributionFrequency: "Monthly",
          annualReturn,
        }
      : {
          id: "a_1",
          owner: "person_1",
          name: "Account",
          type: "Non-Registered",
          startBalance: balance,
          contributionAmount: contribution,
          contributionFrequency: "Monthly",
          annualReturn,
        };

  const person = base.household.persons[0]!;
  return {
    ...base,
    household: {
      ...base.household,
      persons: [{ ...person, planStartAge: 65, planEndAge: 75 }],
    },
    assumptions: {
      ...base.assumptions,
      inflationRate: 0.02,
      desiredAfterTaxIncome: target,
      desiredIncomeUnit: "Annual",
    },
    accounts: [account],
  };
}

function renderFor(scenario: Scenario) {
  const view = buildScenarioView(scenario, TODAY);
  return { view, ...renderWithI18n(<IncomeRealityCheck view={view} />) };
}

function reportStub(
  count: number,
  overrides: Partial<CapacityReport> = {},
): CapacityReport {
  const shortfalls = Array.from({ length: count }, (_, index) => ({
    year: 2066 + index,
    age: 91 + index,
    shortfall: 10_462,
    oneOffExpense: 0,
  }));

  return {
    planEndAge: 92,
    hasTarget: true,
    targetIncome: 52_000,
    hasDebtTarget: false,
    debtTargetEndYear: null,
    debtTargetEndsAtPlanEnd: false,
    sustainableIncome: 51_242,
    targetGap: 758,
    meetsTarget: count === 0,
    shortfalls,
    firstShortfall: shortfalls[0] ?? null,
    endingBalance: 0,
    contributions: {
      currentMonthly: 2_500,
      requiredMonthly: 2_587,
      extraMonthly: 87,
      reachable: true,
      hasContributions: true,
    },
    returns: {
      requiredDelta: 0.0016,
      reachable: true,
      hasReturns: true,
    },
    ...overrides,
  };
}

describe("shortfallStatus", () => {
  it("names the count and denominator for a partial shortfall", () => {
    expect(shortfallStatus(reportStub(2), 27, en, FORMAT)).toBe(
      "The $52,000 target is not met in 2 of 27 drawdown years; the first is at age 91. The portfolio ends at $0 in today's dollars.",
    );
  });

  it("uses the singular form without a denominator", () => {
    expect(shortfallStatus(reportStub(1), 27, en, FORMAT)).toBe(
      "The $52,000 target is not met in 1 of the drawdown years, at age 91. The portfolio ends at $0 in today's dollars.",
    );
  });

  it("drops the first-age clause when every year fails", () => {
    const sentence = shortfallStatus(reportStub(27), 27, en, FORMAT);
    expect(sentence).toBe(
      "The $52,000 target is not met in any of the 27 drawdown years. The portfolio ends at $0 in today's dollars.",
    );
    expect(sentence).not.toMatch(/first/);
  });

  it("handles a single drawdown year", () => {
    expect(shortfallStatus(reportStub(1), 1, en, FORMAT)).toBe(
      "The $52,000 target is not met in the drawdown year, at age 91. The portfolio ends at $0 in today's dollars.",
    );
  });

  it("names the stepped target when debt payments are included", () => {
    expect(
      shortfallStatus(
        reportStub(2, {
          hasDebtTarget: true,
          debtTargetEndYear: 2032,
          debtTargetEndsAtPlanEnd: false,
        }),
        27,
        en,
        FORMAT,
      ),
    ).toBe(
      "The stepped target is not met in 2 of 27 drawdown years; the first is at age 91. The portfolio ends at $0 in today's dollars.",
    );
  });
});

describe("IncomeRealityCheck", () => {
  it("reports a met target and shows the assumption-driven detail", () => {
    renderFor(SAMPLE_SCENARIO);

    expect(
      screen.getByRole("heading", { name: "What the plan can sustain" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/target is met in every drawdown year/i),
    ).toBeInTheDocument();
    expect(screen.getByText("Assumption-driven")).toBeInTheDocument();
    expect(screen.getAllByText("Contributions").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Return").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Income").length).toBeGreaterThan(0);
    expect(
      screen.getAllByText(/No additional monthly contributions are needed/i)
        .length,
    ).toBeGreaterThan(0);
  });

  it("reports the shortfall years and the no-contribution prompt", () => {
    const { view } = renderFor(
      customScenario({ balance: 100_000, target: 50_000, annualReturn: 0.03 }),
    );
    const report = view.capacity;
    if (!report) throw new Error("missing capacity report");

    const expected =
      report.shortfalls.length === view.annualRows.length
        ? new RegExp(
            `not met in any of the ${view.annualRows.length} drawdown years`,
          )
        : new RegExp(
            `not met in ${report.shortfalls.length} of ${view.annualRows.length} drawdown years`,
          );
    expect(screen.getByText(expected)).toBeInTheDocument();
    expect(
      screen.getAllByText(
        /No monthly contributions are entered. Add a monthly contribution/i,
      ).length,
    ).toBeGreaterThan(0);
  });

  it("explains the debt-funded phase and the ongoing target", () => {
    const mortgage = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "retiring-with-mortgage",
    );
    if (!mortgage) throw new Error("missing mortgage sample");

    const { view } = renderFor(mortgage.scenario);
    const report = view.capacity;
    if (!report) throw new Error("missing capacity report");

    expect(report.hasDebtTarget).toBe(true);
    expect(
      screen.getByText(/The target includes modelled debt payments through/),
    ).toBeInTheDocument();
    expect(screen.getByText(/ongoing spending/i)).toBeInTheDocument();
  });

  it("names the count and denominator for the late starter sample", () => {
    const late = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "late-starter",
    );
    if (!late) throw new Error("missing late starter sample");

    const view = buildScenarioView(late.scenario, TODAY);
    renderWithI18n(<IncomeRealityCheck view={view} />);

    expect(
      screen.getByText(
        /not met in 2 of 27 drawdown years; the first is at age 91/,
      ),
    ).toBeInTheDocument();
  });

  it("invites a target when none is set", () => {
    renderFor(customScenario({ balance: 500_000, target: 0 }));

    expect(
      screen.getByText(
        /Set a desired after-tax income in the plan editor/i,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Assumption-driven")).toBeNull();
  });

  it("renders nothing without a drawdown", () => {
    const { container } = renderFor(
      customScenario({
        balance: 250_000,
        target: 50_000,
        type: "Non-Registered",
      }),
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("prints the expanded detail without the disclosure control", () => {
    renderFor(
      customScenario({ balance: 100_000, target: 50_000, annualReturn: 0.03 }),
    );

    const titles = screen.getAllByText(/What would it take\?/i);
    expect(titles.length).toBeGreaterThanOrEqual(2);
  });
});
