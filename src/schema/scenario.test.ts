import { describe, expect, it } from "vitest";

import { entersDrawdown } from "../model/inclusion";
import { createEmptyScenario } from "./defaults";
import { migrate, ScenarioMigrationError } from "./migrate";
import { provincialSupport } from "../../test/fixtures/scenarios";
import {
  accountAllowsContributions,
  accountSchema,
  scenarioSchema,
  validateScenario,
  type Account,
  type AccountType,
  type Scenario,
} from "./scenario";

function baseScenario(): Scenario {
  return createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1978-05-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
}

function person(scenario: Scenario) {
  const entry = scenario.household.persons[0];
  if (!entry) throw new Error("scenario has no person");
  return entry;
}

function account(overrides: Record<string, unknown>): Account {
  const base: Record<string, unknown> = {
    id: "a_1",
    owner: "person_1",
    name: "Portfolio",
    vehicle: "VEQT",
    startBalance: 250000,
    contributionAmount: 500,
    contributionFrequency: "Monthly",
    annualReturn: 0.07,
    type: "RRSP",
    ...overrides,
  };
  if (base["type"] === "DC") {
    base["employerContributionAmount"] ??= 0;
    base["conversion"] ??= "LIF";
  }
  if (!accountAllowsContributions(base["type"] as AccountType)) {
    delete base["contributionAmount"];
    delete base["contributionFrequency"];
  }
  return accountSchema.parse(base);
}

