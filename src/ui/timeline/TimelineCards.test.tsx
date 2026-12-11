import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SAMPLE_SCENARIO, SAMPLE_SCENARIOS } from "../../schema/samples";
import { renderWithI18n } from "../i18n/test-support";
import { buildScenarioView } from "../results/buildView";
import { TimelineCards } from "./TimelineCards";

const TODAY = "2026-12-03";

function renderCards() {
  const view = buildScenarioView(SAMPLE_SCENARIO, TODAY);
  renderWithI18n(<TimelineCards view={view} />);
  return view;
}

describe("TimelineCards", () => {
  it("expands one card to accounts, flows, tax, and debt", () => {
    const view = renderCards();
    const firstYear = String(
      view.accumulationYearRows[0]?.values["timeline.year"] ?? "",
    );

    const buttons = screen.getAllByText("View accounts and debts");
    fireEvent.click(buttons[0]!);

    expect(
      screen.getByText(`Accounts, flows, tax, and debt for ${firstYear}.`),
    ).toBeInTheDocument();
    const detail = screen
      .getByText(`Accounts, flows, tax, and debt for ${firstYear}.`)
      .closest('[role="region"]');
    if (!detail) throw new Error("missing detail region");
    expect(
      within(detail as HTMLElement).getByText("Personal RRSP balance"),
    ).toBeInTheDocument();
    expect(
      within(detail as HTMLElement).getByText("Personal RRSP cash flow"),
    ).toBeInTheDocument();
    expect(
      within(detail as HTMLElement).queryByText("Portfolio balance"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Hide details"));
    expect(
      screen.queryByText(`Accounts, flows, tax, and debt for ${firstYear}.`),
    ).not.toBeInTheDocument();
  });

  it("shows retirement income, tax, and account detail", () => {
    renderCards();

    const buttons = screen.getAllByText("View accounts and debts");
    fireEvent.click(buttons.at(-1)!);

    expect(screen.getByText("Government benefits")).toBeInTheDocument();
    expect(screen.getByText("CPP/QPP")).toBeInTheDocument();
    expect(screen.getByText("Estimated tax")).toBeInTheDocument();
    expect(
      screen.getAllByText(/Starting balance/).length,
    ).toBeGreaterThan(0);
  });

  it("tags the drawdown year with a one-off expense label", () => {
    const view = buildScenarioView(
      {
        ...SAMPLE_SCENARIO,
        oneOffExpenses: [
          { id: "x_1", date: "2050-06-15", amount: 12_000, label: "Roof" },
        ],
      },
      TODAY,
    );
    renderWithI18n(<TimelineCards view={view} />);

    const tag = screen.getByText(/One-off expense: \$12,000/);
    expect(tag).toBeInTheDocument();
    expect(tag.closest("article")).toHaveAttribute(
      "data-one-off-expense",
      "true",
    );
  });

  it("expands cards independently", () => {
    renderCards();

    const buttons = screen.getAllByText("View accounts and debts");
    fireEvent.click(buttons[0]!);
    fireEvent.click(buttons[1]!);

    expect(screen.getAllByText(/Accounts, flows, tax, and debt for/)).toHaveLength(
      2,
    );
  });

  it("marks the debt payoff and quiets later activity in the card detail", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "renter-car-loan",
    );
    if (!sample) throw new Error("Missing renter-car-loan sample");
    const { container } = renderWithI18n(
      <TimelineCards view={buildScenarioView(sample.scenario, TODAY)} />,
    );

    const milestoneCard = container.querySelector<HTMLElement>(
      'article[aria-label="Pre-retirement 2029"]',
    );
    if (!milestoneCard) throw new Error("Missing 2029 pre-retirement card");
    const milestoneButton = milestoneCard.querySelector<HTMLButtonElement>(
      'button[aria-label="View accounts and debts for 2029"]',
    );
    if (!milestoneButton) throw new Error("Missing 2029 detail toggle");
    fireEvent.click(milestoneButton);
    const milestoneDetail = milestoneCard.querySelector<HTMLElement>(
      '[role="region"][aria-label="Accounts and debts for 2029"]',
    );
    if (!milestoneDetail) throw new Error("Missing 2029 card detail");
    expect(
      milestoneDetail.querySelectorAll('[data-zero="milestone"]'),
    ).toHaveLength(2);
    expect(milestoneDetail.querySelectorAll('[data-zero="dash"]')).toHaveLength(
      3,
    );

    const quietCard = container.querySelector<HTMLElement>(
      'article[aria-label="Pre-retirement 2030"]',
    );
    if (!quietCard) throw new Error("Missing 2030 pre-retirement card");
    const quietButton = quietCard.querySelector<HTMLButtonElement>(
      'button[aria-label="View accounts and debts for 2030"]',
    );
    if (!quietButton) throw new Error("Missing 2030 detail toggle");
    fireEvent.click(quietButton);
    const quietDetail = quietCard.querySelector<HTMLElement>(
      '[role="region"][aria-label="Accounts and debts for 2030"]',
    );
    if (!quietDetail) throw new Error("Missing 2030 card detail");
    expect(quietDetail.querySelectorAll('[data-zero="dash"]')).toHaveLength(5);
  });
});
