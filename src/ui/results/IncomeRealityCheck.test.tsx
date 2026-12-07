import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createEmptyScenario } from "../../schema/defaults";
import { SAMPLE_SCENARIO } from "../../schema/samples";
import type { Scenario } from "../../schema/scenario";
import { buildScenarioView } from "./buildView";
import { IncomeRealityCheck } from "./IncomeRealityCheck";

const TODAY = "2026-12-03";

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
          name: "Account",
          type: "TFSA",
          retirement: true,
          startBalance: balance,
          monthlyContribution: contribution,
          annualReturn,
        }
      : {
          id: "a_1",
          name: "Account",
          type: "Non-Registered",
          startBalance: balance,
          monthlyContribution: contribution,
          annualReturn,
        };

  return {
    ...base,
    you: {
      ...base.you,
      planStartAge: 65,
      planEndAge: 75,
    },
    assumptions: {
      ...base.assumptions,
      inflationRate: 0.02,
      desiredAfterTaxIncome: target,
    },
    accounts: [account],
  };
}

function renderFor(scenario: Scenario) {
  const view = buildScenarioView(scenario, TODAY);
  return render(<IncomeRealityCheck view={view} />);
}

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

  it("reports the shortfall years and the contribution fallback", () => {
    renderFor(
      customScenario({ balance: 100_000, target: 50_000, annualReturn: 0.03 }),
    );

    expect(screen.getByText(/target is not met in/i)).toBeInTheDocument();
    expect(
      screen.getByText(/first shortfall is at age/i),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Contributions alone cannot close the gap/i).length,
    ).toBeGreaterThan(0);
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
