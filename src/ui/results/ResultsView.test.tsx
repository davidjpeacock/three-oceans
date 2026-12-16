import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { createEmptyScenario } from "../../schema/defaults";
import { SAMPLE_SCENARIOS, SAMPLE_SCENARIO } from "../../schema/samples";
import { scenarioSchema, type Scenario } from "../../schema/scenario";
import { renderWithI18n } from "../i18n/test-support";
import { ResultsView } from "./ResultsView";

const TODAY = "2026-12-03";
const strategyChange = vi.fn();

function renderSample() {
  renderWithI18n(
    <ResultsView
      scenario={SAMPLE_SCENARIO}
      today={TODAY}
      title="The pension plan"
      description="A synthetic plan."
      onStrategyChange={strategyChange}
    />,
  );
}

function homeScenario(): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1980-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  return scenarioSchema.parse({
    ...base,
    accounts: [
      {
        id: "rrsp",
        owner: "person_1",
        name: "RRSP",
        vehicle: "VEQT",
        startBalance: 200_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.05,
        type: "RRSP",
      },
      {
        id: "fhsa",
        owner: "person_1",
        name: "FHSA",
        vehicle: "Cash",
        startBalance: 40_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.02,
        type: "FHSA",
        openedOn: "2024-05",
      },
    ],
    homePurchases: [
      {
        id: "h1",
        date: "2027-06-01",
        program: "HBP",
        account: "rrsp",
        amount: 60_000,
        repayment: { mode: "minimum" },
      },
      {
        id: "f1",
        date: "2027-06-01",
        program: "FHSA",
        account: "fhsa",
        amount: 40_000,
      },
    ],
  });
}

function allocationScenario(): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  return scenarioSchema.parse({
    ...base,
    household: {
      ...base.household,
      persons: [
        {
          ...base.household.persons[0]!,
          planStartAge: 60,
          planEndAge: 80,
        },
      ],
    },
    assumptions: {
      ...base.assumptions,
      desiredAfterTaxIncome: 30_000,
      desiredIncomeUnit: "Annual",
    },
    accounts: [
      {
        id: "a_1",
        owner: "person_1",
        name: "Personal RRSP",
        vehicle: "VEQT",
        startBalance: 300_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.065,
        retirementAllocation: {
          share: 0.4,
          annualReturn: 0.03,
          vehicle: "Bond",
        },
        type: "RRSP",
      },
    ],
  });
}