describe("scenario schema", () => {
  it("parses a canonical empty scenario", () => {
    const scenario = scenarioSchema.parse(baseScenario());
    expect(scenario.schemaVersion).toBe(8);
    expect(scenario.accounts).toEqual([]);
    expect(scenario.debts.rollover).toEqual({
      enabled: false,
      account: "Proportional",
      vehicle: "Any",
    });
  });

  it("prefills the 2026 benefit maximums on a new scenario", () => {
    const entry = person(baseScenario());
    expect(entry.cpp).toMatchObject({
      baseAt65: 18091.8,
      unit: "Annual",
      startAge: 65,
    });
    expect(entry.oas).toMatchObject({
      baseAt65: 9150,
      unit: "Annual",
      startAge: 65,
    });
  });

  it("preserves an optional plan name and tagline", () => {
    const scenario = scenarioSchema.parse({
      ...baseScenario(),
      name: "  Cottage plan  ",
      tagline: "  Retire at 62 and keep the lake  ",
    });
    expect(scenario.name).toBe("Cottage plan");
    expect(scenario.tagline).toBe("Retire at 62 and keep the lake");
  });

  it("rejects a plan name longer than 80 characters", () => {
    expect(() =>
      scenarioSchema.parse({ ...baseScenario(), name: "x".repeat(81) }),
    ).toThrow();
  });

  it("defaults a TFSA to retirement intent true", () => {
    const parsed = account({ type: "TFSA" });
    expect(parsed.type).toBe("TFSA");
    expect(parsed).toHaveProperty("retirement", true);
  });

  it("accepts regular contributions only on eligible account types", () => {
    const base = {
      id: "a_1",
      owner: "person_1",
      name: "Account",
      startBalance: 1000,
      contributionAmount: 100,
      contributionFrequency: "Monthly",
      annualReturn: 0.05,
    };
    for (const type of [
      "RRSP",
      "TFSA",
      "FHSA",
      "Non-Registered",
    ]) {
      expect(
        accountSchema.safeParse({ ...base, type }).success,
        type,
      ).toBe(true);
    }
    expect(
      accountSchema.safeParse({
        ...base,
        type: "DC",
        employerContributionAmount: 0,
        conversion: "LIF",
      }).success,
    ).toBe(true);
    for (const type of ["RRIF", "LIRA", "LIF"]) {
      expect(
        accountSchema.safeParse({ ...base, type }).success,
        type,
      ).toBe(false);
    }
  });

  it("accepts a retirement allocation on drawdown account types", () => {
    for (const type of ["RRSP", "RRIF", "LIRA", "LIF", "DC", "TFSA"]) {
      const parsed = account({
        type,
        retirementAllocation: {
          share: 0.6,
          annualReturn: 0.03,
          vehicle: "Bond",
        },
      });
      expect(parsed, type).toMatchObject({
        retirementAllocation: {
          share: 0.6,
          annualReturn: 0.03,
          vehicle: "Bond",
        },
      });
    }
  });

  it("rejects a retirement allocation on account types that do not accept one", () => {
    for (const type of ["FHSA", "Non-Registered"]) {
      expect(() =>
        account({
          type,
          retirementAllocation: { share: 0.6, annualReturn: 0.03 },
        }),
        type,
      ).toThrow();
    }
    expect(() =>
      account({
        type: "RDSP",
        retirementAllocation: { share: 0.6, annualReturn: 0.03 },
      }),
    ).toThrow();
  });

  it("validates the retirement allocation share and return", () => {
    expect(() =>
      account({
        retirementAllocation: { share: 1.2, annualReturn: 0.03 },
      }),
    ).toThrow();
    expect(() =>
      account({
        retirementAllocation: { share: -0.1, annualReturn: 0.03 },
      }),
    ).toThrow();
    expect(() =>
      account({
        retirementAllocation: { share: 0.6, annualReturn: -1.2 },
      }),
    ).toThrow();
    expect(() =>
      account({
        retirementAllocation: { share: 0.6 },
      }),
    ).toThrow();
  });

  it("leaves the retirement allocation vehicle optional", () => {
    const parsed = account({
      retirementAllocation: { share: 0.5, annualReturn: 0.03 },
    });
    expect(parsed).toHaveProperty("retirementAllocation.share", 0.5);
    expect(
      (parsed as { retirementAllocation?: { vehicle?: string } })
        .retirementAllocation?.vehicle,
    ).toBeUndefined();
  });

  it("rejects a retirement flag on a registered account", () => {
    const result = accountSchema.safeParse({
      id: "a_1",
      owner: "person_1",
      name: "Personal RRSP",
      type: "RRSP",
      startBalance: 1000,
      contributionAmount: 0,
      contributionFrequency: "Monthly",
      annualReturn: 0.05,
      retirement: true,
    });
    expect(result.success).toBe(false);
  });

  it("accepts a contributor on an RRSP only", () => {
    expect(
      account({ type: "RRSP", contributor: "person_2" }),
    ).toMatchObject({ type: "RRSP", contributor: "person_2" });

    const base = {
      id: "a_1",
      owner: "person_1",
      name: "Account",
      startBalance: 1000,
      contributionAmount: 0,
      contributionFrequency: "Monthly",
      annualReturn: 0.05,
    };
    for (const type of [
      "RRIF",
      "LIRA",
      "LIF",
      "TFSA",
      "FHSA",
      "Non-Registered",
    ]) {
      expect(
        accountSchema.safeParse({ ...base, type, contributor: "person_2" })
          .success,
        type,
      ).toBe(false);
    }
    expect(
      accountSchema.safeParse({
        ...base,
        type: "DC",
        salaryFrequency: "Annual",
        employerContributionAmount: 0,
        conversion: "LIF",
        contributor: "person_2",
      }).success,
    ).toBe(false);
  });

  it("accepts an explicit contributor equal to the owner", () => {
    expect(
      account({ type: "RRSP", contributor: "person_1" }),
    ).toMatchObject({ type: "RRSP", contributor: "person_1" });
  });

  it("accepts independent DC contribution bases and bounds percentages", () => {
    const base = {
      id: "a_1",
      owner: "person_1",
      name: "Workplace DC",
      type: "DC",
      salaryFrequency: "Annual",
      startBalance: 1000,
      contributionAmount: 0,
      contributionFrequency: "Monthly",
      employerContributionAmount: 0,
      annualReturn: 0.05,
      conversion: "LIF",
    };
    const parsed = accountSchema.safeParse({
      ...base,
      pensionableEarnings: 112_000,
      contributionBasis: "Percent",
      employeeContributionPercent: 0.075,
      employerContributionPercent: 0.06,
      employerCapBasis: "Percent",
      employerAnnualCapPercent: 0.05,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data).toMatchObject({
      contributionBasis: "Percent",
      employerCapBasis: "Percent",
    });

    expect(
      accountSchema.safeParse({
        ...base,
        contributionBasis: "Percent",
        employeeContributionPercent: 1.5,
      }).success,
    ).toBe(false);
    expect(
      accountSchema.safeParse({
        ...base,
        employerAnnualCapPercent: -0.01,
      }).success,
    ).toBe(false);
  });

  it("accepts a two-person plan", () => {
    const scenario = baseScenario();
    const person = scenario.household.persons[0]!;
    scenario.household.persons = [
      person,
      { ...person, id: "person_2" },
    ];
    scenario.household.survivor = {
      spendingPercent: 0.7,
      cppSurvivorPercent: 0,
    };
    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.errors).toEqual([]);
      expect(result.warnings.map((warning) => warning.code)).not.toContain(
        "unknownSplitPerson",
      );
    }
  });

  it("checks the partner's plan end and LIRA warnings", () => {
    const scenario = baseScenario();
    const person = scenario.household.persons[0]!;
    scenario.household.persons = [
      person,
      {
        ...person,
        id: "person_2",
        planEndAge: person.planStartAge,
        liraUnlockPercent: 0.5,
      },
    ];
    scenario.household.survivor = {
      spendingPercent: 0.7,
      cppSurvivorPercent: 0,
    };
    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "household.persons.1.planEndAge",
          code: "planEnd",
        }),
        expect.objectContaining({
          path: "household.persons.1.liraUnlockPercent",
          code: "liraUnlockNoAccount",
        }),
      ]),
    );
  });

  it("rejects a two-person plan without survivor settings", () => {
    const scenario = baseScenario();
    const person = scenario.household.persons[0]!;
    scenario.household.persons = [
      person,
      { ...person, id: "person_2" },
    ];
    scenario.household.survivor = null;
    const result = validateScenario(scenario);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]).toMatchObject({
        path: "household.survivor",
        code: "survivorRequired",
      });
    }
  });

  it("warns when survivor settings have no partner", () => {
    const scenario = baseScenario();
    scenario.household.survivor = {
      spendingPercent: 0.7,
      cppSurvivorPercent: 0,
    };
    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.warnings.map((warning) => warning.code)).toContain(
        "survivorWithoutPartner",
      );
    }
  });

  it("asks to review a 100% DB survivor benefit", () => {
    const scenario = baseScenario();
    const person = scenario.household.persons[0]!;
    scenario.household.persons = [
      { ...person, planEndAge: 80 },
      {
        ...person,
        id: "person_2",
        planEndAge: 95,
        cpp: { baseAt65: 9000, unit: "Annual", startAge: 65 },
        oas: { baseAt65: 7000, unit: "Annual", startAge: 65 },
      },
    ];
    scenario.household.survivor = {
      spendingPercent: 0.7,
      cppSurvivorPercent: 0,
    };
    scenario.pensions = [
      {
        id: "p_1",
        owner: "person_1",
        name: "DB pension",
        startAge: 65,
        benefitAmount: 24000,
        benefitUnit: "Annual",
        bridgeTo65: 0,
        indexingShare: 1,
        survivorPercent: 1,
      },
    ];
    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.warnings).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            path: "pensions.0.survivorPercent",
            code: "survivorPercentReview",
          }),
        ]),
      );
    }
  });

  it("rejects pension splitting with an unknown person", () => {
    const scenario = baseScenario();
    scenario.household.pensionSplit = {
      fromPersonId: "person_1",
      toPersonId: "person_9",
      percent: 0.5,
    };
    const result = validateScenario(scenario);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors[0]).toMatchObject({
        path: "household.pensionSplit",
        code: "unknownSplitPerson",
      });
    }
  });

  it("rejects pension splitting to the same person", () => {
    const scenario = baseScenario();
    scenario.household.pensionSplit = {
      fromPersonId: "person_1",
      toPersonId: "person_1",
      percent: 0.5,
    };
    const result = validateScenario(scenario);
    expect(result.ok).toBe(false);
  });

  it("warns when an account or pension owner is unknown", () => {
    const scenario = baseScenario();
    scenario.accounts = [
      { ...account({}), owner: "person_9" },
    ];
    scenario.pensions = [
      {
        id: "p_1",
        owner: "person_9",
        name: "Pension",
        startAge: 65,
        benefitAmount: 1000,
        benefitUnit: "Annual",
        bridgeTo65: 0,
        indexingShare: 0,
        survivorPercent: 1,
      },
    ];
    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    expect(result.warnings.map((warning) => warning.code)).toEqual(
      expect.arrayContaining(["unknownOwner"]),
    );
  });

  it("warns when an account contributor is unknown", () => {
    const scenario = baseScenario();
    scenario.accounts = [
      account({ type: "RRSP", contributor: "person_9" }),
    ];
    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: "accounts.0.contributor",
          code: "unknownContributor",
          params: { id: "person_9" },
        }),
      ]),
    );
  });

  it("requires the legal account type", () => {
    const result = accountSchema.safeParse({
      id: "a_1",
      name: "My retirement money",
      startBalance: 1000,
      contributionAmount: 0,
      contributionFrequency: "Monthly",
      annualReturn: 0.05,
    });
    expect(result.success).toBe(false);
  });

  it("rejects an impossible birthdate", () => {
    const scenario = baseScenario();
    person(scenario).birthDate = "2025-02-29";
    expect(scenarioSchema.safeParse(scenario).success).toBe(false);
  });

  it("accepts plan start ages above 75 up to 109", () => {
    const scenario = baseScenario();
    for (const planStartAge of [76, 95, 96, 109]) {
      person(scenario).planStartAge = planStartAge;
      person(scenario).planEndAge = 110;
      expect(
        scenarioSchema.safeParse(scenario).success,
        `planStartAge ${planStartAge}`,
      ).toBe(true);
    }
  });

  it("rejects a plan start age of 110", () => {
    const scenario = baseScenario();
    person(scenario).planStartAge = 110;
    person(scenario).planEndAge = 110;
    expect(scenarioSchema.safeParse(scenario).success).toBe(false);
  });

  it("warns when the plan starts at or after the plan end age", () => {
    const scenario = baseScenario();
    person(scenario).planStartAge = 109;
    person(scenario).planEndAge = 109;
    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "household.persons.0.planEndAge" }),
      ]),
    );
  });

  it("parses an RDSP account with a contribution basis and grant/bond defaults", () => {
    expect(accountAllowsContributions("RDSP")).toBe(true);
    const parsed = account({
      type: "RDSP",
      startingContributionBasis: 60_000,
    });
    expect(parsed).toMatchObject({
      type: "RDSP",
      startingContributionBasis: 60_000,
      annualGrantAmount: 0,
      annualBondAmount: 0,
    });
    expect(
      account({
        type: "RDSP",
        startingContributionBasis: 10_000,
        annualGrantAmount: 1_500,
        annualBondAmount: 1_000,
      }),
    ).toMatchObject({
      annualGrantAmount: 1_500,
      annualBondAmount: 1_000,
    });
  });

  it("rejects an RDSP contribution basis above the starting balance", () => {
    expect(() =>
      account({ type: "RDSP", startingContributionBasis: 250_001 }),
    ).toThrow();
    expect(() =>
      account({
        type: "RDSP",
        startingContributionBasis: 0,
        annualGrantAmount: -1,
      }),
    ).toThrow();
  });

  it("defaults CPP/QPP disability to absent and validates its age range", () => {
    expect(person(baseScenario()).cppDisability).toBeNull();
    const scenario = baseScenario();
    person(scenario).cppDisability = {
      benefitAmount: 1_200,
      benefitUnit: "Monthly",
      startAge: 55,
    };
    expect(scenarioSchema.parse(scenario).household.persons[0]?.cppDisability)
      .toEqual({
        benefitAmount: 1_200,
        benefitUnit: "Monthly",
        startAge: 55,
      });
    person(scenario).cppDisability = {
      benefitAmount: 1_200,
      benefitUnit: "Monthly",
      startAge: 65,
    };
    expect(scenarioSchema.safeParse(scenario).success).toBe(false);
  });

  it("warns when CPP/QPP retirement starts before 65 with CPP/QPP disability", () => {
    const scenario = baseScenario();
    person(scenario).cppDisability = {
      benefitAmount: 1_200,
      benefitUnit: "Monthly",
      startAge: 55,
    };
    person(scenario).cpp.startAge = 60;
    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    expect(result.warnings.map((warning) => warning.code)).toContain(
      "cppDisabilityOverlap",
    );
    person(scenario).cpp.startAge = 65;
    expect(
      validateScenario(scenario).warnings.map((warning) => warning.code),
    ).not.toContain("cppDisabilityOverlap");
  });

  it("defaults provincial disability supports to empty and validates entries", () => {
    expect(baseScenario().provincialDisabilitySupports).toEqual([]);
    const scenario = baseScenario();
    scenario.provincialDisabilitySupports = [
      provincialSupport("s_1", {
        benefitAmount: 1_500,
        benefitUnit: "Monthly",
        startAge: 60,
        endAge: 90,
      }),
    ];
    const parsed = scenarioSchema.parse(scenario);
    expect(parsed.provincialDisabilitySupports[0]).toMatchObject({
      id: "s_1",
      benefitAmount: 1_500,
      benefitUnit: "Monthly",
      startAge: 60,
      endAge: 90,
      indexingShare: 0,
    });
    scenario.provincialDisabilitySupports = [
      provincialSupport("s_1", { startAge: 70, endAge: 65 }),
    ];
    expect(scenarioSchema.safeParse(scenario).success).toBe(false);
  });

  it("warns about unknown owners and duplicate provincial support ids", () => {
    const scenario = baseScenario();
    scenario.provincialDisabilitySupports = [
      provincialSupport("s_1", { owner: "missing" }),
      provincialSupport("s_1"),
    ];
    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    expect(result.warnings.map((warning) => warning.code)).toEqual(
      expect.arrayContaining(["unknownOwner", "duplicateId"]),
    );
  });
});

