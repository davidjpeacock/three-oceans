import { describe, expect, it } from "vitest";

import { SAMPLE_SCENARIOS } from "../../schema/samples";
import { scenarioSchema } from "../../schema/scenario";
import {
  clampTagline,
  convertIncomeUnitText,
  convertLoanTermText,
  convertSalaryFrequencyText,
  createBlankDraft,
  dcContributionPreview,
  draftFromScenario,
  evaluateDraft,
  incomeAnnualValue,
  moneyInputText,
  newAccountDraft,
  newEventDraft,
  newLoanDraft,
  newPersonDraft,
  newProvincialSupportDraft,
  parsePlanDraft,
  percentInputText,
  removeAccountFromDraft,
  removeLoanFromDraft,
  retirementAllocationPreview,
  salaryAnnualValue,
  type PlanDraft,
} from "./draft";

const NOW = "2026-12-03T15:04:05-05:00";

function setIdentity(draft: PlanDraft): PlanDraft {
  const person = draft.household.persons[0]!;
  person.birthDate = "1978-05-15";
  draft.household.province = "ON";
  person.lifJurisdiction = "ON";
  return draft;
}

describe("gallery samples", () => {
  it("uses stable, unique ids and valid scenarios", () => {
    const ids = SAMPLE_SCENARIOS.map((sample) => sample.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const sample of SAMPLE_SCENARIOS) {
      expect(sample.name.length).toBeGreaterThan(0);
      expect(sample.description.length).toBeGreaterThan(0);
      expect(scenarioSchema.safeParse(sample.scenario).success).toBe(true);
    }
  });

  it("round-trips every sample through the form draft", () => {
    for (const sample of SAMPLE_SCENARIOS) {
      const draft = draftFromScenario(sample.scenario);
      const evaluation = evaluateDraft(draft);
      expect(evaluation.errors).toEqual([]);
      expect(evaluation.scenario).toEqual(sample.scenario);
    }
  });

  it("round-trips RDSP, CPP/QPP disability, and provincial support fields", () => {
    const draft = setIdentity(createBlankDraft(NOW));
    draft.accounts = [
      {
        ...newAccountDraft("a_rdsp"),
        type: "RDSP",
        name: "RDSP",
        startBalance: "10000",
        contributionAmount: "100",
        annualReturn: "5",
        startingContributionBasis: "6000",
        annualGrantAmount: "1200",
        annualBondAmount: "600",
      },
    ];
    const person = draft.household.persons[0]!;
    person.cppDisabilityAmount = "1200";
    person.cppDisabilityStartAge = "55";
    person.cppDisabilityUnit = "Monthly";
    draft.provincialDisabilitySupports = [
      {
        ...newProvincialSupportDraft("s_1"),
        name: "ODSP",
        benefitAmount: "1200",
      },
    ];

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual([]);
    const scenario = evaluation.scenario;
    expect(scenario?.accounts[0]).toMatchObject({
      type: "RDSP",
      startingContributionBasis: 6000,
      annualGrantAmount: 1200,
      annualBondAmount: 600,
    });
    expect(scenario?.household.persons[0]?.cppDisability).toEqual({
      benefitAmount: 1200,
      benefitUnit: "Monthly",
      startAge: 55,
    });
    expect(scenario?.provincialDisabilitySupports[0]).toMatchObject({
      id: "s_1",
      owner: "person_1",
      name: "ODSP",
      benefitAmount: 1200,
      benefitUnit: "Monthly",
      startAge: 65,
      endAge: 95,
      indexingShare: 0,
    });
    if (!scenario) throw new Error("draft did not produce a scenario");
    const roundTripped = draftFromScenario(scenario);
    expect(evaluateDraft(roundTripped).scenario).toEqual(scenario);
  });

  it("round-trips a plan name and tagline through the draft", () => {
    const scenario = {
      ...SAMPLE_SCENARIOS[0]!.scenario,
      name: "My plan",
      tagline: "Retire at 62 and keep the cottage",
    };
    const draft = draftFromScenario(scenario);
    expect(draft.name).toBe("My plan");
    expect(draft.tagline).toBe("Retire at 62 and keep the cottage");

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual([]);
    expect(evaluation.scenario?.name).toBe("My plan");
    expect(evaluation.scenario?.tagline).toBe(
      "Retire at 62 and keep the cottage",
    );
  });
});

