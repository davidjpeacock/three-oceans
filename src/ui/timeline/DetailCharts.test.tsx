import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { createEmptyScenario } from "../../schema/defaults";
import type { Scenario } from "../../schema/scenario";
import { renderWithI18n } from "../i18n/test-support";
import { buildScenarioView } from "../results/buildView";
import { DetailCharts } from "./DetailCharts";

const TODAY = "2026-12-03";

function scenario(): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  return {
    ...base,
    accounts: [
      {
        id: "a_1",
        owner: "person_1",
        name: "TFSA",
        type: "TFSA",
        retirement: true,
        vehicle: "CASH.TO",
        startBalance: 100_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.03,
      },
      {
        id: "a_2",
        owner: "person_1",
        name: "TFSA",
        type: "TFSA",
        retirement: true,
        vehicle: "VEQT",
        startBalance: 150_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.05,
      },
      {
        id: "a_3",
        owner: "person_1",
        name: "Personal RRSP",
        type: "RRSP",
        startBalance: 200_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.04,
      },
    ],
  };
}

function composition() {
  renderWithI18n(<DetailCharts view={buildScenarioView(scenario(), TODAY)} />);
  const heading = screen.getByRole("heading", {
    name: "Portfolio composition",
  });
  const figure = heading.closest("figure");
  if (!figure) throw new Error("missing composition chart");
  return figure;
}

describe("portfolio composition labels", () => {
  it("distinguishes accounts of the same type by vehicle", () => {
    const chart = composition();
    const legend = within(chart).getByRole("list", {
      name: "Portfolio composition legend",
    });

    expect(within(legend).getByText("TFSA · CASH.TO")).toBeInTheDocument();
    expect(within(legend).getByText("TFSA · VEQT")).toBeInTheDocument();
  });

  it("falls back to the account name when the vehicle is absent", () => {
    const chart = composition();
    const legend = within(chart).getByRole("list", {
      name: "Portfolio composition legend",
    });

    expect(within(legend).getByText("Personal RRSP")).toBeInTheDocument();
  });

  it("carries the same labels into the accessible data table", () => {
    const chart = composition();
    fireEvent.click(within(chart).getByText("View data table"));
    const table = within(chart).getByRole("table", {
      name: "Account balances at the end of each retirement year.",
    });

    for (const label of ["TFSA · CASH.TO", "TFSA · VEQT", "Personal RRSP"]) {
      expect(
        within(table).getByRole("columnheader", { name: label }),
      ).toBeInTheDocument();
    }
  });

  it("shows RDSP withdrawals as an income source", () => {
    const base = scenario();
    const rdspScenario: Scenario = {
      ...base,
      household: {
        ...base.household,
        persons: base.household.persons.map((person) => ({
          ...person,
          planStartAge: 60,
        })),
      },
      accounts: [
        {
          id: "a_rdsp",
          owner: "person_1",
          name: "Disability savings",
          type: "RDSP",
          startBalance: 300_000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0.04,
          startingContributionBasis: 100_000,
          annualGrantAmount: 0,
          annualBondAmount: 0,
        },
      ],
    };
    renderWithI18n(
      <DetailCharts view={buildScenarioView(rdspScenario, TODAY)} />,
    );
    const income = screen
      .getByRole("heading", { name: "Income by source" })
      .closest("figure");
    if (!income) throw new Error("missing income chart");
    expect(
      within(income).getByRole("list", { name: "Income by source legend" }),
    ).toHaveTextContent("RDSP");
  });
});