describe("drawdown inclusion", () => {
  it("always includes registered retirement accounts", () => {
    for (const type of ["RRSP", "RRIF", "LIRA", "LIF", "DC"] as const) {
      expect(entersDrawdown(account({ type }))).toBe(true);
    }
  });

  it("parses a DC account with employer contributions and a conversion", () => {
    const parsed = account({
      type: "DC",
      salaryFrequency: "Annual",
      employerContributionAmount: 250,
      conversion: "RRSP",
    });
    expect(parsed.type).toBe("DC");
    if (parsed.type === "DC") {
      expect(parsed.employerContributionAmount).toBe(250);
      expect(parsed.conversion).toBe("RRSP");
    }
  });

  it("requires a conversion target on a DC account", () => {
    const result = accountSchema.safeParse({
      id: "a_dc",
      owner: "person_1",
      name: "Workplace DC",
      type: "DC",
      salaryFrequency: "Annual",
      startBalance: 1000,
      contributionAmount: 100,
      contributionFrequency: "Monthly",
      employerContributionAmount: 100,
      annualReturn: 0.05,
    });
    expect(result.success).toBe(false);
  });

  it("follows the TFSA retirement intent flag", () => {
    expect(entersDrawdown(account({ type: "TFSA" }))).toBe(true);
    expect(entersDrawdown(account({ type: "TFSA", retirement: false }))).toBe(
      false,
    );
  });

  it("keeps non-registered accounts projection-only in v1", () => {
    expect(entersDrawdown(account({ type: "Non-Registered" }))).toBe(false);
  });

  it("keeps FHSAs projection-only until they are resolved", () => {
    expect(entersDrawdown(account({ type: "FHSA" }))).toBe(false);
  });
});

