import { fireEvent, screen, within } from "@testing-library/react";
import { useMemo, useState } from "react";
import { describe, expect, it, vi } from "vitest";

import { SAMPLE_SCENARIO, SAMPLE_SCENARIOS } from "../../schema/samples";
import { renderWithI18n } from "../i18n/test-support";
import { ScenarioForm } from "./ScenarioForm";
import {
  createBlankDraft,
  draftFromScenario,
  evaluateDraft,
  newAccountDraft,
  newPensionDraft,
  type PlanDraft,
} from "./draft";

const TODAY = "2026-12-03";
const NOW = "2026-12-03T15:04:05.000Z";

function Harness({
  initial,
  onViewResults = () => {},
}: {
  readonly initial: PlanDraft;
  readonly onViewResults?: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const evaluation = useMemo(() => evaluateDraft(draft), [draft]);

  return (
    <ScenarioForm
      draft={draft}
      evaluation={evaluation}
      today={TODAY}
      autosave={{ status: "saved", at: NOW }}
      lastFile={null}
      onDraftChange={setDraft}
      onViewResults={onViewResults}
      onBackToGallery={() => {}}
      onExport={() => {}}
      onImport={() => {}}
    />
  );
}

function blankWithIdentity(): PlanDraft {
  const draft = createBlankDraft(NOW);
  const person = draft.household.persons[0]!;
  person.birthDate = "1978-05-15";
  draft.household.province = "ON";
  person.lifJurisdiction = "ON";
  return draft;
}

describe("ScenarioForm", () => {
  it("shows an inline date error when the field is left blank", () => {
    renderWithI18n(<Harness initial={createBlankDraft(NOW)} />);

    const input = screen.getByLabelText("Birth date");
    fireEvent.blur(input);

    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Use a YYYY-MM-DD date.")).toBeInTheDocument();
  });

  it("announces the required identity fields", () => {
    renderWithI18n(<Harness initial={createBlankDraft(NOW)} />);

    expect(screen.getByLabelText("Birth date")).toBeRequired();
    expect(screen.getByLabelText("Province of residence")).toBeRequired();
    expect(screen.getByLabelText("LIF jurisdiction")).toBeRequired();
    expect(screen.getByLabelText("Retirement age (plan start)")).toBeRequired();
    expect(screen.getByLabelText("Plan end age")).toBeRequired();
  });

  it("edits the optional plan name and tagline", () => {
    renderWithI18n(<Harness initial={createBlankDraft(NOW)} />);

    const name = screen.getByLabelText("Plan name (optional)");
    const tagline = screen.getByLabelText("Tagline (optional)");
    fireEvent.change(name, { target: { value: "My plan" } });
    fireEvent.change(tagline, {
      target: { value: "Retire at 62 and keep the cottage" },
    });

    expect(name).toHaveValue("My plan");
    expect(tagline).toHaveValue("Retire at 62 and keep the cottage");
  });

  it("links the TFSA retirement checkbox to its hint", () => {
    const draft = blankWithIdentity();
    draft.accounts = [{ ...newAccountDraft("a_1"), type: "TFSA" }];
    renderWithI18n(<Harness initial={draft} />);

    expect(
      screen.getByLabelText("This TFSA is earmarked for retirement"),
    ).toHaveAccessibleDescription(
      "Retirement intent is separate from the account's legal type.",
    );
  });

  it("requires an account type and keeps the TFSA question conditional", () => {
    const draft = blankWithIdentity();
    draft.accounts = [newAccountDraft("a_1")];
    renderWithI18n(<Harness initial={draft} />);

    const type = screen.getByLabelText("Account type");
    fireEvent.blur(type);
    expect(screen.getByText("Choose an account type.")).toBeInTheDocument();

    fireEvent.change(type, { target: { value: "TFSA" } });
    expect(
      screen.getByLabelText("This TFSA is earmarked for retirement"),
    ).toBeInTheDocument();

    fireEvent.change(type, { target: { value: "RRSP" } });
    expect(
      screen.queryByLabelText("This TFSA is earmarked for retirement"),
    ).not.toBeInTheDocument();
  });

  it("shows the projection length hint on a projection-only plan", () => {
    renderWithI18n(<Harness initial={blankWithIdentity()} />);

    const length = screen.getByLabelText("Projection length");
    expect(length).toBeRequired();
    expect(length).toHaveAccessibleDescription(
      "Sets the accumulation window for a projection-only plan. Dated contributions and withdrawals outside it are not applied.",
    );
    expect(screen.getByLabelText("Length unit")).toHaveValue("Years");
  });

  it("replaces the projection length with a note for a drawdown plan", () => {
    const draft = blankWithIdentity();
    draft.accounts = [{ ...newAccountDraft("a_1"), type: "RRSP" }];
    renderWithI18n(<Harness initial={draft} />);

    expect(
      screen.queryByLabelText("Projection length"),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Projection length")).toBeInTheDocument();
    expect(
      screen.getByText(/Not used for this plan/),
    ).toBeInTheDocument();
  });

  it("restores the projection length when a drawdown account leaves", () => {
    const draft = blankWithIdentity();
    draft.assumptions.horizonLength = "18";
    draft.accounts = [{ ...newAccountDraft("a_1"), type: "RRSP" }];
    renderWithI18n(<Harness initial={draft} />);

    fireEvent.change(screen.getByLabelText("Account type"), {
      target: { value: "Non-Registered" },
    });

    expect(screen.getByLabelText("Projection length")).toHaveValue("18");
  });

  it("keeps an invalid projection length editable on a drawdown plan", () => {
    const draft = blankWithIdentity();
    draft.assumptions.horizonLength = "0";
    draft.accounts = [{ ...newAccountDraft("a_1"), type: "RRSP" }];
    renderWithI18n(<Harness initial={draft} />);

    expect(screen.getByLabelText("Projection length")).toHaveValue("0");
  });

  it("shows the DC employer and conversion fields", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        salaryFrequency: "Annual",
        name: "Workplace DC",
        startBalance: "200000",
        annualReturn: "5",
        conversion: "LIF",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    expect(screen.getByLabelText("Your contribution amount")).toBeInTheDocument();
    expect(
      screen.getByLabelText("Employer contribution amount"),
    ).toHaveValue("0");
    const conversion = screen.getByLabelText("At retirement, convert to");
    expect(conversion).toHaveValue("LIF");
    fireEvent.change(conversion, { target: { value: "RRSP" } });
    expect(conversion).toHaveValue("RRSP");
  });

  it("converts DC dollars to percentages when the basis changes", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        salaryFrequency: "Annual",
        name: "Workplace DC",
        startBalance: "200000",
        annualReturn: "5",
        contributionAmount: "1000",
        employerContributionAmount: "500",
        pensionableEarnings: "112000",
        employeeContributionPercent: "",
        employerContributionPercent: "",
        employerAnnualCapPercent: "5",
        conversion: "LIF",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    expect(screen.queryByLabelText("Pensionable earnings")).toBeNull();
    expect(screen.getByLabelText("Your contribution amount")).toHaveValue(
      "1000",
    );

    fireEvent.change(screen.getByLabelText("Contribution basis"), {
      target: { value: "Percent" },
    });
    expect(screen.getByLabelText("Pensionable earnings")).toHaveValue(
      "112000",
    );
    expect(screen.getByLabelText("Your contribution (%)")).toHaveValue(
      "10.7143",
    );
    expect(screen.getByLabelText("Employer contribution (%)")).toHaveValue(
      "5.3571",
    );
    expect(screen.queryByLabelText("Your contribution amount")).toBeNull();
    expect(
      screen.getByText(
        /Monthly contributions: \$1,000\.00 employee, \$500\.00 employer/,
      ),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Contribution basis"), {
      target: { value: "Dollars" },
    });
    expect(screen.getByLabelText("Your contribution amount")).toHaveValue(
      "1000",
    );
    expect(
      screen.getByLabelText("Employer contribution amount"),
    ).toHaveValue("500");
  });

  it("converts DC percentages to per-payment dollars at the contribution frequency", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        salaryFrequency: "Annual",
        name: "Workplace DC",
        startBalance: "200000",
        annualReturn: "5",
        contributionBasis: "Percent",
        contributionFrequency: "Weekly",
        pensionableEarnings: "100000",
        employeeContributionPercent: "7.5",
        employerContributionPercent: "6",
        conversion: "LIF",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    fireEvent.change(screen.getByLabelText("Contribution basis"), {
      target: { value: "Dollars" },
    });
    expect(screen.getByLabelText("Your contribution amount")).toHaveValue(
      "144.23",
    );
    expect(
      screen.getByLabelText("Employer contribution amount"),
    ).toHaveValue("115.38");
    expect(
      screen.getByText(
        /Monthly contributions: \$625\.00 employee, \$499\.98 employer/,
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Contribution basis")).toHaveAccessibleDescription(
      /Rounded to cents: \$1,124\.98 a month \(was \$1,125\.00\)/i,
    );
  });

  it("clears the basis rounding note when the converted amount is edited", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        salaryFrequency: "Annual",
        name: "Workplace DC",
        startBalance: "200000",
        annualReturn: "5",
        contributionBasis: "Percent",
        contributionFrequency: "Weekly",
        pensionableEarnings: "100000",
        employeeContributionPercent: "7.5",
        employerContributionPercent: "6",
        conversion: "LIF",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    fireEvent.change(screen.getByLabelText("Contribution basis"), {
      target: { value: "Dollars" },
    });
    const basis = screen.getByLabelText("Contribution basis");
    expect(basis).toHaveAccessibleDescription(/Rounded to cents/i);

    fireEvent.change(screen.getByLabelText("Your contribution amount"), {
      target: { value: "400" },
    });
    expect(basis).not.toHaveAccessibleDescription(/Rounded to cents/i);
  });

  it("does not invent percentages when the salary is blank", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        salaryFrequency: "Annual",
        name: "Workplace DC",
        startBalance: "200000",
        annualReturn: "5",
        contributionAmount: "1000",
        employerContributionAmount: "500",
        pensionableEarnings: "",
        employeeContributionPercent: "",
        employerContributionPercent: "",
        conversion: "LIF",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    fireEvent.change(screen.getByLabelText("Contribution basis"), {
      target: { value: "Percent" },
    });
    expect(screen.getByLabelText("Your contribution (%)")).toHaveValue("");
    expect(screen.getByLabelText("Employer contribution (%)")).toHaveValue(
      "",
    );
    expect(
      screen.getByText(
        /Monthly contributions: \$0\.00 employee, \$0\.00 employer/,
      ),
    ).toBeInTheDocument();
  });

  it("previews derived DC contributions and the cap month", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        salaryFrequency: "Annual",
        name: "Workplace DC",
        startBalance: "200000",
        annualReturn: "5",
        pensionableEarnings: "112000",
        contributionBasis: "Percent",
        employeeContributionPercent: "7.5",
        employerContributionPercent: "6",
        employerCapBasis: "Percent",
        employerAnnualCapPercent: "5",
        conversion: "LIF",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    expect(
      screen.getByText(
        /Monthly contributions: \$700\.00 employee, \$560\.00 employer\. The employer cap is reached in Oct 2027\./,
      ),
    ).toBeInTheDocument();
  });

  it("converts DC salary between pay frequencies and rounds to cents", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        salaryFrequency: "Annual",
        name: "Workplace DC",
        startBalance: "200000",
        annualReturn: "5",
        pensionableEarnings: "112000",
        contributionBasis: "Percent",
        employeeContributionPercent: "7.5",
        employerContributionPercent: "6",
        employerCapBasis: "Percent",
        employerAnnualCapPercent: "5",
        conversion: "LIF",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    const frequency = screen.getByLabelText("Pay frequency");
    expect(frequency).toHaveValue("Annual");
    expect(frequency).toHaveAccessibleDescription(/\$112,000.00 a year/i);

    fireEvent.change(frequency, { target: { value: "BiWeekly" } });
    expect(frequency).toHaveValue("BiWeekly");
    const salary = screen.getByLabelText("Pensionable earnings");
    expect(Number((salary as HTMLInputElement).value)).toBe(4_307.69);
    expect(frequency).toHaveAccessibleDescription(/\$111,999\.94 a year/i);
    expect(frequency).toHaveAccessibleDescription(
      /Rounded to cents: \$111,999\.94 a year \(was \$112,000\.00\)/i,
    );
    expect(
      screen.getByText(
        /Per payment over 26 payments a year: \$323\.08 employee, \$258\.46 employer/i,
      ),
    ).toBeInTheDocument();
    fireEvent.change(salary, { target: { value: "5000" } });
    expect(frequency).not.toHaveAccessibleDescription(/Rounded to cents/i);
  });

  it("converts CPP and OAS entry units without changing the annual value", () => {
    const draft = blankWithIdentity();
    const person = draft.household.persons[0];
    if (!person) throw new Error("missing person");
    person.cppBaseAt65 = "1000";
    person.cppUnit = "Monthly";
    renderWithI18n(<Harness initial={draft} />);

    const cpp = screen.getByLabelText("CPP/QPP at 65");
    const cppUnit = screen.getByLabelText("CPP/QPP amount unit");
    expect(cpp).toHaveValue("1000");
    expect(cppUnit).toHaveAccessibleDescription(/\$12,000.00 a year/i);
    expect(cppUnit).not.toHaveAccessibleDescription(/Rounded to cents/i);

    fireEvent.change(cppUnit, { target: { value: "Annual" } });
    expect(cpp).toHaveValue("12000");
    expect(cppUnit).toHaveAccessibleDescription(/\$1,000.00 a month/i);
    expect(cppUnit).not.toHaveAccessibleDescription(/Rounded to cents/i);

    fireEvent.change(cppUnit, { target: { value: "Monthly" } });
    expect(cpp).toHaveValue("1000");
  });

  it("prefills the 2026 benefit maximums and links the look-up hints", () => {
    renderWithI18n(<Harness initial={blankWithIdentity()} />);

    const cpp = screen.getByLabelText("CPP/QPP at 65");
    const cppUnit = screen.getByLabelText("CPP/QPP amount unit");
    const oas = screen.getByLabelText("OAS at 65");
    const oasUnit = screen.getByLabelText("OAS amount unit");

    expect(cpp).toHaveValue("18091.8");
    expect(cppUnit).toHaveValue("Annual");
    expect(cpp).toHaveAccessibleDescription(
      /2026 maximum: \$18,091\.80 a year \(\$1,507\.65 a month\)/i,
    );
    expect(oas).toHaveValue("9150");
    expect(oasUnit).toHaveValue("Annual");
    expect(oas).toHaveAccessibleDescription(
      /2026 maximum: \$9,150\.00 a year \(\$762\.50 a month\)/i,
    );
    expect(screen.getByLabelText("CPP/QPP start age")).toHaveAccessibleDescription(
      /60–70/,
    );
    expect(screen.getByLabelText("OAS start age")).toHaveAccessibleDescription(
      /65–70/,
    );
  });

  it("shows a localized error for an out-of-range benefit start age", () => {
    const draft = blankWithIdentity();
    const person = draft.household.persons[0]!;
    person.cppStartAge = "59";
    renderWithI18n(<Harness initial={draft} />);

    const cppAge = screen.getByLabelText("CPP/QPP start age");
    fireEvent.blur(cppAge);

    expect(cppAge).toHaveAttribute("aria-invalid", "true");
    expect(
      screen.getAllByText("CPP/QPP start age: must be at least 60.").length,
    ).toBeGreaterThan(0);
  });

  it("converts the target and pension amounts between entry units", () => {
    const draft = blankWithIdentity();
    draft.assumptions.desiredAfterTaxIncome = "2000";
    draft.assumptions.desiredIncomeUnit = "Monthly";
    draft.pensions = [
      {
        ...newPensionDraft("p_1"),
        name: "DB pension",
        benefitAmount: "1000",
        pensionUnit: "Monthly",
        bridgeTo65: "0",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    const targetUnit = screen.getByLabelText("Income amount unit");
    const target = screen.getByLabelText("Desired after-tax income");
    expect(target).toHaveValue("2000");
    fireEvent.change(targetUnit, { target: { value: "Annual" } });
    expect(target).toHaveValue("24000");
    expect(targetUnit).toHaveAccessibleDescription(/\$24,000.00 a year/i);
    expect(targetUnit).not.toHaveAccessibleDescription(/Rounded to cents/i);

    const pensionUnit = screen.getByLabelText("Benefit amount unit");
    const benefit = screen.getByLabelText("Pension benefit");
    expect(benefit).toHaveValue("1000");
    fireEvent.change(pensionUnit, { target: { value: "Annual" } });
    expect(benefit).toHaveValue("12000");
    expect(pensionUnit).toHaveAccessibleDescription(/\$12,000.00 a year/i);
    expect(pensionUnit).not.toHaveAccessibleDescription(/Rounded to cents/i);
  });

  it("notes when a unit conversion changes the annual value by rounding", () => {
    const draft = blankWithIdentity();
    draft.assumptions.desiredAfterTaxIncome = "1000";
    draft.assumptions.desiredIncomeUnit = "Annual";
    draft.pensions = [
      {
        ...newPensionDraft("p_1"),
        name: "DB pension",
        benefitAmount: "1000",
        pensionUnit: "Annual",
        bridgeTo65: "0",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    const targetUnit = screen.getByLabelText("Income amount unit");
    const target = screen.getByLabelText("Desired after-tax income");
    fireEvent.change(targetUnit, { target: { value: "Monthly" } });
    expect(target).toHaveValue("83.33");
    expect(targetUnit).toHaveAccessibleDescription(
      /Rounded to cents: \$999\.96 a year \(was \$1,000\.00\)/i,
    );

    const pensionUnit = screen.getByLabelText("Benefit amount unit");
    const benefit = screen.getByLabelText("Pension benefit");
    fireEvent.change(pensionUnit, { target: { value: "Monthly" } });
    expect(benefit).toHaveValue("83.33");
    expect(pensionUnit).toHaveAccessibleDescription(
      /Rounded to cents: \$999\.96 a year \(was \$1,000\.00\)/i,
    );
  });

  it("omits DC salary and basis fields on other account types", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "RRSP",
        name: "RRSP",
        startBalance: "1000",
        annualReturn: "5",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    expect(screen.queryByLabelText("Pensionable earnings")).toBeNull();
    expect(screen.queryByLabelText("Contribution basis")).toBeNull();
    expect(screen.queryByLabelText("Employer cap basis")).toBeNull();
  });

  it("shows regular contributions only on eligible account types", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "RRSP",
        name: "RRSP",
        startBalance: "1000",
        annualReturn: "5",
        contributionAmount: "500",
        contributionFrequency: "BiWeekly",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    expect(screen.getByLabelText("Contribution amount")).toHaveValue("500");
    expect(screen.getByLabelText("Contribution frequency")).toHaveValue(
      "BiWeekly",
    );

    fireEvent.change(screen.getByLabelText("Account type"), {
      target: { value: "LIRA" },
    });
    expect(screen.queryByLabelText("Contribution amount")).toBeNull();
    expect(screen.queryByLabelText("Contribution frequency")).toBeNull();

    fireEvent.change(screen.getByLabelText("Account type"), {
      target: { value: "RRSP" },
    });
    expect(screen.getByLabelText("Contribution amount")).toHaveValue("0");
    expect(screen.getByLabelText("Contribution frequency")).toHaveValue(
      "Monthly",
    );
  });

  it("keeps the annual return field on every account type", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "RRSP",
        name: "Account",
        startBalance: "1000",
        annualReturn: "5",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    for (const type of [
      "RRSP",
      "RRIF",
      "LIRA",
      "LIF",
      "DC",
      "TFSA",
      "FHSA",
      "Non-Registered",
    ]) {
      fireEvent.change(screen.getByLabelText("Account type"), {
        target: { value: type },
      });
      expect(
        screen.getByLabelText("Annual return (%)"),
        type,
      ).toBeInTheDocument();
    }
  });

  it("shows retirement allocation fields only for drawdown accounts", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "RRSP",
        name: "RRSP",
        startBalance: "100000",
        annualReturn: "6.5",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    expect(
      screen.getByRole("group", { name: "Retirement allocation" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Share moved at drawdown (%)")).toBeVisible();
    expect(screen.getByLabelText("Return after the switch (%)")).toBeVisible();
    expect(
      screen.getByLabelText("Vehicle after the switch (optional)"),
    ).toBeVisible();

    fireEvent.change(screen.getByLabelText("Account type"), {
      target: { value: "FHSA" },
    });
    expect(
      screen.queryByRole("group", { name: "Retirement allocation" }),
    ).toBeNull();

    fireEvent.change(screen.getByLabelText("Account type"), {
      target: { value: "RRIF" },
    });
    expect(
      screen.getByRole("group", { name: "Retirement allocation" }),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Account type"), {
      target: { value: "TFSA" },
    });
    expect(
      screen.getByRole("group", { name: "Retirement allocation" }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByLabelText("This TFSA is earmarked for retirement"),
    );
    expect(
      screen.queryByRole("group", { name: "Retirement allocation" }),
    ).toBeNull();

    fireEvent.change(screen.getByLabelText("Account type"), {
      target: { value: "Non-Registered" },
    });
    expect(
      screen.queryByRole("group", { name: "Retirement allocation" }),
    ).toBeNull();
  });

  it("updates the blended return preview", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "RRSP",
        name: "RRSP",
        startBalance: "100000",
        annualReturn: "6.5",
        retirementAllocationShare: "40",
        retirementAllocationReturn: "3",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    expect(
      screen.getByText("Blended return from drawdown: 5.1%."),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Share moved at drawdown (%)"), {
      target: { value: "100" },
    });
    expect(
      screen.getByText("Blended return from drawdown: 3%."),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Return after the switch (%)"), {
      target: { value: "6.5" },
    });
    expect(
      screen.getByText("Blended return from drawdown: 6.5%."),
    ).toBeInTheDocument();
  });

  it("clears the allocation when the account type cannot hold one", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "RRSP",
        name: "RRSP",
        startBalance: "100000",
        annualReturn: "6.5",
        retirementAllocationShare: "40",
        retirementAllocationReturn: "3",
        retirementAllocationVehicle: "Bond",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    fireEvent.change(screen.getByLabelText("Account type"), {
      target: { value: "FHSA" },
    });
    fireEvent.change(screen.getByLabelText("Account type"), {
      target: { value: "RRSP" },
    });

    expect(screen.getByLabelText("Share moved at drawdown (%)")).toHaveValue(
      "",
    );
    expect(screen.getByLabelText("Return after the switch (%)")).toHaveValue(
      "",
    );
    expect(
      screen.getByLabelText("Vehicle after the switch (optional)"),
    ).toHaveValue("");
  });

  it("shows the FHSA opening date and adds a home purchase", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "RRSP",
        name: "RRSP",
        startBalance: "200000",
        annualReturn: "5",
      },
      {
        ...newAccountDraft("a_2"),
        type: "FHSA",
        name: "FHSA",
        startBalance: "40000",
        annualReturn: "2",
        openedOn: "2024-05",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    expect(
      screen.getByLabelText("First FHSA opened (YYYY-MM)"),
    ).toHaveValue("2024-05");
    expect(
      screen.getByText("Home purchases & FHSA transfers"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No home purchases added yet."),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Add a home purchase (HBP)" }),
    );
    expect(screen.getByLabelText("Program")).toBeInTheDocument();
    expect(screen.getByLabelText("Repayment")).toBeInTheDocument();
  });

  it("blocks the results view and focuses the error summary", () => {
    const onViewResults = vi.fn();
    renderWithI18n(
      <Harness
        initial={createBlankDraft(NOW)}
        onViewResults={onViewResults}
      />,
    );

    const nav = screen.getByRole("navigation", {
      name: "Plan form sections",
    });
    const bar = nav.parentElement;
    if (!bar) throw new Error("missing section bar");

    fireEvent.click(
      within(bar).getByRole("button", { name: "View results" }),
    );

    expect(onViewResults).not.toHaveBeenCalled();
    expect(
      screen.getByRole("heading", { name: /fix .* fields before viewing/i }),
    ).toBeInTheDocument();
  });

  it("calls the results callback for a valid plan", () => {
    const onViewResults = vi.fn();
    renderWithI18n(
      <Harness
        initial={draftFromScenario(SAMPLE_SCENARIO)}
        onViewResults={onViewResults}
      />,
    );

    const nav = screen.getByRole("navigation", {
      name: "Plan form sections",
    });
    const bar = nav.parentElement;
    if (!bar) throw new Error("missing section bar");

    fireEvent.click(
      within(bar).getByRole("button", { name: "View results" }),
    );
    expect(onViewResults).toHaveBeenCalledOnce();
  });

  it("puts the view results action in the section bar, not the header", () => {
    renderWithI18n(<Harness initial={draftFromScenario(SAMPLE_SCENARIO)} />);

    const topbar = screen
      .getByRole("link", { name: /Three Oceans/ })
      .closest("header");
    if (!topbar) throw new Error("missing top bar");
    expect(
      within(topbar).queryByRole("button", { name: "View results" }),
    ).toBeNull();

    const nav = screen.getByRole("navigation", {
      name: "Plan form sections",
    });
    const bar = nav.parentElement;
    if (!bar) throw new Error("missing section bar");
    const navAction = within(bar).getByRole("button", {
      name: "View results",
    });
    expect(navAction).toHaveAttribute("type", "submit");
    expect(navAction).toHaveAttribute("form", "plan-form");

    const buttons = screen.getAllByRole("button", { name: "View results" });
    expect(buttons).toHaveLength(1);

    const back = within(bar).getByRole("button", {
      name: "Back to samples",
    });
    expect(within(back).getByText("Back to samples")).toBeInTheDocument();
    expect(within(back).getByText("← Samples")).toBeInTheDocument();
  });

  it("renders warnings without blocking results", () => {
    const draft = draftFromScenario(SAMPLE_SCENARIO);
    const person = draft.household.persons[0]!;
    person.planEndAge = person.planStartAge;

    renderWithI18n(<Harness initial={draft} />);

    expect(
      screen.getByRole("heading", { name: /warnings \(1\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: /Plan end age.*later than the plan start age/i,
      }),
    ).toBeInTheDocument();
  });

  it("renders a retirement expense row", () => {
    const draft = draftFromScenario({
      ...SAMPLE_SCENARIO,
      oneOffExpenses: [
        { id: "x_1", date: "2040-06-15", amount: 12_000, label: "Roof" },
      ],
    });
    renderWithI18n(<Harness initial={draft} />);

    expect(
      screen.getByRole("heading", { name: "One-off retirement expenses" }),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue("Roof")).toBeInTheDocument();
    expect(screen.getByLabelText("Label (optional)")).toHaveValue("Roof");
  });

  it("uses the date picker help for dated cash flows", () => {
    renderWithI18n(<Harness initial={draftFromScenario(SAMPLE_SCENARIO)} />);

    expect(
      screen.getAllByText(
        "The model applies the amount in the selected month; the day is stored for reference.",
      ).length,
    ).toBeGreaterThan(0);

    const date = screen.getAllByLabelText("Date")[0]!;
    fireEvent.change(date, { target: { value: "2029-07-15" } });
    expect(date).toHaveValue("2029-07-15");
  });

  it("confirms before removing an account with linked records", () => {
    renderWithI18n(<Harness initial={draftFromScenario(SAMPLE_SCENARIO)} />);

    const remove = () =>
      screen.getByRole("button", { name: "Remove account Personal RRSP" });

    fireEvent.click(remove());
    let dialog = screen.getByRole("dialog", { name: "Remove this account?" });
    expect(
      within(dialog).getByText(/removes 1 linked dated amount/i),
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(
      screen.getByRole("heading", { name: "Personal RRSP" }),
    ).toBeInTheDocument();

    fireEvent.click(remove());
    dialog = screen.getByRole("dialog", { name: "Remove this account?" });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Remove account" }),
    );
    expect(
      screen.queryByRole("heading", { name: "Personal RRSP" }),
    ).not.toBeInTheDocument();
  });

  it("adds and removes an empty account without leaving a stale reference", () => {
    renderWithI18n(<Harness initial={blankWithIdentity()} />);

    expect(screen.getByText(/No accounts yet\. Add an RRSP/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add account" }));

    expect(
      screen.getByRole("heading", { name: "Account 1" }),
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", { name: "Remove account Account 1" }),
    );
    expect(screen.getByText(/No accounts yet\. Add an RRSP/)).toBeInTheDocument();
  });

  it("keeps the default form individual", () => {
    renderWithI18n(<Harness initial={blankWithIdentity()} />);

    expect(
      screen.getByRole("button", { name: "Add a partner" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("article", { name: "Partner" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Partner · Birth date"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Split eligible pension income"),
    ).not.toBeInTheDocument();
  });

  it("adds a partner with separate identity, benefits, and split controls", () => {
    renderWithI18n(<Harness initial={blankWithIdentity()} />);

    fireEvent.click(screen.getByRole("button", { name: "Add a partner" }));

    expect(
      screen.getByRole("article", { name: "Partner" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Partner · Birth date")).toHaveValue("");
    expect(
      screen.queryByRole("button", { name: "Add a partner" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByLabelText("Split eligible pension income"),
    ).not.toBeChecked();

    fireEvent.click(screen.getByLabelText("Split eligible pension income"));
    expect(screen.getByLabelText("Pension split from")).toHaveValue(
      "person_1",
    );
    expect(screen.getByLabelText("Pension split to")).toHaveValue(
      "person_2",
    );
    expect(
      screen.getByLabelText("Share of eligible pension income (%)"),
    ).toHaveValue("50");
  });

  it("adds owner selectors only when a partner exists", () => {
    const draft = blankWithIdentity();
    renderWithI18n(<Harness initial={draft} />);

    fireEvent.click(screen.getByRole("button", { name: "Add account" }));
    expect(screen.queryByLabelText("Owner")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add a partner" }));
    expect(screen.getByLabelText("Owner")).toHaveValue("person_1");
    fireEvent.change(screen.getByLabelText("Owner"), {
      target: { value: "person_2" },
    });
    expect(screen.getByLabelText("Owner")).toHaveValue("person_2");
  });

  it("shows the contributor selector only for an RRSP with a partner", () => {
    const draft = blankWithIdentity();
    renderWithI18n(<Harness initial={draft} />);

    fireEvent.click(screen.getByRole("button", { name: "Add account" }));
    fireEvent.change(screen.getByLabelText("Account type"), {
      target: { value: "RRSP" },
    });
    expect(
      screen.queryByLabelText("Contributor"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add a partner" }));
    const contributor = screen.getByLabelText("Contributor");
    expect(contributor).toHaveValue("");
    expect(contributor).toHaveAccessibleDescription(
      expect.stringContaining("two preceding years"),
    );

    fireEvent.change(contributor, { target: { value: "person_2" } });
    expect(screen.getByLabelText("Contributor")).toHaveValue("person_2");

    fireEvent.change(screen.getByLabelText("Owner"), {
      target: { value: "person_2" },
    });
    expect(screen.getByLabelText("Contributor")).toHaveValue("");

    fireEvent.change(screen.getByLabelText("Account type"), {
      target: { value: "TFSA" },
    });
    expect(
      screen.queryByLabelText("Contributor"),
    ).not.toBeInTheDocument();
  });

  it("shows one checked payment choice per loan and toggles them independently", () => {
    renderWithI18n(<Harness initial={draftFromScenario(SAMPLE_SCENARIO)} />);

    expect(
      screen.getByText(
        /checked payments stay in the pool and follow the avalanche\/snowball order/i,
      ),
    ).toBeInTheDocument();

    const loanBoxes = screen.getAllByLabelText(
      "Keep this payment in the debt payoff pool when the loan is paid off",
    );
    expect(loanBoxes).toHaveLength(2);
    expect(loanBoxes[0]).toBeChecked();
    expect(loanBoxes[1]).toBeChecked();

    fireEvent.click(loanBoxes[0]!);
    expect(loanBoxes[0]).not.toBeChecked();
    expect(loanBoxes[1]).toBeChecked();
  });

  it("shows the per-loan payment choice for a single loan", () => {
    const draft = draftFromScenario(SAMPLE_SCENARIO);
    draft.debts.loans = draft.debts.loans.slice(0, 1);
    draft.debts.lumpSums = [];

    renderWithI18n(<Harness initial={draft} />);

    const box = screen.getByLabelText(
      "Keep this payment in the debt payoff pool when the loan is paid off",
    );
    expect(box).toBeChecked();
    fireEvent.click(box);
    expect(box).not.toBeChecked();
  });

  it("switches a loan between payment and term while keeping the payment", () => {
    const draft = draftFromScenario(SAMPLE_SCENARIO);
    draft.debts.loans = draft.debts.loans.slice(0, 1);
    draft.debts.lumpSums = [];
    const loan = draft.debts.loans[0];
    if (!loan) throw new Error("missing loan");
    loan.balance = "500000";
    loan.rate = "5";
    loan.paymentAmount = "2922.95";
    loan.paymentFrequency = "Monthly";

    renderWithI18n(<Harness initial={draft} />);

    fireEvent.change(screen.getByLabelText("Loan input"), {
      target: { value: "Term" },
    });
    expect(screen.getByLabelText("Loan term")).toHaveValue("25");
    expect(screen.getByLabelText("Term unit")).toHaveValue("Years");
    expect(screen.queryByLabelText("Payment amount")).toBeNull();
    expect(
      screen.getByText(
        /Derived payment: \$2,922\.95 per payment; \$2,922\.95 a month/i,
      ),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Loan term"), {
      target: { value: "20" },
    });
    expect(
      screen.getByText(/Derived payment: \$3,299\.78 per payment/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Loan input"), {
      target: { value: "Payment" },
    });
    expect(screen.getByLabelText("Payment amount")).toHaveValue("3299.78");
  });

  it("preserves the loan term when the unit changes", () => {
    const draft = draftFromScenario(SAMPLE_SCENARIO);
    draft.debts.loans = [
      {
        id: "l_mortgage",
        name: "Mortgage",
        balance: "500000",
        paymentMode: "Term",
        paymentAmount: "",
        paymentFrequency: "Monthly",
        amortizationTerm: "25",
        termUnit: "Years",
        rate: "5",
        recycleFreedPayment: true,
      },
    ];
    draft.debts.lumpSums = [];

    renderWithI18n(<Harness initial={draft} />);

    expect(screen.getByLabelText("Loan term")).toHaveValue("25");
    expect(screen.getByLabelText("Term unit")).toHaveValue("Years");
    expect(
      screen.getByText(/Derived payment: \$2,922\.95 per payment/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Term unit"), {
      target: { value: "Months" },
    });
    expect(screen.getByLabelText("Loan term")).toHaveValue("300");
    expect(screen.getByLabelText("Term unit")).toHaveValue("Months");
    expect(
      screen.getByText(/Derived payment: \$2,922\.95 per payment/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Loan term"), {
      target: { value: "270" },
    });
    expect(
      screen.getByText(/Derived payment: \$3,088\.31 per payment/i),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Term unit"), {
      target: { value: "Years" },
    });
    expect(screen.getByLabelText("Loan term")).toHaveValue("22.5");
    expect(
      screen.getByText(/Derived payment: \$3,088\.31 per payment/i),
    ).toBeInTheDocument();
  });

  it("shows the payment frequency and monthly equivalent for a non-monthly loan", () => {
    const draft = draftFromScenario(SAMPLE_SCENARIO);
    draft.debts.loans = draft.debts.loans.slice(0, 1);
    draft.debts.lumpSums = [];
    const loan = draft.debts.loans[0];
    if (!loan) throw new Error("missing loan");
    loan.paymentAmount = "1000";
    loan.paymentFrequency = "BiWeekly";

    renderWithI18n(<Harness initial={draft} />);

    expect(screen.getByLabelText("Payment amount")).toHaveValue("1000");
    const select = screen.getByLabelText("Payment frequency");
    expect(select).toHaveValue("BiWeekly");
    expect(select).toHaveAccessibleDescription(
      /\$2,166.67 a month/i,
    );
    expect(select).toHaveAccessibleDescription(/26 payments a year/i);

    fireEvent.change(select, { target: { value: "Weekly" } });
    expect(select).toHaveValue("Weekly");
    expect(select).toHaveAccessibleDescription(/52 payments a year/i);
    expect(select).toHaveAccessibleDescription(/\$4,333.33 a month/i);
  });

  it("shows the contribution frequency and monthly equivalent", () => {
    const draft = draftFromScenario(SAMPLE_SCENARIO);
    const account = draft.accounts[0];
    if (!account) throw new Error("missing account");
    account.contributionAmount = "500";
    account.contributionFrequency = "BiWeekly";

    renderWithI18n(<Harness initial={draft} />);

    const select = screen.getAllByLabelText("Contribution frequency")[0];
    if (!select) throw new Error("missing contribution frequency");
    expect(select).toHaveValue("BiWeekly");
    expect(select).toHaveAccessibleDescription(/\$1,083.33 a month/i);
    expect(select).toHaveAccessibleDescription(/26 contributions a year/i);
    expect(
      screen.getAllByLabelText("Contribution amount")[0],
    ).toHaveValue("500");
  });

  it("uses one contribution frequency for both DC dollar shares", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "workplace-dc-pension",
    );
    if (!sample) throw new Error("missing workplace DC sample");
    const draft = draftFromScenario(sample.scenario);
    const dc = draft.accounts.find((account) => account.type === "DC");
    if (!dc) throw new Error("missing DC account");
    dc.contributionBasis = "Dollars";
    dc.contributionAmount = "500";
    dc.employerContributionAmount = "250";
    dc.contributionFrequency = "BiWeekly";

    renderWithI18n(<Harness initial={draft} />);

    const article = screen
      .getByText("Workplace DC pension")
      .closest("article");
    if (!article) throw new Error("missing DC article");
    const select = within(article).getByLabelText("Contribution frequency");
    expect(select).toHaveValue("BiWeekly");
    expect(select).toHaveAccessibleDescription(/\$1,625.00 a month/i);
    expect(select).toHaveAccessibleDescription(/26 contributions a year/i);
  });

  it("hides the contribution frequency for DC percentage contributions", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "workplace-dc-pension",
    );
    if (!sample) throw new Error("missing workplace DC sample");
    const draft = draftFromScenario(sample.scenario);

    renderWithI18n(<Harness initial={draft} />);

    const article = screen
      .getByText("Workplace DC pension")
      .closest("article");
    if (!article) throw new Error("missing DC article");
    expect(
      within(article).queryByLabelText("Contribution frequency"),
    ).not.toBeInTheDocument();
  });

  it("shows the debt top-up cadence and notes rounding", () => {
    const draft = blankWithIdentity();
    draft.debts.topUpAmount = "100";
    draft.debts.topUpFrequency = "Monthly";
    renderWithI18n(<Harness initial={draft} />);

    expect(screen.getByLabelText("Top-up amount")).toHaveValue("100");
    const frequency = screen.getByLabelText("Top-up frequency");
    expect(frequency).toHaveValue("Monthly");
    expect(frequency).toHaveAccessibleDescription(/\$100\.00 a month/i);

    fireEvent.change(frequency, { target: { value: "BiWeekly" } });
    expect(frequency).toHaveValue("BiWeekly");
    expect(screen.getByLabelText("Top-up amount")).toHaveValue("46.15");
    expect(frequency).toHaveAccessibleDescription(
      /\$99\.99 a month/i,
    );
    expect(frequency).toHaveAccessibleDescription(
      /Rounded to cents: \$99\.99 a month \(was \$100\.00\)/i,
    );
  });

  it("shows survivor settings only when a partner exists", () => {
    renderWithI18n(<Harness initial={blankWithIdentity()} />);

    expect(
      screen.queryByLabelText("Survivor spending (%)"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add a partner" }));

    expect(
      screen.getByRole("heading", { name: "Survivor" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Survivor spending (%)")).toHaveValue(
      "70",
    );
    expect(screen.getByLabelText("CPP/QPP survivor (%)")).toHaveValue(
      "0",
    );
  });

  it("shows the pension survivor benefit only with a partner", () => {
    renderWithI18n(<Harness initial={blankWithIdentity()} />);
    fireEvent.click(
      screen.getByRole("button", {
        name: "Add defined-benefit pension",
      }),
    );
    expect(
      screen.queryByLabelText("Survivor benefit (%)"),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add a partner" }));
    expect(screen.getByLabelText("Survivor benefit (%)")).toHaveValue(
      "100",
    );
  });

  it("removes an empty partner after confirmation", () => {
    renderWithI18n(<Harness initial={blankWithIdentity()} />);
    fireEvent.click(screen.getByRole("button", { name: "Add a partner" }));

    fireEvent.click(screen.getByRole("button", { name: "Remove partner" }));
    const dialog = screen.getByRole("dialog", {
      name: "Remove the partner?",
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Remove partner" }),
    );

    expect(
      screen.queryByRole("article", { name: "Partner" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add a partner" }),
    ).toBeInTheDocument();
  });

  it("clears a spousal contributor when the partner is removed", () => {
    renderWithI18n(<Harness initial={blankWithIdentity()} />);
    fireEvent.click(screen.getByRole("button", { name: "Add a partner" }));
    fireEvent.click(screen.getByRole("button", { name: "Add account" }));
    fireEvent.change(screen.getByLabelText("Account type"), {
      target: { value: "RRSP" },
    });
    fireEvent.change(screen.getByLabelText("Contributor"), {
      target: { value: "person_2" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Remove partner" }));
    const dialog = screen.getByRole("dialog", {
      name: "Remove the partner?",
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Remove partner" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add a partner" }));

    expect(screen.getByLabelText("Contributor")).toHaveValue("");
  });

  it("blocks removing a partner who owns an account", () => {
    renderWithI18n(<Harness initial={blankWithIdentity()} />);
    fireEvent.click(screen.getByRole("button", { name: "Add a partner" }));
    fireEvent.click(screen.getByRole("button", { name: "Add account" }));
    fireEvent.change(screen.getByLabelText("Owner"), {
      target: { value: "person_2" },
    });

    expect(
      screen.queryByRole("button", { name: "Remove partner" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/This partner owns 1 account/i),
    ).toBeInTheDocument();
  });

  it("shows RDSP basis, grant, and bond fields only on RDSP accounts", () => {
    const draft = blankWithIdentity();
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "RDSP",
        name: "RDSP",
        startBalance: "10000",
        annualReturn: "5",
      },
    ];
    renderWithI18n(<Harness initial={draft} />);

    const basis = screen.getByLabelText("Starting contribution basis");
    expect(basis).toHaveValue("0");
    expect(basis).toHaveAccessibleDescription(
      /after-tax contributions.*split pro-rata/i,
    );
    expect(screen.getByLabelText("Annual grant")).toHaveAccessibleDescription(
      /\$70,000/i,
    );
    expect(screen.getByLabelText("Annual bond")).toHaveAccessibleDescription(
      /\$20,000/i,
    );
    expect(
      screen.getByText(/LDAP withdrawals can begin at 60/i),
    ).toBeInTheDocument();

    fireEvent.change(basis, { target: { value: "12000" } });
    fireEvent.blur(basis);
    expect(
      screen.getAllByText(
        "Contributions in the starting balance cannot exceed the starting balance.",
      ).length,
    ).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText("Account type"), {
      target: { value: "RRSP" },
    });
    expect(
      screen.queryByLabelText("Starting contribution basis"),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Annual grant")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Annual bond")).not.toBeInTheDocument();
  });

  it("edits CPP/QPP disability and converts its entry unit", () => {
    const draft = blankWithIdentity();
    const person = draft.household.persons[0]!;
    person.cppDisabilityAmount = "1000";
    person.cppDisabilityUnit = "Monthly";
    person.cppDisabilityStartAge = "55";
    renderWithI18n(<Harness initial={draft} />);

    const amount = screen.getByLabelText(
      "CPP/QPP disability benefit (optional)",
    );
    const unit = screen.getByLabelText("CPP/QPP disability amount unit");
    const startAge = screen.getByLabelText(
      "CPP/QPP disability start age",
    );
    expect(amount).toHaveValue("1000");
    expect(unit).toHaveAccessibleDescription(/\$12,000\.00 a year/i);
    expect(amount).toHaveAccessibleDescription(/stops at 65/i);
    expect(startAge).toHaveValue("55");
    expect(startAge).toHaveAccessibleDescription(/18–64/);

    fireEvent.change(unit, { target: { value: "Annual" } });
    expect(amount).toHaveValue("12000");
    expect(unit).toHaveAccessibleDescription(/\$1,000\.00 a month/i);

    fireEvent.change(startAge, { target: { value: "65" } });
    fireEvent.blur(startAge);
    expect(
      screen.getAllByText(
        "CPP/QPP disability start age: must be at most 64.",
      ).length,
    ).toBeGreaterThan(0);
  });

  it("warns when CPP/QPP retirement starts before 65 with CPP/QPP disability", () => {
    const draft = blankWithIdentity();
    const person = draft.household.persons[0]!;
    person.cppDisabilityAmount = "1200";
    person.cppDisabilityStartAge = "55";
    person.cppStartAge = "60";
    renderWithI18n(<Harness initial={draft} />);

    expect(
      screen.getByRole("heading", { name: /Warnings \(1\)/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /CPP\/QPP retirement starts at 65 when CPP\/QPP disability is present\./,
      ),
    ).toBeInTheDocument();
  });

  it("adds and edits provincial disability support", () => {
    renderWithI18n(<Harness initial={blankWithIdentity()} />);
    expect(screen.queryByLabelText("Program name")).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole("button", {
        name: "Add provincial disability support",
      }),
    );
    expect(
      screen.getByRole("heading", {
        name: "Provincial disability support",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Owner")).not.toBeInTheDocument();

    const name = screen.getByLabelText("Program name");
    const amount = screen.getByLabelText("Benefit amount");
    const unit = screen.getByLabelText("Benefit amount unit");
    const startAge = screen.getByLabelText("Start age");
    const endAge = screen.getByLabelText("End age");
    const indexing = screen.getByLabelText("Indexing share (%)");
    expect(startAge).toHaveValue("65");
    expect(endAge).toHaveValue("95");
    expect(indexing).toHaveValue("0");
    expect(amount).toHaveAccessibleDescription(
      /does not test eligibility, income, or asset limits/i,
    );

    fireEvent.change(name, { target: { value: "ODSP" } });
    fireEvent.change(amount, { target: { value: "1000" } });
    expect(unit).toHaveAccessibleDescription(/\$12,000\.00 a year/i);
    fireEvent.change(unit, { target: { value: "Annual" } });
    expect(amount).toHaveValue("12000");
    expect(unit).toHaveAccessibleDescription(/\$1,000\.00 a month/i);

    fireEvent.change(endAge, { target: { value: "60" } });
    fireEvent.blur(endAge);
    expect(
      screen.getAllByText(
        "End age must be later than start age.",
      ).length,
    ).toBeGreaterThan(0);

    fireEvent.click(
      screen.getByRole("button", { name: "Remove provincial support 1" }),
    );
    expect(screen.queryByLabelText("Program name")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Add provincial disability support",
      }),
    ).toBeInTheDocument();
  });

  it("shows the provincial support owner only with a partner", () => {
    renderWithI18n(<Harness initial={blankWithIdentity()} />);
    fireEvent.click(screen.getByRole("button", { name: "Add a partner" }));
    fireEvent.click(
      screen.getByRole("button", {
        name: "Add provincial disability support",
      }),
    );

    const owner = screen.getByLabelText("Owner");
    expect(owner).toHaveValue("person_1");
    fireEvent.change(owner, { target: { value: "person_2" } });
    expect(owner).toHaveValue("person_2");
  });
});