describe("one-off expenses in the draft", () => {
  it("round-trips a labelled retirement expense", () => {
    const sample = SAMPLE_SCENARIOS[0]!.scenario;
    const scenario = {
      ...sample,
      oneOffExpenses: [
        { id: "x_1", date: "2040-06-15", amount: 12_000, label: "Roof" },
      ],
    };
    const draft = draftFromScenario(scenario);
    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual([]);
    expect(evaluation.scenario?.oneOffExpenses).toEqual(
      scenario.oneOffExpenses,
    );
  });
});

describe("input unit conversion", () => {
  it("annualizes monthly income and converts back without drift", () => {
    expect(incomeAnnualValue("1000", "Monthly")).toBe(12_000);
    expect(incomeAnnualValue("12000", "Annual")).toBe(12_000);
    expect(convertIncomeUnitText("1000", "Monthly", "Annual")).toBe(
      "12000",
    );
    expect(convertIncomeUnitText("12000", "Annual", "Monthly")).toBe(
      "1000",
    );
  });

  it("preserves annual salary across pay frequencies", () => {
    expect(salaryAnnualValue("2000", "BiWeekly")).toBe(52_000);
    expect(
      Number(convertSalaryFrequencyText("2000", "BiWeekly", "Monthly")),
    ).toBe(4_333.33);
    expect(convertSalaryFrequencyText("100", "Annual", "BiWeekly")).toBe(
      "3.85",
    );
  });

  it("rounds converted money inputs to cents", () => {
    expect(convertIncomeUnitText("50", "Annual", "Monthly")).toBe("4.17");
    expect(convertIncomeUnitText("4.22", "Monthly", "Annual")).toBe(
      "50.64",
    );
    expect(moneyInputText(323.076_923)).toBe("323.08");
    expect(percentInputText(0.107_142_857)).toBe("10.7143");
  });

  it("converts a loan term between years and months", () => {
    expect(convertLoanTermText("25", "Years", "Months")).toBe("300");
    expect(convertLoanTermText("300", "Months", "Years")).toBe("25");
    expect(convertLoanTermText("18", "Months", "Years")).toBe("1.5");
    expect(convertLoanTermText("25.5", "Years", "Months")).toBe("306");
    expect(convertLoanTermText("", "Years", "Months")).toBe("");
    expect(convertLoanTermText("abc", "Years", "Months")).toBe("abc");
  });
});