describe("home purchases and transfers", () => {
  it("parses an FHSA, an HBP purchase, and a direct transfer", () => {
    const scenario = baseScenario();
    scenario.accounts = [
      account({ id: "a_1", type: "RRSP" }),
      account({ id: "a_2", type: "FHSA", openedOn: "2024-05" }),
    ];
    scenario.homePurchases = [
      {
        id: "h_1",
        date: "2027-06-01",
        program: "HBP",
        account: "a_1",
        amount: 60_000,
        repayment: { mode: "minimum" },
      },
      {
        id: "h_2",
        date: "2027-06-01",
        program: "FHSA",
        account: "a_2",
        amount: 40_000,
      },
    ];
    scenario.transfers = [
      {
        id: "t_1",
        date: "2028-01-01",
        fromAccount: "a_2",
        toAccount: "a_1",
        amount: 10_000,
      },
    ];

    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    expect(result.data?.accounts).toHaveLength(2);
    expect(result.data?.homePurchases).toHaveLength(2);
    expect(result.data?.transfers).toHaveLength(1);
    expect(result.warnings).toEqual([]);
  });

  it("rejects openedOn on a non-FHSA account", () => {
    const parsed = accountSchema.safeParse({
      id: "a_1",
      owner: "person_1",
      name: "RRSP",
      type: "RRSP",
      startBalance: 1000,
      contributionAmount: 0,
      contributionFrequency: "Monthly",
      annualReturn: 0.05,
      openedOn: "2024-05",
    });
    expect(parsed.success).toBe(false);
  });

  it("warns when an HBP withdrawal comes from a non-RRSP account", () => {
    const scenario = baseScenario();
    scenario.accounts = [account({ id: "a_1", type: "FHSA" })];
    scenario.homePurchases = [
      {
        id: "h_1",
        date: "2027-06-01",
        program: "HBP",
        account: "a_1",
        amount: 10_000,
        repayment: { mode: "minimum" },
      },
    ];

    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    expect(result.warnings.map((warning) => warning.code)).toContain(
      "homeAccountType",
    );
  });

  it("warns about an unsupported transfer direction", () => {
    const scenario = baseScenario();
    scenario.accounts = [account({ id: "a_1", type: "RRSP" })];
    scenario.transfers = [
      {
        id: "t_1",
        date: "2027-06-01",
        fromAccount: "a_1",
        toAccount: "a_1",
        amount: 1000,
      },
    ];

    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    expect(result.warnings.map((warning) => warning.code)).toContain(
      "transferDirection",
    );
  });

  it("warns when an FHSA is opened before the owner turns 18", () => {
    const scenario = baseScenario();
    scenario.accounts = [
      account({ id: "a_1", type: "FHSA", openedOn: "1996-01" }),
    ];

    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    expect(result.warnings.map((warning) => warning.code)).toContain(
      "fhsaOpenedOn",
    );
  });
});

