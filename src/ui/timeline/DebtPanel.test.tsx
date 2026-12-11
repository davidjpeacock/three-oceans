import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { DebtStrategy } from "../../model/debt";
import type { Scenario } from "../../schema/scenario";
import { createEmptyScenario } from "../../schema/defaults";
import { SAMPLE_SCENARIO } from "../../schema/samples";
import { buildScenarioView } from "../results/buildView";
import { renderWithI18n } from "../i18n/test-support";
import { DebtPanel } from "./DebtPanel";

const TODAY = "2026-12-03";

function renderPanel(
  scenario: Scenario = SAMPLE_SCENARIO,
  onStrategyChange: (strategy: DebtStrategy) => void = vi.fn(),
) {
  const view = buildScenarioView(scenario, TODAY);
  renderWithI18n(
    <DebtPanel view={view} onStrategyChange={onStrategyChange} />,
  );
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
        {
          id: "l_a",
          name: "Visa",
          balance: 4000,
          paymentMode: "Payment",
          paymentAmount: 100,
          paymentFrequency: "Monthly",
          rate: 0.2,
          recycleFreedPayment: true,
        },
        {
          id: "l_b",
          name: "Visa",
          balance: 800,
          paymentMode: "Payment",
          paymentAmount: 50,
          paymentFrequency: "Monthly",
          rate: 0.05,
          recycleFreedPayment: true,
        },
      ],
      topUpAmount: 300,
      topUpFrequency: "Monthly",
    },
  };
}

function singleLoanScenario(): Scenario {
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
        {
          id: "l_car",
          name: "Car loan",
          balance: 6000,
          paymentMode: "Payment",
          paymentAmount: 180,
          paymentFrequency: "Monthly",
          rate: 0.07,
          recycleFreedPayment: true,
        },
      ],
      topUpAmount: 300,
      topUpFrequency: "Monthly",
    },
  };
}

describe("DebtPanel", () => {
  it("lists each loan with payoff and interest", () => {
    const view = renderPanel();
    const table = screen.getByRole("table", {
      name: /Each loan's scheduled payment/i,
    });

    for (const header of [
      "Loan",
      "Starting balance",
      "Rate",
      "Payment",
      "Payoff",
      "Interest paid",
    ]) {
      expect(
        within(table).getByRole("columnheader", { name: header }),
      ).toBeInTheDocument();
    }
    expect(
      within(table).queryByRole("columnheader", { name: "Order" }),
    ).not.toBeInTheDocument();

    for (const loan of view.timeline.debtLoans) {
      expect(
        within(table).getByRole("rowheader", { name: loan.name }),
      ).toBeInTheDocument();
    }
  });

  it("shows the scheduled payment and monthly equivalent for a non-monthly loan", () => {
    const scenario = singleLoanScenario();
    const loan = scenario.debts.loans[0];
    if (!loan) throw new Error("missing loan");
    scenario.debts.loans = [
      {
        ...loan,
        paymentMode: "Payment",
        paymentAmount: 500,
        paymentFrequency: "BiWeekly",
      },
    ];

    renderPanel(scenario);
    const table = screen.getByRole("table", {
      name: /Each loan's scheduled payment/i,
    });

    expect(within(table).getByText(/bi-weekly/i)).toBeInTheDocument();
    expect(within(table).getByText(/\$1,083\.33\/mo/)).toBeInTheDocument();
  });

  it("shows the derived payment and term for a term-mode loan", () => {
    const scenario = singleLoanScenario();
    scenario.debts.loans = [
      {
        id: "l_mortgage",
        name: "Mortgage",
        balance: 500_000,
        paymentMode: "Term",
        amortizationTerm: 25,
        termUnit: "Years",
        paymentFrequency: "Monthly",
        rate: 0.05,
        recycleFreedPayment: true,
      },
    ];

    renderPanel(scenario);
    const table = screen.getByRole("table", {
      name: /Each loan's scheduled payment/i,
    });

    expect(within(table).getByText("$2,922.95")).toBeInTheDocument();
    expect(within(table).getByText("25-year term")).toBeInTheDocument();
  });

  it("changes the payoff strategy from the loan card", () => {
    const onStrategyChange = vi.fn();
    renderPanel(SAMPLE_SCENARIO, onStrategyChange);
    const group = screen.getByRole("group", { name: "Payoff strategy" });

    expect(
      within(group).getByRole("button", { name: "Avalanche" }),
    ).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(
      within(group).getByRole("button", { name: "Snowball" }),
    );

    expect(onStrategyChange).toHaveBeenCalledWith("Snowball");
  });

  it("switches both charts to per-loan series and tables", () => {
    const view = renderPanel();
    const chartView = screen.getByRole("group", { name: "Chart view" });
    const byLoan = within(chartView).getByRole("button", { name: "By loan" });
    const total = within(chartView).getByRole("button", { name: "Total" });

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

    // The total paints above the loan lines and is rendered last; the legend
    // follows that order so it stays in step with the tooltip rows.
    const expectedOrder = [
      ...view.timeline.debtLoans.map((loan) => loan.name),
      "Total",
    ];
    for (const [figure, title] of [
      [remaining, "Remaining debt"],
      [interest, "Cumulative interest"],
    ] as const) {
      const legend = within(figure).getByRole("list", {
        name: `${title} legend`,
      });
      expect(
        within(legend)
          .getAllByRole("listitem")
          .map((item) => item.textContent?.trim()),
      ).toEqual(expectedOrder);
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
      name: /Each loan's scheduled payment/i,
    });

    expect(
      within(table).getByRole("rowheader", { name: "Visa (1)" }),
    ).toBeInTheDocument();
    expect(
      within(table).getByRole("rowheader", { name: "Visa (2)" }),
    ).toBeInTheDocument();
  });

  it("describes a mixed per-loan recycling plan", () => {
    const scenario = duplicateNameScenario();
    const first = scenario.debts.loans[0];
    if (!first) throw new Error("missing loan");
    scenario.debts.loans[0] = { ...first, recycleFreedPayment: false };

    renderPanel(scenario);

    expect(
      screen.getByText(
        /some paid-off payments stay in the pool and some are freed/i,
      ),
    ).toBeInTheDocument();
  });

  it("hides the strategy and chart view controls for a single loan", () => {
    renderPanel(singleLoanScenario());

    expect(
      screen.queryByRole("group", { name: "Payoff strategy" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("group", { name: "Chart view" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "By loan" }),
    ).not.toBeInTheDocument();
  });

  it("renders the per-loan view copy in French", () => {
    const view = buildScenarioView(SAMPLE_SCENARIO, TODAY);
    renderWithI18n(
      <DebtPanel view={view} onStrategyChange={vi.fn()} />,
      { locale: "fr-CA" },
    );

    expect(
      screen.getByRole("button", { name: "Par prêt" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Prêt" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Stratégie de remboursement" }),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("group", { name: "Stratégie de remboursement" }),
      ).getByRole("button", { name: "Boule de neige" }),
    ).toBeInTheDocument();
  });
});
