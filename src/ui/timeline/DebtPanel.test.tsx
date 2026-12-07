import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Scenario } from "../../schema/scenario";
import { createEmptyScenario } from "../../schema/defaults";
import { SAMPLE_SCENARIO } from "../../schema/samples";
import { buildScenarioView } from "../results/buildView";
import { renderWithI18n } from "../i18n/test-support";
import { DebtPanel } from "./DebtPanel";

const TODAY = "2026-12-03";

function renderPanel(scenario: Scenario = SAMPLE_SCENARIO) {
  const view = buildScenarioView(scenario, TODAY);
  renderWithI18n(<DebtPanel view={view} />);
  return view;
}

function duplicateNameScenario(): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1988-11-02",
    province: "ON",
    lifJurisdiction: "ON",
  });
  return {
    ...base,
    debts: {
      ...base.debts,
      loans: [
        { id: "l_a", name: "Visa", balance: 4000, minPayment: 100, rate: 0.2 },
        { id: "l_b", name: "Visa", balance: 800, minPayment: 50, rate: 0.05 },
      ],
      monthlyTopUp: 300,
    },
  };
}

describe("DebtPanel", () => {
  it("lists each loan with payoff, interest, and order", () => {
    const view = renderPanel();
    const table = screen.getByRole("table", {
      name: /Each loan's starting balance/i,
    });

    for (const header of [
      "Loan",
      "Starting balance",
      "Rate",
      "Minimum",
      "Payoff",
      "Interest paid",
      "Order",
    ]) {
      expect(
        within(table).getByRole("columnheader", { name: header }),
      ).toBeInTheDocument();
    }

    for (const loan of view.timeline.debtLoans) {
      expect(
        within(table).getByRole("rowheader", { name: loan.name }),
      ).toBeInTheDocument();
    }
  });

  it("switches both charts to per-loan series and tables", () => {
    const view = renderPanel();
    const byLoan = screen.getByRole("button", { name: "By loan" });
    const total = screen.getByRole("button", { name: "Total" });

    expect(total).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(byLoan);
    expect(byLoan).toHaveAttribute("aria-pressed", "true");
    expect(total).toHaveAttribute("aria-pressed", "false");

    const remaining = screen.getByRole("figure", { name: "Remaining debt" });
    const interest = screen.getByRole("figure", {
      name: "Cumulative interest",
    });

    for (const loan of view.timeline.debtLoans) {
      expect(within(remaining).getAllByText(loan.name).length).toBeGreaterThan(
        0,
      );
      expect(within(interest).getAllByText(loan.name).length).toBeGreaterThan(
        0,
      );
    }

    fireEvent.click(within(remaining).getByText("View data table"));
    const remainingTable = within(remaining).getByRole("table");
    for (const loan of view.timeline.debtLoans) {
      expect(
        within(remainingTable).getByRole("columnheader", {
          name: loan.name,
        }),
      ).toBeInTheDocument();
    }

    fireEvent.click(within(interest).getByText("View data table"));
    const interestTable = within(interest).getByRole("table");
    for (const loan of view.timeline.debtLoans) {
      expect(
        within(interestTable).getByRole("columnheader", {
          name: loan.name,
        }),
      ).toBeInTheDocument();
    }
  });

  it("disambiguates duplicate loan names without merging them", () => {
    renderPanel(duplicateNameScenario());
    const table = screen.getByRole("table", {
      name: /Each loan's starting balance/i,
    });

    expect(
      within(table).getByRole("rowheader", { name: "Visa (1)" }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("rowheader", { name: "Visa (2)" }),
    ).toBeInTheDocument();
  });

  it("renders the per-loan view copy in French", () => {
    const view = buildScenarioView(SAMPLE_SCENARIO, TODAY);
    renderWithI18n(<DebtPanel view={view} />, { locale: "fr-CA" });

    expect(
      screen.getByRole("button", { name: "Par prêt" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Prêt" }),
    ).toBeInTheDocument();
  });
});