describe("validation", () => {
  it("returns structured field errors instead of a boolean", () => {
    const result = validateScenario({ schemaVersion: 1 });
    expect(result.ok).toBe(false);
    expect(result.data).toBeNull();
    expect(result.errors.length).toBeGreaterThan(0);
    expect(result.errors[0]).toHaveProperty("path");
    expect(result.errors[0]).toHaveProperty("message");
  });

  it("limits CPP/QPP start ages to 60-70 and OAS to 65-70", () => {
    const withAges = (cppAge: number, oasAge: number): Scenario => {
      const scenario = baseScenario();
      const entry = person(scenario);
      entry.cpp.startAge = cppAge;
      entry.oas.startAge = oasAge;
      return scenario;
    };

    expect(() => scenarioSchema.parse(withAges(60, 65))).not.toThrow();
    expect(() => scenarioSchema.parse(withAges(70, 70))).not.toThrow();
    for (const [cppAge, oasAge] of [
      [59, 65],
      [71, 65],
      [65, 64],
      [65, 71],
    ] as const) {
      expect(() => scenarioSchema.parse(withAges(cppAge, oasAge))).toThrow();
    }
  });

  it("applies the LIRA unlock percentage to a locked DC account", () => {
    const scenario = baseScenario();
    scenario.accounts = [
      account({ id: "a_dc", type: "DC", conversion: "LIF" }),
    ];
    person(scenario).liraUnlockPercent = 0.25;

    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    expect(result.warnings.map((warning) => warning.code)).not.toContain(
      "liraUnlockNoAccount",
    );
  });

  it("warns when an unlock percentage has no locked account", () => {
    const scenario = baseScenario();
    scenario.accounts = [account({ id: "a_rrsp", type: "RRSP" })];
    person(scenario).liraUnlockPercent = 0.25;

    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    expect(result.warnings.map((warning) => warning.code)).toContain(
      "liraUnlockNoAccount",
    );
  });

  it("warns when a locked DC account is the debt rollover target", () => {
    const scenario = baseScenario();
    scenario.accounts = [
      account({ id: "a_dc", type: "DC", conversion: "LIF" }),
    ];
    scenario.debts.rollover = {
      enabled: true,
      account: "a_dc",
      vehicle: "Any",
    };

    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    expect(result.warnings.map((warning) => warning.code)).toContain(
      "rolloverLockedAccount",
    );
  });

  it("warns about duplicate ids and dangling references", () => {
    const scenario = baseScenario();
    scenario.accounts = [
      account({ id: "a_1", type: "RRSP" }),
      account({ id: "a_1", type: "TFSA" }),
    ];
    scenario.events = [
      { id: "e_1", date: "2027-03-01", amount: 1000, account: "missing" },
    ];
    scenario.oneOffExpenses = [
      { id: "x_1", date: "2040-06-15", amount: 1000 },
      { id: "x_1", date: "2041-06-15", amount: 1000 },
    ];

    const result = validateScenario(scenario);
    expect(result.ok).toBe(true);
    expect(result.warnings.map((warning) => warning.path)).toEqual(
      expect.arrayContaining([
        "accounts.1.id",
        "events.0.account",
        "oneOffExpenses.1.id",
      ]),
    );
  });
});

function legacyV6(): Record<string, unknown> {
  const current = baseScenario();
  const person = current.household.persons[0]!;
  const rest = { ...current } as Record<string, unknown>;
  delete rest["household"];
  return {
    ...rest,
    schemaVersion: 6,
    you: {
      birthDate: person.birthDate,
      province: current.household.province,
      lifJurisdiction: person.lifJurisdiction,
      planStartAge: person.planStartAge,
      planEndAge: person.planEndAge,
      rrspConversionAge: person.rrspConversionAge,
      liraConversionAge: person.liraConversionAge,
      liraUnlockPercent: person.liraUnlockPercent,
    },
    assumptions: {
      ...current.assumptions,
      cpp: person.cpp,
      oas: person.oas,
    },
    accounts: [],
    pensions: [],
  };
}