describe("ResultsView", () => {
  it("shows the retirement allocation note", () => {
    renderWithI18n(
      <ResultsView
        scenario={allocationScenario()}
        today={TODAY}
        title="The allocation plan"
        onStrategyChange={strategyChange}
      />,
    );

    expect(
      screen.getByRole("heading", {
        name: "Retirement allocation",
        level: 3,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Personal RRSP · From 2031: 40% Bond / 60% VEQT; blended 5.1%.",
      ),
    ).toBeInTheDocument();
  });

  it("renders the overview, timeline, retirement, debt, and assumptions surfaces", () => {
    renderSample();

    expect(
      screen.getByRole("heading", { name: "The pension plan" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /the whole plan, in one line/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /every period, end to end/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /inside the drawdown/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /the payoff path/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: /what this projection is built on/i,
      }),
    ).toBeInTheDocument();
  });

  it("renders the home-purchase panel with the HBP schedule and FHSA deadline", () => {
    renderWithI18n(
      <ResultsView
        scenario={homeScenario()}
        today={TODAY}
        title="The home plan"
        description="A synthetic plan."
        onStrategyChange={strategyChange}
      />,
    );

    expect(
      screen.getByRole("heading", { name: /home buyers' plan and fhsa/i }),
    ).toBeInTheDocument();
    const table = screen.getByRole("table", {
      name: /home buyers' plan — participation 1/i,
    });
    expect(within(table).getByText("2032")).toBeInTheDocument();
    expect(within(table).getAllByText("$4,000").length).toBeGreaterThan(0);
    expect(
      screen.getByText(/the year after the first qualifying withdrawal/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/does not check first-time-buyer status/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Home purchases" }),
    ).toBeInTheDocument();
  });

  it("gives every chart a table fallback", () => {
    renderSample();

    expect(screen.getAllByText("View data table").length).toBeGreaterThan(0);
  });

  it("marks a sample in the hero and the print masthead", () => {
    renderWithI18n(
      <ResultsView
        scenario={SAMPLE_SCENARIO}
        today={TODAY}
        onStrategyChange={strategyChange}
        title="The pension plan"
        description="A synthetic plan."
        isSample
      />,
    );

    const brand = screen.getByText(
      "Three Oceans · Canadian Retirement & Debt Wayfinder",
    );
    const masthead = brand.closest("header");
    expect(
      within(masthead as HTMLElement).getByText(
        "Sample plan — synthetic figures, not your plan.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Sample plan — synthetic figures, not your plan."),
    ).toHaveLength(2);
  });

  it("describes an already-retired plan from today's balances", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "already-retired",
    );
    if (!sample) throw new Error("missing already-retired sample");

    renderWithI18n(
      <ResultsView
        scenario={sample.scenario}
        today="2026-12-07"
        title="Already retired"
        description="A synthetic retired plan."
        onStrategyChange={strategyChange}
      />,
    );

    expect(
      screen.getAllByText(/Retired at 65 · modeled from age 78/).length,
    ).toBeGreaterThan(0);
    expect(screen.getByText("Portfolio today")).toBeInTheDocument();
    expect(screen.queryByText("Portfolio at retirement")).not.toBeInTheDocument();
    expect(screen.getAllByText("Drawdown start").length).toBeGreaterThan(0);
    expect(screen.getByText("Age 78 → 95")).toBeInTheDocument();
    expect(screen.queryByText("Monthly detail")).not.toBeInTheDocument();
  });

  it("puts the primary sample actions in the content", () => {
    renderWithI18n(
      <ResultsView
        scenario={SAMPLE_SCENARIO}
        today={TODAY}
        onStrategyChange={strategyChange}
        title="The pension plan"
        description="A synthetic plan."
        isSample
        heroActions={<button type="button">Make it yours</button>}
      />,
    );

    expect(screen.getByText("Make it yours")).toBeInTheDocument();
  });

  it("renders a print-only report masthead with the plan identity", () => {
    renderSample();

    const brand = screen.getByText(
      "Three Oceans · Canadian Retirement & Debt Wayfinder",
    );
    const masthead = brand.closest("header");
    expect(masthead).toHaveClass("print-only");
    expect(
      within(masthead as HTMLElement).getByText("The pension plan"),
    ).toBeInTheDocument();
    expect(
      within(masthead as HTMLElement).getByText(/Prepared 2026-12-03/),
    ).toBeInTheDocument();
    expect(
      within(masthead as HTMLElement).getByText(
        /Educational modelling only. Not financial/i,
      ),
    ).toBeInTheDocument();
  });

  it("forwards a payoff strategy change to the plan owner", () => {
    const onStrategyChange = vi.fn();
    renderWithI18n(
      <ResultsView
        scenario={SAMPLE_SCENARIO}
        today={TODAY}
        title="The pension plan"
        description="A synthetic plan."
        onStrategyChange={onStrategyChange}
      />,
    );

    const group = screen.getByRole("group", { name: "Payoff strategy" });
    fireEvent.click(within(group).getByRole("button", { name: "Snowball" }));

    expect(onStrategyChange).toHaveBeenCalledWith("Snowball");
  });

  it("does not render a debt section when the plan has no debts", () => {
    const scenario: Scenario = {
      ...SAMPLE_SCENARIO,
      debts: {
        ...SAMPLE_SCENARIO.debts,
        loans: [],
      },
    };

    renderWithI18n(
      <ResultsView
        scenario={scenario}
        today={TODAY}
        onStrategyChange={strategyChange}
        title="No debt"
        description="A plan without debt."
      />,
    );

    expect(
      screen.queryByRole("heading", { name: /the payoff path/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Debt" }),
    ).not.toBeInTheDocument();
  });

  it("does not render pension columns when the plan has no DB pension", () => {
    const scenario: Scenario = {
      ...SAMPLE_SCENARIO,
      pensions: [],
    };

    renderWithI18n(
      <ResultsView
        scenario={scenario}
        today={TODAY}
        onStrategyChange={strategyChange}
        title="No pension"
        description="A plan without a DB pension."
      />,
    );

    expect(
      screen.queryByRole("columnheader", { name: "DB lifetime" }),
    ).not.toBeInTheDocument();
  });

  it("does not render retirement surfaces for a projection-only plan", () => {
    const base = createEmptyScenario({
      updatedAt: "2026-12-03T15:04:05-05:00",
      birthDate: "1976-06-15",
      province: "ON",
      lifJurisdiction: "ON",
    });
    const scenario: Scenario = {
      ...base,
      accounts: [
        {
          id: "a_1",
          owner: "person_1",
          name: "Taxable account",
          type: "Non-Registered",
          vehicle: "XEQT",
          startBalance: 100000,
          contributionAmount: 0,
          contributionFrequency: "Monthly",
          annualReturn: 0.05,
        },
      ],
    };

    renderWithI18n(
      <ResultsView
        scenario={scenario}
        today={TODAY}
        onStrategyChange={strategyChange}
        title="Projection only"
        description="No retirement accounts."
      />,
    );

    expect(
      screen.queryByRole("heading", { name: /inside the drawdown/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Retirement" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Projected balance")).toBeInTheDocument();
    expect(
      screen.getByText("Annual pre-retirement — December position"),
    ).toBeInTheDocument();
    expect(screen.getByText("Monthly detail")).toBeInTheDocument();
  });

  it("renders the debt panel for a debt-only plan", () => {
    const base = createEmptyScenario({
      updatedAt: "2026-12-03T15:04:05-05:00",
      birthDate: "1976-06-15",
      province: "ON",
      lifJurisdiction: "ON",
    });
    const scenario: Scenario = {
      ...base,
      debts: {
        ...base.debts,
        loans: [
          {
            id: "l_1",
            name: "Visa",
            balance: 12000,
            paymentMode: "Payment",
            paymentAmount: 250,
            paymentFrequency: "Monthly",
            rate: 0.1999,
            recycleFreedPayment: true,
          },
        ],
      },
    };

    renderWithI18n(
      <ResultsView
        scenario={scenario}
        today={TODAY}
        onStrategyChange={strategyChange}
        title="Debt only"
        description="A plan with debt and no investments."
      />,
    );

    expect(
      screen.queryByRole("heading", { name: /nothing to project yet/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: /the payoff path/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Debt" })).toBeInTheDocument();
    expect(screen.getByText("Debt payoff only")).toBeInTheDocument();
    expect(
      screen.getByText(/not reinvested/i),
    ).toBeInTheDocument();

    const summary = screen.getByRole("region", { name: "Plan summary" });
    expect(within(summary).getByText("Starting debt")).toBeInTheDocument();
    expect(
      within(summary).getByText("Initial monthly payment"),
    ).toBeInTheDocument();
    expect(within(summary).getByText("Avalanche")).toBeInTheDocument();
    expect(
      within(summary).queryByText("Projected balance"),
    ).not.toBeInTheDocument();
    expect(
      within(summary).queryByText("Plan horizon"),
    ).not.toBeInTheDocument();
  });

  it("omits government columns when no CPP or OAS benefit is configured", () => {    const person = SAMPLE_SCENARIO.household.persons[0]!;
    const scenario: Scenario = {
      ...SAMPLE_SCENARIO,
      household: {
        ...SAMPLE_SCENARIO.household,
        persons: [
          {
            ...person,
            cpp: { baseAt65: 0, unit: "Annual", startAge: 65 },
            oas: { baseAt65: 0, unit: "Annual", startAge: 65 },
          },
        ],
      },
    };

    renderWithI18n(
      <ResultsView
        scenario={scenario}
        today={TODAY}
        onStrategyChange={strategyChange}
        title="No government benefits"
        description="Registered savings only."
      />,
    );

    expect(
      screen.queryByRole("columnheader", { name: "CPP/QPP" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("columnheader", { name: "OAS" }),
    ).not.toBeInTheDocument();
  });

  it("shows government columns for disability-only income", () => {
    const person = SAMPLE_SCENARIO.household.persons[0]!;
    const scenario: Scenario = {
      ...SAMPLE_SCENARIO,
      household: {
        ...SAMPLE_SCENARIO.household,
        persons: [
          {
            ...person,
            cpp: { baseAt65: 0, unit: "Annual", startAge: 65 },
            oas: { baseAt65: 0, unit: "Annual", startAge: 65 },
            cppDisability: {
              benefitAmount: 1500,
              benefitUnit: "Monthly",
              startAge: 20,
            },
          },
        ],
      },
      provincialDisabilitySupports: [
        {
          id: "s_1",
          owner: "person_1",
          name: "Disability support",
          benefitAmount: 800,
          benefitUnit: "Monthly",
          startAge: 20,
          endAge: 65,
          indexingShare: 0,
        },
      ],
    };

    renderWithI18n(
      <ResultsView
        scenario={scenario}
        today={TODAY}
        onStrategyChange={strategyChange}
        title="Disability income"
        description="CPP/QPP disability and provincial support."
      />,
    );

    expect(
      screen.getByRole("columnheader", { name: "CPP/QPP disability" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("columnheader", { name: "Provincial disability support" }),
    ).toBeInTheDocument();
  });

  it("renders per-person columns only for a two-person household", () => {
    const couple = SAMPLE_SCENARIOS.find(
      (sample) => sample.id === "couple-retiring-together",
    );
    expect(couple).toBeDefined();
    if (!couple) return;

    renderWithI18n(
      <ResultsView
        scenario={couple.scenario}
        today={TODAY}
        onStrategyChange={strategyChange}
        title="Couple plan"
        description="Two people."
      />,
    );

    expect(
      screen.getAllByRole("columnheader", { name: "Partner age" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("columnheader", { name: "Partner tax" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("columnheader", { name: "Your after-tax income" })
        .length,
    ).toBeGreaterThan(0);
  });

  it("shows partner benefits when only the partner has them", () => {
    const couple = SAMPLE_SCENARIOS.find(
      (sample) => sample.id === "couple-retiring-together",
    );
    expect(couple).toBeDefined();
    if (!couple) return;
    const first = couple.scenario.household.persons[0]!;
    const scenario: Scenario = {
      ...couple.scenario,
      household: {
        ...couple.scenario.household,
        persons: [
          {
            ...first,
            cpp: { baseAt65: 0, unit: "Annual", startAge: 65 },
            oas: { baseAt65: 0, unit: "Annual", startAge: 65 },
          },
          couple.scenario.household.persons[1]!,
        ],
      },
    };

    renderWithI18n(
      <ResultsView
        scenario={scenario}
        today={TODAY}
        onStrategyChange={strategyChange}
        title="Partner benefits only"
        description="Only the partner has CPP and OAS."
      />,
    );

    expect(
      screen.getAllByRole("columnheader", { name: "Partner CPP/QPP" }).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("columnheader", { name: "Partner OAS" }).length,
    ).toBeGreaterThan(0);
  });

  it("omits per-person columns for a single-person household", () => {
    renderSample();

    expect(
      screen.queryByRole("columnheader", { name: "Partner age" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("columnheader", { name: "Partner tax" }),
    ).not.toBeInTheDocument();
  });

  it("shows the survivor transition for a couple with different plan ends", () => {
    const couple = SAMPLE_SCENARIOS.find(
      (sample) => sample.id === "couple-retiring-together",
    );
    expect(couple).toBeDefined();
    if (!couple) return;

    renderWithI18n(
      <ResultsView
        scenario={couple.scenario}
        today={TODAY}
        onStrategyChange={strategyChange}
        title="Couple plan"
        description="Two people."
      />,
    );

    expect(
      screen.getAllByText("Survivor transition").length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText("70% of the lifestyle target").length,
    ).toBeGreaterThan(0);
  });

  it("omits the survivor transition for a single person", () => {
    renderSample();

    expect(
      screen.queryByText("Survivor transition"),
    ).not.toBeInTheDocument();
  });

  it("renders the print grid outside the screen surfaces", () => {
    renderSample();

    expect(
      screen.getByText("Pre-retirement — December position"),
    ).toBeInTheDocument();
    expect(screen.getByText("Retirement drawdown")).toBeInTheDocument();
  });

  it("places the income reality check in the overview, after the chart", () => {
    renderSample();

    const overview = screen
      .getByRole("heading", { name: /the whole plan, in one line/i })
      .closest("section");
    expect(overview).not.toBeNull();

    const reality = screen.getByRole("heading", {
      level: 3,
      name: "What the plan can sustain",
    });
    expect(overview).toContainElement(reality);

    const chart = overview?.querySelector("figure");
    if (!chart) throw new Error("missing overview chart");
    expect(
      chart.compareDocumentPosition(reality) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const summary = screen.getByRole("region", { name: "Plan summary" });
    expect(summary).not.toContainElement(reality);
    expect(
      screen.queryByText(/Highlighted years fall below the after-tax target/),
    ).not.toBeInTheDocument();
  });

  it("marks every drawdown year that falls below the target", () => {
    const shortfall = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "lira-job-change",
    );
    if (!shortfall) throw new Error("missing shortfall sample");

    renderWithI18n(
      <ResultsView
        scenario={shortfall.scenario}
        today={TODAY}
        onStrategyChange={strategyChange}
        title={shortfall.name}
        description={shortfall.description}
      />,
    );

    expect(
      screen.getByText(/Highlighted years fall below the after-tax target/),
    ).toBeInTheDocument();

    const region = screen.getByRole("region", {
      name: "Annual retirement drawdown timeline",
    });
    expect(
      within(region).getAllByText(/Below target by/).length,
    ).toBeGreaterThan(0);
    expect(
      region.querySelectorAll("tr[data-shortfall]").length,
    ).toBeGreaterThan(0);

    expect(screen.getAllByText(/Below target by/).length).toBeGreaterThan(
      within(region).getAllByText(/Below target by/).length,
    );
  });
  it("renders the results surface in French", () => {
    renderWithI18n(
      <ResultsView
        scenario={SAMPLE_SCENARIO}
        today={TODAY}
        onStrategyChange={strategyChange}
        title="Le régime de retraite"
        description="Un plan synthétique."
      />,
      { locale: "fr-CA" },
    );

    expect(
      screen.getByRole("heading", { name: "Tout le plan, en une ligne" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Solde du portefeuille").length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText("Net worth")).not.toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Sections des résultats" }),
    ).toBeInTheDocument();
  });

});
