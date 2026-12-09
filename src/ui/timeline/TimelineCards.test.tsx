import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SAMPLE_SCENARIO } from "../../schema/samples";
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
});