describe("migration chain", () => {
  it("accepts the current version", () => {
    const scenario = migrate(baseScenario());
    expect(scenario.schemaVersion).toBe(8);
  });

  it("migrates version 7 with empty disability income fields", () => {
    const scenario = migrate({ ...baseScenario(), schemaVersion: 7 });
    expect(scenario.schemaVersion).toBe(8);
    expect(scenario.provincialDisabilitySupports).toEqual([]);
    expect(scenario.household.persons[0]?.cppDisability).toBeNull();
  });

  it("accepts an unreleased version 7 RRSP without a contributor", () => {
    const scenario = baseScenario();
    scenario.accounts = [account({ type: "RRSP" })];
    const parsed = scenarioSchema.parse(scenario);
    expect(parsed.accounts[0]).not.toHaveProperty("contributor");
  });

  it("fills the loan recycling default for an unreleased version 7 plan", () => {
    const raw = JSON.parse(
      JSON.stringify(baseScenario()),
    ) as Record<string, unknown>;
    const debts = raw["debts"] as Record<string, unknown>;
    debts["loans"] = [
      {
        id: "l_1",
        name: "Loan",
        balance: 1000,
        paymentMode: "Payment",
        paymentAmount: 100,
        paymentFrequency: "Monthly",
        rate: 0.1,
      },
    ];

    const parsed = scenarioSchema.parse(raw);
    expect(parsed.debts.loans[0]?.recycleFreedPayment).toBe(true);
  });

  it("adds the payment input mode to an unreleased version 7 loan", () => {
    const raw = JSON.parse(
      JSON.stringify(baseScenario()),
    ) as Record<string, unknown>;
    const debts = raw["debts"] as Record<string, unknown>;
    debts["loans"] = [
      {
        id: "l_1",
        name: "Loan",
        balance: 1000,
        paymentAmount: 100,
        paymentFrequency: "Monthly",
        rate: 0.1,
        recycleFreedPayment: true,
      },
    ];

    const parsed = migrate(raw);
    expect(parsed.debts.loans[0]?.paymentMode).toBe("Payment");
  });

  it("drops contributions from ineligible account types", () => {
    const raw = JSON.parse(
      JSON.stringify(baseScenario()),
    ) as Record<string, unknown>;
    raw["accounts"] = [
      {
        id: "a_1",
        owner: "person_1",
        name: "RRSP",
        type: "RRSP",
        startBalance: 1000,
        contributionAmount: 100,
        contributionFrequency: "Monthly",
        annualReturn: 0.05,
      },
      {
        id: "a_2",
        owner: "person_1",
        name: "LIRA",
        type: "LIRA",
        startBalance: 1000,
        contributionAmount: 100,
        contributionFrequency: "Monthly",
        annualReturn: 0.05,
      },
    ];

    const parsed = migrate(raw);
    expect(parsed.accounts[0]).toMatchObject({
      contributionAmount: 100,
      contributionFrequency: "Monthly",
    });
    expect(parsed.accounts[1]).not.toHaveProperty("contributionAmount");
    expect(parsed.accounts[1]).not.toHaveProperty("contributionFrequency");
  });

  it("rejects a term longer than 360 months", () => {
    const scenario = baseScenario();
    scenario.debts.loans = [
      {
        id: "l_1",
        name: "Mortgage",
        balance: 500_000,
        paymentMode: "Term",
        paymentFrequency: "Monthly",
        amortizationTerm: 30,
        termUnit: "Years",
        rate: 0.05,
        recycleFreedPayment: true,
      },
    ];
    expect(validateScenario(scenario).ok).toBe(true);

    const tooLong = {
      ...scenario.debts.loans[0],
      amortizationTerm: 30.01,
    };
    const result = validateScenario({
      ...scenario,
      debts: { ...scenario.debts, loans: [tooLong] },
    });
    expect(result.ok).toBe(false);
    expect(result.errors[0]?.code).toBe("loanTermTooLong");
  });

  it("rejects a payment that does not cover the interest", () => {
    const scenario = baseScenario();
    scenario.debts.loans = [
      {
        id: "l_1",
        name: "Loan",
        balance: 100_000,
        paymentMode: "Payment",
        paymentAmount: 400,
        paymentFrequency: "Monthly",
        rate: 0.05,
        recycleFreedPayment: true,
      },
    ];
    const result = validateScenario(scenario);
    expect(result.ok).toBe(false);
    expect(result.errors[0]?.code).toBe("loanPaymentTooLow");

    scenario.debts.loans = [
      {
        ...scenario.debts.loans[0],
        paymentAmount: 500,
      } as Scenario["debts"]["loans"][number],
    ];
    expect(validateScenario(scenario).ok).toBe(true);
  });

  it("adds the loan recycling default when migrating a version 6 plan", () => {
    const legacy = legacyV6();
    legacy["debts"] = {
      loans: [
        {
          id: "l_1",
          name: "Loan",
          balance: 1000,
          paymentMode: "Payment",
          paymentAmount: 100,
          paymentFrequency: "Monthly",
          rate: 0.1,
        },
      ],
      strategy: "Avalanche",
      topUpAmount: 0,
      topUpFrequency: "Monthly",
      rollover: { enabled: false, account: "Proportional", vehicle: "Any" },
      lumpSums: [],
    };

    const scenario = migrate(legacy);
    expect(scenario.debts.loans[0]?.recycleFreedPayment).toBe(true);
  });

  it("renames the per-payment fields when migrating a version 6 plan", () => {
    const legacy = legacyV6();
    legacy["accounts"] = [
      {
        id: "a_1",
        name: "RRSP",
        type: "RRSP",
        startBalance: 1000,
        monthlyContribution: 250,
        annualReturn: 0.05,
      },
      {
        id: "a_dc",
        name: "Workplace DC",
        type: "DC",
        startBalance: 1000,
        monthlyContribution: 100,
        employerMonthlyContribution: 50,
        annualReturn: 0.05,
        conversion: "LIF",
      },
    ];
    legacy["debts"] = {
      loans: [
        {
          id: "l_1",
          name: "Loan",
          balance: 1000,
          minPayment: 100,
          rate: 0.1,
        },
      ],
      strategy: "Avalanche",
      topUpAmount: 0,
      topUpFrequency: "Monthly",
      rollover: { enabled: false, account: "Proportional", vehicle: "Any" },
      lumpSums: [],
    };

    const scenario = migrate(legacy);
    expect(scenario.accounts[0]).toMatchObject({
      contributionAmount: 250,
      contributionFrequency: "Monthly",
    });
    expect(scenario.accounts[0]).not.toHaveProperty("monthlyContribution");
    expect(scenario.accounts[1]).toMatchObject({
      type: "DC",
      contributionAmount: 100,
      contributionFrequency: "Monthly",
      employerContributionAmount: 50,
      salaryFrequency: "Annual",
    });
    expect(scenario.accounts[1]).not.toHaveProperty(
      "employerMonthlyContribution",
    );
    expect(scenario.debts.loans[0]).toMatchObject({
      paymentMode: "Payment",
      paymentAmount: 100,
      paymentFrequency: "Monthly",
    });
    expect(scenario.debts.loans[0]).not.toHaveProperty("minPayment");
  });

  it("normalizes pre-release version 7 amount fields", () => {
    const raw = JSON.parse(JSON.stringify(baseScenario())) as Record<
      string,
      unknown
    >;
    raw["accounts"] = [
      {
        id: "a_1",
        owner: "person_1",
        name: "RRSP",
        type: "RRSP",
        startBalance: 1000,
        monthlyContribution: 250,
        annualReturn: 0.05,
      },
    ];
    raw["debts"] = {
      loans: [
        {
          id: "l_1",
          name: "Loan",
          balance: 1000,
          minPayment: 100,
          rate: 0.1,
          recycleFreedPayment: true,
        },
      ],
      strategy: "Avalanche",
      topUpAmount: 0,
      topUpFrequency: "Monthly",
      rollover: { enabled: false, account: "Proportional", vehicle: "Any" },
      lumpSums: [],
    };

    const scenario = migrate(raw);
    expect(scenario.accounts[0]).toMatchObject({
      contributionAmount: 250,
      contributionFrequency: "Monthly",
    });
    expect(scenario.debts.loans[0]).toMatchObject({
      paymentMode: "Payment",
      paymentAmount: 100,
      paymentFrequency: "Monthly",
    });
  });

  it("fills cadence defaults for a version 7 plan without them", () => {
    const raw = JSON.parse(JSON.stringify(baseScenario())) as Record<
      string,
      unknown
    >;
    raw["accounts"] = [
      {
        id: "a_dc",
        owner: "person_1",
        name: "Workplace DC",
        type: "DC",
        startBalance: 1000,
        contributionAmount: 100,
        employerContributionAmount: 50,
        annualReturn: 0.05,
        conversion: "LIF",
      },
    ];
    raw["debts"] = {
      loans: [
        {
          id: "l_1",
          name: "Loan",
          balance: 1000,
          paymentMode: "Payment",
          paymentAmount: 100,
          rate: 0.1,
          recycleFreedPayment: true,
        },
      ],
      strategy: "Avalanche",
      topUpAmount: 0,
      topUpFrequency: "Monthly",
      rollover: { enabled: false, account: "Proportional", vehicle: "Any" },
      lumpSums: [],
    };

    const scenario = migrate(raw);
    expect(scenario.accounts[0]).toMatchObject({
      contributionFrequency: "Monthly",
      salaryFrequency: "Annual",
    });
    expect(scenario.debts.loans[0]?.paymentFrequency).toBe("Monthly");
  });

  it("converts pre-release annual salary and input fields to raw units", () => {
    const raw = JSON.parse(JSON.stringify(baseScenario())) as Record<
      string,
      unknown
    >;
    const assumptions = raw["assumptions"] as Record<string, unknown>;
    delete assumptions["desiredIncomeUnit"];
    const household = raw["household"] as Record<string, unknown>;
    const persons = household["persons"] as Array<Record<string, unknown>>;
    persons[0]!["cpp"] = { baseAt65: 12_000, startAge: 65 };
    persons[0]!["oas"] = { baseAt65: 6_000, startAge: 65 };
    raw["accounts"] = [
      {
        id: "a_dc",
        owner: "person_1",
        name: "Workplace DC",
        type: "DC",
        startBalance: 1000,
        contributionAmount: 100,
        contributionFrequency: "Monthly",
        employerContributionAmount: 50,
        pensionableEarnings: 52_000,
        salaryFrequency: "BiWeekly",
        annualReturn: 0.05,
        conversion: "LIF",
      },
    ];
    raw["pensions"] = [
      {
        id: "p_1",
        owner: "person_1",
        name: "Pension",
        startAge: 65,
        annualBenefit: 12_000,
        bridgeTo65: 6_000,
        indexingShare: 1,
        survivorPercent: 1,
      },
    ];
    raw["debts"] = {
      loans: [],
      strategy: "Avalanche",
      monthlyTopUp: 100,
      rollover: { enabled: false, account: "Proportional", vehicle: "Any" },
      lumpSums: [],
    };

    const scenario = migrate(raw);
    expect(scenario.accounts[0]).toMatchObject({
      type: "DC",
      pensionableEarnings: 2_000,
      salaryFrequency: "BiWeekly",
    });
    expect(scenario.household.persons[0]?.cpp).toEqual({
      baseAt65: 12_000,
      unit: "Annual",
      startAge: 65,
    });
    expect(scenario.household.persons[0]?.oas).toEqual({
      baseAt65: 6_000,
      unit: "Annual",
      startAge: 65,
    });
    expect(scenario.pensions[0]).toMatchObject({
      benefitAmount: 12_000,
      benefitUnit: "Annual",
      bridgeTo65: 6_000,
    });
    expect(scenario.assumptions.desiredIncomeUnit).toBe("Annual");
    expect(scenario.debts.topUpAmount).toBe(100);
    expect(scenario.debts.topUpFrequency).toBe("Monthly");
  });

  it("keeps raw input units in a current version 7 plan", () => {
    const raw = JSON.parse(JSON.stringify(baseScenario())) as Record<
      string,
      unknown
    >;
    const assumptions = raw["assumptions"] as Record<string, unknown>;
    assumptions["desiredIncomeUnit"] = "Monthly";
    assumptions["desiredAfterTaxIncome"] = 2_000;
    const household = raw["household"] as Record<string, unknown>;
    const persons = household["persons"] as Array<Record<string, unknown>>;
    persons[0]!["cpp"] = {
      baseAt65: 1_000,
      unit: "Monthly",
      startAge: 65,
    };
    persons[0]!["oas"] = {
      baseAt65: 500,
      unit: "Monthly",
      startAge: 65,
    };
    raw["accounts"] = [
      {
        id: "a_dc",
        owner: "person_1",
        name: "Workplace DC",
        type: "DC",
        startBalance: 1000,
        contributionAmount: 100,
        contributionFrequency: "Monthly",
        employerContributionAmount: 50,
        pensionableEarnings: 2_000,
        salaryFrequency: "BiWeekly",
        annualReturn: 0.05,
        conversion: "LIF",
      },
    ];
    raw["pensions"] = [
      {
        id: "p_1",
        owner: "person_1",
        name: "Pension",
        startAge: 65,
        benefitAmount: 1_000,
        benefitUnit: "Monthly",
        bridgeTo65: 500,
        indexingShare: 1,
        survivorPercent: 1,
      },
    ];
    raw["debts"] = {
      loans: [],
      strategy: "Avalanche",
      topUpAmount: 100,
      topUpFrequency: "BiWeekly",
      rollover: { enabled: false, account: "Proportional", vehicle: "Any" },
      lumpSums: [],
    };

    const scenario = migrate(raw);
    const dc = scenario.accounts[0];
    if (!dc || dc.type !== "DC") throw new Error("missing DC account");
    expect(dc.pensionableEarnings).toBe(2_000);
    expect(dc.salaryFrequency).toBe("BiWeekly");
    expect(scenario.household.persons[0]?.cpp.unit).toBe("Monthly");
    expect(scenario.pensions[0]?.benefitUnit).toBe("Monthly");
    expect(scenario.assumptions.desiredIncomeUnit).toBe("Monthly");
    expect(scenario.debts.topUpFrequency).toBe("BiWeekly");
  });

  it("rejects a version from the future", () => {
    expect(() =>
      migrate({ ...baseScenario(), schemaVersion: 9 }),
    ).toThrow(ScenarioMigrationError);
  });

  it("keeps a version 6 DC dollar plan unchanged", () => {
    const legacy = legacyV6();
    legacy["accounts"] = [
      {
        id: "a_dc",
        name: "Workplace DC",
        type: "DC",
        salaryFrequency: "Annual",
        startBalance: 1000,
        contributionAmount: 100,
        contributionFrequency: "Monthly",
        employerContributionAmount: 50,
        annualReturn: 0.05,
        conversion: "LIF",
      },
    ];

    const scenario = migrate(legacy);
    expect(scenario.accounts[0]).toMatchObject({
      type: "DC",
      salaryFrequency: "Annual",
      contributionAmount: 100,
      contributionFrequency: "Monthly",
      employerContributionAmount: 50,
    });
    expect(scenario.accounts[0]).not.toHaveProperty("pensionableEarnings");
    expect(scenario.accounts[0]).not.toHaveProperty("contributionBasis");
  });

  it("migrates version 6 to a household with person one", () => {
    const legacy = legacyV6();
    legacy["accounts"] = [
      {
        id: "a_1",
        name: "RRSP",
        type: "RRSP",
        startBalance: 1000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.05,
      },
      {
        id: "a_2",
        name: "RRIF",
        type: "RRIF",
        startBalance: 1000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.05,
      },
    ];
    legacy["pensions"] = [
      {
        id: "p_1",
        name: "DB pension",
        startAge: 65,
        benefitAmount: 1000,
        benefitUnit: "Annual",
        bridgeTo65: 0,
        indexingShare: 0,
      },
    ];

    const scenario = migrate(legacy);
    expect(scenario.schemaVersion).toBe(8);
    expect(scenario.household.province).toBe("ON");
    expect(scenario.household.pensionSplit).toBeNull();
    expect(scenario.household.survivor).toBeNull();
    expect(scenario.household.persons[0]?.birthDate).toBe("1978-05-15");
    expect(scenario.accounts[0]?.owner).toBe("person_1");
    expect(scenario.accounts[0]).toMatchObject({
      type: "RRSP",
      contributor: "person_1",
    });
    expect(scenario.accounts[1]).not.toHaveProperty("contributor");
    expect(scenario.pensions[0]?.owner).toBe("person_1");
    expect(scenario.pensions[0]?.survivorPercent).toBe(1);
  });

  it("rejects a version 6 plan with an out-of-range benefit start age", () => {
    const legacy = legacyV6();
    const assumptions = legacy["assumptions"] as Record<string, unknown>;
    assumptions["oas"] = {
      baseAt65: 9150,
      unit: "Annual",
      startAge: 72,
    };

    expect(() => migrate(legacy)).toThrow();
  });

  it("migrates version 2 by adding the empty home arrays", () => {
    const legacy = legacyV6();
    legacy["schemaVersion"] = 2;
    delete legacy["transfers"];
    delete legacy["homePurchases"];

    const scenario = migrate(legacy);
    expect(scenario.schemaVersion).toBe(8);
    expect(scenario.transfers).toEqual([]);
    expect(scenario.homePurchases).toEqual([]);
  });

  it("migrates version 3 without changing the scenario shape", () => {
    const legacy = legacyV6();
    legacy["schemaVersion"] = 3;

    const scenario = migrate(legacy);
    expect(scenario.schemaVersion).toBe(8);
    expect(scenario.accounts).toEqual([]);
    expect(scenario.oneOffExpenses).toEqual([]);
  });

  it("migrates version 4 month-only one-off dates to the first day", () => {
    const legacy = legacyV6();
    legacy["schemaVersion"] = 4;
    legacy["events"] = [
      { id: "e_1", date: "2027-03", amount: 1000, account: "a_1" },
    ];
    legacy["debts"] = {
      ...(legacy["debts"] as Record<string, unknown>),
      lumpSums: [
        { id: "ls_1", date: "2027-04", amount: 500, target: null },
      ],
    };
    legacy["transfers"] = [
      {
        id: "t_1",
        date: "2027-05",
        fromAccount: "a_1",
        toAccount: "a_2",
        amount: 100,
      },
    ];
    legacy["homePurchases"] = [
      {
        id: "h_1",
        date: "2027-06",
        program: "FHSA",
        account: "a_3",
        amount: 1000,
      },
    ];

    const scenario = migrate(legacy);
    expect(scenario.schemaVersion).toBe(8);
    expect(scenario.events[0]?.date).toBe("2027-03-01");
    expect(scenario.debts.lumpSums[0]?.date).toBe("2027-04-01");
    expect(scenario.transfers[0]?.date).toBe("2027-05-01");
    expect(scenario.homePurchases[0]?.date).toBe("2027-06-01");
    expect(scenario.oneOffExpenses).toEqual([]);
  });

  it("migrates version 5 without changing the scenario shape", () => {
    const legacy = {
      ...legacyV6(),
      schemaVersion: 5,
    };
    const scenario = migrate(legacy);
    expect(scenario.schemaVersion).toBe(8);
    expect(scenario.name).toBeUndefined();
    expect(scenario.tagline).toBeUndefined();
  });

  it("migrates version 1 by dropping the unused formatting locale", () => {
    const legacy = {
      ...legacyV6(),
      schemaVersion: 1,
      settings: { currency: "CAD", locale: "fr-CA" },
    };
    const scenario = migrate(legacy);
    expect(scenario.schemaVersion).toBe(8);
    expect(scenario.settings).toEqual({ currency: "CAD" });
  });

  it("rejects a non-object document", () => {
    expect(() => migrate("not a scenario")).toThrow(ScenarioMigrationError);
  });
});