describe("form draft evaluation", () => {
  it("round-trips raw input units without annualizing the draft", () => {
    const draft = setIdentity(createBlankDraft(NOW));
    const person = draft.household.persons[0];
    if (!person) throw new Error("missing person");
    person.cppBaseAt65 = "1000";
    person.cppUnit = "Monthly";
    person.oasBaseAt65 = "500";
    person.oasUnit = "Monthly";
    draft.assumptions.desiredAfterTaxIncome = "2000";
    draft.assumptions.desiredIncomeUnit = "Monthly";
    draft.accounts = [
      {
        ...newAccountDraft("a_dc"),
        type: "DC",
        name: "Workplace DC",
        startBalance: "1000",
        annualReturn: "5",
        pensionableEarnings: "2000",
        salaryFrequency: "BiWeekly",
        conversion: "LIF",
      },
    ];
    draft.debts.topUpAmount = "100";
    draft.debts.topUpFrequency = "BiWeekly";

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual([]);
    const scenario = evaluation.scenario;
    if (!scenario) throw new Error("missing scenario");

    expect(scenario.household.persons[0]?.cpp).toEqual({
      baseAt65: 1000,
      unit: "Monthly",
      startAge: 65,
    });
    expect(scenario.assumptions).toMatchObject({
      desiredAfterTaxIncome: 2000,
      desiredIncomeUnit: "Monthly",
    });
    expect(scenario.accounts[0]).toMatchObject({
      pensionableEarnings: 2000,
      salaryFrequency: "BiWeekly",
    });
    expect(scenario.debts).toMatchObject({
      topUpAmount: 100,
      topUpFrequency: "BiWeekly",
    });

    const roundTrip = draftFromScenario(scenario);
    expect(roundTrip.household.persons[0]).toMatchObject({
      cppBaseAt65: "1000",
      cppUnit: "Monthly",
      oasBaseAt65: "500",
      oasUnit: "Monthly",
    });
    expect(roundTrip.assumptions).toMatchObject({
      desiredAfterTaxIncome: "2000",
      desiredIncomeUnit: "Monthly",
    });
    expect(roundTrip.accounts[0]).toMatchObject({
      pensionableEarnings: "2000",
      salaryFrequency: "BiWeekly",
    });
    expect(roundTrip.debts).toMatchObject({
      topUpAmount: "100",
      topUpFrequency: "BiWeekly",
    });
  });

  it("stores the rounded raw salary without a derived annual value", () => {
    const draft = setIdentity(createBlankDraft(NOW));
    draft.accounts = [
      {
        ...newAccountDraft("a_dc"),
        type: "DC",
        name: "Workplace DC",
        startBalance: "0",
        annualReturn: "0",
        pensionableEarnings: "4307.69",
        salaryFrequency: "BiWeekly",
        conversion: "LIF",
      },
    ];

    const scenario = evaluateDraft(draft).scenario;
    if (!scenario) throw new Error("missing scenario");
    const account = scenario.accounts[0];
    if (!account || account.type !== "DC") {
      throw new Error("missing DC account");
    }

    expect(account.pensionableEarnings).toBe(4_307.69);
    expect(account.salaryFrequency).toBe("BiWeekly");
    expect(account).not.toHaveProperty("annualSalary");
    expect(scenario).not.toHaveProperty("roundingNote");
    expect(draftFromScenario(scenario).accounts[0]?.pensionableEarnings).toBe(
      "4307.69",
    );
  });

  it("round-trips a retirement allocation", () => {
    const draft = setIdentity(createBlankDraft(NOW));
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

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual([]);
    const scenario = evaluation.scenario;
    if (!scenario) throw new Error("missing scenario");
    expect(scenario.accounts[0]).toMatchObject({
      retirementAllocation: {
        share: 0.4,
        annualReturn: 0.03,
        vehicle: "Bond",
      },
    });

    const roundTrip = draftFromScenario(scenario);
    expect(roundTrip.accounts[0]).toMatchObject({
      retirementAllocationShare: "40",
      retirementAllocationReturn: "3",
      retirementAllocationVehicle: "Bond",
    });
  });

  it("omits a retirement allocation on projection-only accounts", () => {
    for (const type of ["FHSA", "Non-Registered"] as const) {
      const draft = setIdentity(createBlankDraft(NOW));
      draft.accounts = [
        {
          ...newAccountDraft("a_1"),
          type,
          name: type,
          startBalance: "1000",
          annualReturn: "5",
          retirementAllocationShare: "40",
          retirementAllocationReturn: "3",
        },
      ];

      const evaluation = evaluateDraft(draft);
      expect(evaluation.errors, type).toEqual([]);
      expect(evaluation.scenario?.accounts[0], type).not.toHaveProperty(
        "retirementAllocation",
      );
    }
  });

  it("omits a retirement allocation from a non-retirement TFSA", () => {
    const draft = setIdentity(createBlankDraft(NOW));
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "TFSA",
        name: "TFSA",
        startBalance: "1000",
        annualReturn: "5",
        retirement: false,
        retirementAllocationShare: "40",
        retirementAllocationReturn: "3",
      },
    ];

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual([]);
    expect(evaluation.scenario?.accounts[0]).not.toHaveProperty(
      "retirementAllocation",
    );
  });

  it("requires both legs when an allocation is present", () => {
    const draft = setIdentity(createBlankDraft(NOW));
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "RRSP",
        name: "RRSP",
        startBalance: "1000",
        annualReturn: "5",
        retirementAllocationShare: "40",
      },
    ];

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors.map((error) => error.path)).toContain(
      "accounts.0.retirementAllocation.annualReturn",
    );
    expect(
      evaluation.errors.find(
        (error) =>
          error.path ===
          "accounts.0.retirementAllocation.annualReturn",
      )?.message,
    ).toContain("Return after the switch");
  });

  it("derives the blended return for the form preview", () => {
    const account = {
      ...newAccountDraft("a_1"),
      type: "RRSP" as const,
      annualReturn: "6.5",
      retirementAllocationShare: "40",
      retirementAllocationReturn: "3",
    };
    const preview = retirementAllocationPreview(account);
    expect(preview?.share).toBeCloseTo(0.4, 12);
    expect(preview?.annualReturn).toBeCloseTo(0.03, 12);
    expect(preview?.blended).toBeCloseTo(0.051, 12);

    expect(
      retirementAllocationPreview({
        ...account,
        type: "TFSA",
        retirement: false,
      }),
    ).toBeNull();
    expect(
      retirementAllocationPreview({ ...account, type: "FHSA" }),
    ).toBeNull();
  });

  it("keeps a short sample description as the tagline", () => {
    expect(clampTagline("  A short sample description.  ")).toBe(
      "A short sample description.",
    );
  });

  it("clamps a long sample description at a word boundary", () => {
    const description =
      "A high-rate card, a car loan, and a mortgage. Avalanche clears the card and car first; toggle the mortgage to see the freed payment change the retirement balance.";
    const tagline = clampTagline(description);

    expect(tagline.length).toBeLessThanOrEqual(160);
    expect(tagline.endsWith("…")).toBe(true);
    expect(tagline.endsWith(" …")).toBe(false);
    expect(
      description.startsWith(tagline.slice(0, -1).trimEnd()),
    ).toBe(true);
  });

  it("clamps a long description without spaces", () => {
    const tagline = clampTagline("x".repeat(200));
    expect(tagline.length).toBeLessThanOrEqual(160);
    expect(tagline.endsWith("…")).toBe(true);
  });

  it("reports the missing identity fields on a blank draft", () => {
    const evaluation = evaluateDraft(createBlankDraft(NOW));
    const paths = evaluation.errors.map((error) => error.path);

    expect(paths).toContain("household.persons.0.birthDate");
    expect(paths).toContain("household.province");
    expect(paths).toContain("household.persons.0.lifJurisdiction");
    expect(evaluation.scenario).toBeNull();
  });

  it("prefills the 2026 benefit maximums in annual units", () => {
    const draft = createBlankDraft(NOW);
    const person = draft.household.persons[0]!;

    expect(person.cppBaseAt65).toBe("18091.8");
    expect(person.cppUnit).toBe("Annual");
    expect(person.oasBaseAt65).toBe("9150");
    expect(person.oasUnit).toBe("Annual");
  });

  it("rejects out-of-range benefit start ages with a localized message", () => {
    const draft = setIdentity(createBlankDraft(NOW));
    const person = draft.household.persons[0]!;
    person.cppStartAge = "59";
    person.oasStartAge = "71";

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "household.persons.0.cpp.startAge",
          message: "CPP/QPP start age: must be at least 60.",
        }),
        expect.objectContaining({
          path: "household.persons.0.oas.startAge",
          message: "OAS start age: must be at most 70.",
        }),
      ]),
    );
    expect(evaluation.scenario).toBeNull();
  });

  it("requires an explicit account type", () => {
    const draft = createBlankDraft(NOW);
    setIdentity(draft);
    draft.accounts = [newAccountDraft("a_1")];

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual(
      expect.arrayContaining([
        { path: "accounts.0.type", message: "Choose an account type." },
      ]),
    );
  });

  it("requires a DC conversion target", () => {
    const draft = createBlankDraft(NOW);
    setIdentity(draft);
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        salaryFrequency: "Annual",
        name: "Workplace DC",
        startBalance: "1000",
        annualReturn: "5",
        employerContributionAmount: "100",
      },
    ];

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual(
      expect.arrayContaining([
        {
          path: "accounts.0.conversion",
          message: "Choose how the DC pension converts at retirement.",
        },
      ]),
    );
  });

  it("maps DC employer contributions and conversion to the scenario", () => {
    const draft = createBlankDraft(NOW);
    setIdentity(draft);
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        salaryFrequency: "Annual",
        name: "Workplace DC",
        startBalance: "1000",
        annualReturn: "5",
        contributionAmount: "100",
        contributionFrequency: "Monthly",
        employerContributionAmount: "50",
        conversion: "RRSP",
      },
    ];

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual([]);
    expect(evaluation.scenario?.accounts[0]).toMatchObject({
      type: "DC",
      salaryFrequency: "Annual",
      employerContributionAmount: 50,
      conversion: "RRSP",
    });
  });

  it("omits contribution fields from ineligible account candidates", () => {
    const draft = createBlankDraft(NOW);
    setIdentity(draft);
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "LIRA",
        name: "Locked pension",
        startBalance: "1000",
        annualReturn: "5",
        contributionAmount: "500",
        contributionFrequency: "BiWeekly",
      },
    ];

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual([]);
    expect(evaluation.scenario?.accounts[0]).not.toHaveProperty(
      "contributionAmount",
    );
    expect(evaluation.scenario?.accounts[0]).not.toHaveProperty(
      "contributionFrequency",
    );
  });

  it("maps DC percentage bases and retains inactive dollar values", () => {
    const draft = createBlankDraft(NOW);
    setIdentity(draft);
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        salaryFrequency: "Annual",
        name: "Workplace DC",
        startBalance: "1000",
        annualReturn: "5",
        contributionAmount: "999",
        contributionFrequency: "Monthly",
        employerContributionAmount: "888",
        pensionableEarnings: "112000",
        contributionBasis: "Percent",
        employeeContributionPercent: "7.5",
        employerContributionPercent: "6",
        employerCapBasis: "Percent",
        employerAnnualCapPercent: "5",
        conversion: "LIF",
      },
    ];

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual([]);
    expect(evaluation.scenario?.accounts[0]).toMatchObject({
      type: "DC",
      salaryFrequency: "Annual",
      contributionAmount: 999,
      contributionFrequency: "Monthly",
      employerContributionAmount: 888,
      pensionableEarnings: 112_000,
      contributionBasis: "Percent",
      employeeContributionPercent: 0.075,
      employerContributionPercent: 0.06,
      employerCapBasis: "Percent",
      employerAnnualCapPercent: 0.05,
    });
  });

  it("distinguishes a blank employer cap from an explicit zero", () => {
    const draft = createBlankDraft(NOW);
    setIdentity(draft);
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        salaryFrequency: "Annual",
        name: "Workplace DC",
        startBalance: "1000",
        annualReturn: "5",
        contributionAmount: "100",
        contributionFrequency: "Monthly",
        conversion: "LIF",
        employerAnnualCap: "",
      },
    ];

    const blank = evaluateDraft(draft);
    expect(blank.errors).toEqual([]);
    expect(blank.scenario?.accounts[0]).not.toHaveProperty(
      "employerAnnualCap",
    );

    draft.accounts[0]!.employerAnnualCap = "0";
    const zero = evaluateDraft(draft);
    expect(zero.errors).toEqual([]);
    expect(zero.scenario?.accounts[0]).toMatchObject({
      employerAnnualCap: 0,
    });
  });

  it("reports a percentage contribution without annual salary", () => {
    const draft = createBlankDraft(NOW);
    setIdentity(draft);
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        salaryFrequency: "Annual",
        name: "Workplace DC",
        startBalance: "1000",
        annualReturn: "5",
        contributionBasis: "Percent",
        employeeContributionPercent: "5",
        conversion: "LIF",
      },
    ];

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual(
      expect.arrayContaining([
        {
          path: "accounts.0.pensionableEarnings",
          message: "Percentage contributions need annual salary.",
          code: "dcPercentWithoutEarnings",
        },
      ]),
    );
  });

  it("derives DC preview amounts from the draft", () => {
    const account = {
      ...newAccountDraft("a_1"),
      type: "DC" as const,
      name: "Workplace DC",
      startBalance: "1000",
      annualReturn: "5",
      pensionableEarnings: "112000",
      contributionBasis: "Percent" as const,
      employeeContributionPercent: "7.5",
      employerContributionPercent: "6",
      employerCapBasis: "Percent" as const,
      employerAnnualCapPercent: "5",
      conversion: "LIF" as const,
    };

    const preview = dcContributionPreview(account);
    expect(preview?.employeeMonthly).toBeCloseTo(700, 9);
    expect(preview?.employerMonthly).toBeCloseTo(560, 9);
    expect(preview?.employerAnnualCap).toBeCloseTo(5_600, 9);
  });

  it("treats blank contributions as zero but requires a balance", () => {
    const draft = createBlankDraft(NOW);
    setIdentity(draft);
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "RRSP",
        name: "RRSP",
        startBalance: "100000",
        annualReturn: "6.5",
        contributionAmount: "",
        contributionFrequency: "Monthly",
      },
    ];

    const valid = evaluateDraft(draft);
    expect(valid.errors).toEqual([]);
    expect(valid.scenario?.accounts[0]).toMatchObject({
      contributionAmount: 0,
      annualReturn: 0.065,
    });

    draft.accounts[0]!.startBalance = "";
    const invalid = evaluateDraft(draft);
    expect(invalid.errors.map((error) => error.path)).toContain(
      "accounts.0.startBalance",
    );
  });

  it("keeps a TFSA retirement flag and drops it from registered types", () => {
    const draft = createBlankDraft(NOW);
    setIdentity(draft);
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "TFSA",
        name: "TFSA",
        startBalance: "1000",
        annualReturn: "5",
        retirement: false,
      },
    ];

    const tfsa = evaluateDraft(draft);
    expect(tfsa.scenario?.accounts[0]).toMatchObject({
      type: "TFSA",
      retirement: false,
    });

    draft.accounts[0]!.type = "RRSP";
    const rrsp = evaluateDraft(draft);
    expect(rrsp.scenario?.accounts[0]).not.toHaveProperty("retirement");
  });

  it("maps an RRSP contributor only when it differs from the owner", () => {
    const draft = createBlankDraft(NOW);
    setIdentity(draft);
    draft.household.persons.push({
      ...newPersonDraft("person_2"),
      birthDate: "1975-01-01",
      lifJurisdiction: "ON",
    });
    draft.household.survivor = {
      spendingPercent: "70",
      cppSurvivorPercent: "0",
    };
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "RRSP",
        name: "Spousal RRSP",
        startBalance: "1000",
        annualReturn: "5",
        contributor: "person_2",
      },
    ];

    const spousal = evaluateDraft(draft);
    expect(spousal.errors).toEqual([]);
    expect(spousal.scenario?.accounts[0]).toMatchObject({
      type: "RRSP",
      owner: "person_1",
      contributor: "person_2",
    });

    draft.accounts[0]!.contributor = "person_1";
    const personal = evaluateDraft(draft);
    expect(personal.scenario?.accounts[0]).not.toHaveProperty(
      "contributor",
    );
  });

  it("parses a stored draft and rejects a malformed one", () => {
    const draft = createBlankDraft(NOW);
    expect(parsePlanDraft(draft)).toEqual({ ok: true, draft });
    expect(parsePlanDraft({ draftVersion: 1 }).ok).toBe(false);
  });

  it("keeps a blank draft as one person", () => {
    const draft = createBlankDraft(NOW);
    expect(draft.draftVersion).toBe(3);
    expect(draft.household.persons).toHaveLength(1);
    expect(draft.household.persons[0]?.id).toBe("person_1");
    expect(draft.household.pensionSplit.enabled).toBe(false);
    setIdentity(draft);
    expect(evaluateDraft(draft).scenario?.household.pensionSplit).toBeNull();
  });

  it("round-trips a two-person sample and its pension split", () => {
    const sample = SAMPLE_SCENARIOS.find(
      (entry) => entry.id === "couple-retiring-together",
    );
    expect(sample).toBeDefined();
    if (!sample) return;

    const draft = draftFromScenario(sample.scenario);
    expect(draft.household.persons).toHaveLength(2);
    expect(draft.household.pensionSplit.enabled).toBe(true);
    expect(draft.household.persons[1]?.id).toBe("person_2");
    expect(draft.household.survivor).toEqual({
      spendingPercent: "70",
      cppSurvivorPercent: "60",
    });

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual([]);
    expect(evaluation.scenario).toEqual(sample.scenario);
  });

  it("migrates a version 1 draft to one person with owners", () => {
    const legacy = {
      draftVersion: 1,
      schemaVersion: 6,
      updatedAt: NOW,
      name: "Legacy plan",
      tagline: "",
      identity: {
        birthDate: "1978-05-15",
        province: "ON",
        lifJurisdiction: "ON",
        planStartAge: "65",
        planEndAge: "95",
        rrspConversionAge: "71",
        liraConversionAge: "71",
        liraUnlockPercent: "0",
      },
      assumptions: {
        inflationRate: "2.1",
        horizonLength: "25",
        horizonUnit: "Years",
        desiredAfterTaxIncome: "0",
        cppBaseAt65: "12000",
        cppStartAge: "65",
        oasBaseAt65: "8000",
        oasStartAge: "65",
      },
      accounts: [
        {
          id: "a_1",
          type: "RRSP",
          name: "RRSP",
          vehicle: "",
          startBalance: "1000",
          contributionAmount: "0",
          contributionFrequency: "Monthly",
          annualReturn: "5",
          retirement: false,
        },
      ],
      debts: {
        loans: [],
        strategy: "Avalanche",
        topUpAmount: "0",
        topUpFrequency: "Monthly",
        rollover: {
          enabled: false,
          account: "Proportional",
          vehicle: "Any",
        },
        lumpSums: [],
      },
      pensions: [],
      events: [],
      oneOffExpenses: [],
      transfers: [],
      homePurchases: [],
    };

    const parsed = parsePlanDraft(legacy);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.draft.draftVersion).toBe(3);
    expect(parsed.draft.household.persons).toHaveLength(1);
    expect(parsed.draft.household.persons[0]?.cppBaseAt65).toBe("12000");
    expect(parsed.draft.accounts[0]?.owner).toBe("person_1");
    expect(parsed.draft.household.pensionSplit.enabled).toBe(false);
    expect(parsed.draft.household.survivor).toBeNull();
  });

  it("migrates a version 2 draft to per-payment fields and monthly income", () => {
    const legacy = {
      ...createBlankDraft(NOW),
      draftVersion: 2,
      accounts: [
        {
          id: "a_1",
          owner: "person_1",
          contributor: "",
          type: "RRSP",
          name: "RRSP",
          vehicle: "",
          startBalance: "1000",
          monthlyContribution: "250",
          employerMonthlyContribution: "",
          pensionableEarnings: "",
          contributionBasis: "Dollars",
          employeeContributionPercent: "",
          employerContributionPercent: "",
          employerCapBasis: "Dollars",
          employerAnnualCap: "",
          employerAnnualCapPercent: "",
          annualReturn: "5",
          retirement: false,
          openedOn: "",
          conversion: "",
        },
      ],
      debts: {
        loans: [
          {
            id: "l_1",
            name: "Loan",
            balance: "1000",
            minPayment: "100",
            rate: "5",
            recycleFreedPayment: true,
          },
        ],
        strategy: "Avalanche",
        topUpAmount: "0",
        topUpFrequency: "Monthly",
        rollover: {
          enabled: false,
          account: "Proportional",
          vehicle: "Any",
        },
        lumpSums: [],
      },
      household: {
        ...createBlankDraft(NOW).household,
        province: "ON",
        persons: [
          {
            id: "person_1",
            birthDate: "1970-06-15",
            lifJurisdiction: "ON",
            planStartAge: "65",
            planEndAge: "95",
            rrspConversionAge: "71",
            liraConversionAge: "71",
            liraUnlockPercent: "0",
            cppBaseAt65: "12000",
            cppStartAge: "65",
            oasBaseAt65: "6000",
            oasStartAge: "65",
          },
        ],
      },
      assumptions: {
        inflationRate: "2.1",
        horizonLength: "25",
        horizonUnit: "Years",
        desiredAfterTaxIncome: "24000",
        desiredIncomeUnit: "Annual",
      },
      pensions: [
        {
          id: "p_1",
          owner: "person_1",
          name: "Pension",
          startAge: "65",
          benefitAmount: "12000",
          pensionUnit: "Annual",
          bridgeTo65: "0",
          indexingShare: "100",
          survivorPercent: "100",
        },
      ],
    };

    const parsed = parsePlanDraft(legacy);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;

    expect(parsed.draft.draftVersion).toBe(3);
    expect(parsed.draft.accounts[0]).toMatchObject({
      contributionAmount: "250",
      contributionFrequency: "Monthly",
      salaryFrequency: "Annual",
    });
    expect(parsed.draft.debts.loans[0]).toMatchObject({
      paymentMode: "Payment",
      paymentAmount: "100",
      paymentFrequency: "Monthly",
    });
    expect(parsed.draft.household.persons[0]).toMatchObject({
      cppBaseAt65: "12000",
      cppUnit: "Annual",
      oasBaseAt65: "6000",
      oasUnit: "Annual",
    });
    expect(parsed.draft.pensions[0]).toMatchObject({
      benefitAmount: "12000",
      bridgeTo65: "0",
      pensionUnit: "Annual",
    });
    expect(parsed.draft.assumptions).toMatchObject({
      desiredAfterTaxIncome: "24000",
      desiredIncomeUnit: "Annual",
    });

    const evaluation = evaluateDraft(parsed.draft);
    expect(evaluation.errors).toEqual([]);
    expect(evaluation.scenario?.accounts[0]).toMatchObject({
      contributionAmount: 250,
      contributionFrequency: "Monthly",
    });
    expect(evaluation.scenario?.debts.loans[0]?.paymentMode).toBe("Payment");
    const loan = evaluation.scenario?.debts.loans[0];
    expect(
      loan?.paymentMode === "Payment" ? loan.paymentAmount : null,
    ).toBe(100);
    expect(
      evaluation.scenario?.household.persons[0]?.cpp.baseAt65,
    ).toBe(12000);
    expect(evaluation.scenario?.pensions[0]?.benefitAmount).toBe(12000);
    expect(
      evaluation.scenario?.assumptions.desiredAfterTaxIncome,
    ).toBe(24000);
  });

  it("round-trips a term loan without storing the derived payment", () => {
    const draft = setIdentity(createBlankDraft(NOW));
    draft.debts.loans.push({
      ...newLoanDraft("l_1"),
      name: "Mortgage",
      balance: "500000",
      paymentMode: "Term",
      amortizationTerm: "25",
      termUnit: "Years",
      paymentFrequency: "Monthly",
      rate: "5",
    });

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual([]);
    const loan = evaluation.scenario?.debts.loans[0];
    expect(loan?.paymentMode).toBe("Term");
    if (loan?.paymentMode === "Term") {
      expect(loan.amortizationTerm).toBe(25);
      expect(loan.termUnit).toBe("Years");
      expect(loan).not.toHaveProperty("paymentAmount");
    }

    const roundTripped = draftFromScenario(evaluation.scenario!);
    expect(roundTripped.debts.loans[0]).toMatchObject({
      paymentMode: "Term",
      amortizationTerm: "25",
      termUnit: "Years",
      paymentAmount: "",
    });
  });

  it("clears stale contributions on ineligible account types", () => {
    const draft = setIdentity(createBlankDraft(NOW));
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "LIRA",
        name: "Locked pension",
        startBalance: "1000",
        annualReturn: "5",
        contributionAmount: "500",
        contributionFrequency: "BiWeekly",
      },
    ];

    const parsed = parsePlanDraft(JSON.parse(JSON.stringify(draft)));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.draft.accounts[0]).toMatchObject({
        contributionAmount: "0",
        contributionFrequency: "Monthly",
      });
    }
  });

  it("loads a pre-home draft without the new fields", () => {
    const current = createBlankDraft(NOW);
    const legacy = {
      ...current,
      schemaVersion: 2,
      accounts: [
        {
          id: "a_1",
          owner: "person_1",
          type: "RRSP",
          name: "RRSP",
          vehicle: "",
          startBalance: "1000",
          contributionAmount: "0",
          contributionFrequency: "Monthly",
          annualReturn: "5",
          retirement: false,
        },
      ],
    } as Record<string, unknown>;
    delete legacy["transfers"];
    delete legacy["homePurchases"];

    const parsed = parsePlanDraft(legacy);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.draft.schemaVersion).toBe(8);
      expect(parsed.draft.transfers).toEqual([]);
      expect(parsed.draft.oneOffExpenses).toEqual([]);
      expect(parsed.draft.homePurchases).toEqual([]);
      expect(parsed.draft.accounts[0]?.openedOn).toBe("");
      expect(parsed.draft.accounts[0]?.employerContributionAmount).toBe("");
      expect(parsed.draft.accounts[0]?.conversion).toBe("");
      expect(parsed.draft.accounts[0]?.contributor).toBe("");
      expect(parsed.draft.accounts[0]?.startingContributionBasis).toBe("");
      expect(parsed.draft.accounts[0]?.annualGrantAmount).toBe("");
      expect(parsed.draft.accounts[0]?.annualBondAmount).toBe("");
      expect(parsed.draft.provincialDisabilitySupports).toEqual([]);
      expect(
        parsed.draft.household.persons[0]?.cppDisabilityAmount,
      ).toBe("");
    }
  });

  it("round-trips the loan recycling flag and defaults it on", () => {
    const draft = setIdentity(createBlankDraft(NOW));
    draft.debts.loans.push({
      ...newLoanDraft("l_1"),
      name: "Card",
      balance: "1000",
      paymentMode: "Payment",
      paymentAmount: "100",
      paymentFrequency: "Monthly",
      rate: "10",
      recycleFreedPayment: false,
    });

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual([]);
    expect(
      evaluation.scenario?.debts.loans[0]?.recycleFreedPayment,
    ).toBe(false);

    const roundTripped = draftFromScenario(evaluation.scenario!);
    expect(roundTripped.debts.loans[0]?.recycleFreedPayment).toBe(false);

    const legacy = JSON.parse(JSON.stringify(draft)) as Record<string, unknown>;
    const legacyDebts = legacy["debts"] as Record<string, unknown>;
    const legacyLoan = (legacyDebts["loans"] as Record<string, unknown>[])[0];
    if (!legacyLoan) throw new Error("missing loan");
    delete legacyLoan["recycleFreedPayment"];

    const parsed = parsePlanDraft(legacy);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.draft.debts.loans[0]?.recycleFreedPayment).toBe(true);
    }
  });
});

describe("draft referential cleanup", () => {
  it("removes events and resets rollover when an account is deleted", () => {
    const draft = createBlankDraft(NOW);
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "RRSP",
        name: "RRSP",
        startBalance: "1000",
        annualReturn: "5",
      },
    ];
    draft.events = [newEventDraft("e_1", "a_1")];
    draft.debts.rollover.account = "a_1";

    const result = removeAccountFromDraft(draft, "a_1");
    expect(result.removedEvents).toBe(1);
    expect(result.rolloverReset).toBe(true);
    expect(result.draft.events).toEqual([]);
    expect(result.draft.debts.rollover.account).toBe("Proportional");
  });

  it("clears lump-sum targets when a loan is deleted", () => {
    const draft = createBlankDraft(NOW);
    draft.debts.loans = [newLoanDraft("l_1")];
    draft.debts.lumpSums = [
      { id: "dl_1", date: "2027-03-01", amount: "5000", target: "l_1" },
    ];

    const next = removeLoanFromDraft(draft, "l_1");
    expect(next.debts.loans).toEqual([]);
    expect(next.debts.lumpSums[0]?.target).toBeNull();
  });
});
