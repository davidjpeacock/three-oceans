import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createEmptyScenario } from "../../schema/defaults";
import { SAMPLE_SCENARIO } from "../../schema/samples";
import type { Scenario } from "../../schema/scenario";
import { formattersFor } from "../format";
import { renderWithI18n } from "../i18n/test-support";
import { buildScenarioView } from "./buildView";
import { SummaryCards } from "./SummaryCards";

const TODAY = "2026-12-03";
const FORMAT = formattersFor("en-CA");

function customScenario({
  balance,
  target,
  type = "TFSA",
}: {
  balance: number;
  target: number;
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
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0.04,
        }
      : {
          id: "a_1",
          owner: "person_1",
          name: "Account",
          type: "Non-Registered",
          startBalance: balance,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0.04,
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
  renderWithI18n(<SummaryCards view={view} />);
  return view;
}

describe("SummaryCards", () => {
  it("shows sustainable income instead of a first-year headline with no target", () => {
    const view = renderFor(customScenario({ balance: 500_000, target: 0 }));
    const report = view.capacity;
    if (!report) throw new Error("missing capacity report");

    expect(report.hasTarget).toBe(false);
    const summary = screen.getByRole("region", { name: "Plan summary" });
    expect(within(summary).getByText("Sustainable income")).toBeInTheDocument();
    expect(
      within(summary).getByText(FORMAT.money(report.sustainableIncome)),
    ).toBeInTheDocument();
    expect(
      within(summary).getByText(
        `No after-tax target set · maximum steady income through age ${report.planEndAge}, in today's dollars`,
      ),
    ).toBeInTheDocument();
    expect(within(summary).queryByText("First-year income")).toBeNull();
    expect(within(summary).queryByText("$0")).toBeNull();
  });

  it("keeps the first-year income card when a target is set", () => {
    const view = renderFor(SAMPLE_SCENARIO);

    const summary = screen.getByRole("region", { name: "Plan summary" });
    expect(within(summary).getByText("First-year income")).toBeInTheDocument();
    expect(within(summary).queryByText("Sustainable income")).toBeNull();
    expect(view.capacity?.hasTarget).toBe(true);
  });

  it("shows neither income card for a projection-only plan", () => {
    renderFor(
      customScenario({
        balance: 250_000,
        target: 50_000,
        type: "Non-Registered",
      }),
    );

    const summary = screen.getByRole("region", { name: "Plan summary" });
    expect(within(summary).queryByText("First-year income")).toBeNull();
    expect(within(summary).queryByText("Sustainable income")).toBeNull();
  });
});
