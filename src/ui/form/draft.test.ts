import { describe, expect, it } from "vitest";

import { SAMPLE_SCENARIOS } from "../../schema/samples";
import { scenarioSchema } from "../../schema/scenario";
import {
  createBlankDraft,
  draftFromScenario,
  evaluateDraft,
  newAccountDraft,
  newEventDraft,
  newLoanDraft,
  parsePlanDraft,
  removeAccountFromDraft,
  removeLoanFromDraft,
} from "./draft";

const NOW = "2026-12-03T15:04:05-05:00";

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
      if (sample.scenario.household.persons.length > 1) continue;
      const draft = draftFromScenario(sample.scenario);
      const evaluation = evaluateDraft(draft);
      expect(evaluation.errors).toEqual([]);
      expect(evaluation.scenario).toEqual(sample.scenario);
    }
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

describe("form draft evaluation", () => {
  it("reports the missing identity fields on a blank draft", () => {
    const evaluation = evaluateDraft(createBlankDraft(NOW));
    const paths = evaluation.errors.map((error) => error.path);

    expect(paths).toContain("household.persons.0.birthDate");
    expect(paths).toContain("household.province");
    expect(paths).toContain("household.persons.0.lifJurisdiction");
    expect(evaluation.scenario).toBeNull();
  });

  it("requires an explicit account type", () => {
    const draft = createBlankDraft(NOW);
    draft.identity.birthDate = "1978-05-15";
    draft.identity.province = "ON";
    draft.identity.lifJurisdiction = "ON";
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
    draft.identity.birthDate = "1978-05-15";
    draft.identity.province = "ON";
    draft.identity.lifJurisdiction = "ON";
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        name: "Workplace DC",
        startBalance: "1000",
        annualReturn: "5",
        employerMonthlyContribution: "100",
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
    draft.identity.birthDate = "1978-05-15";
    draft.identity.province = "ON";
    draft.identity.lifJurisdiction = "ON";
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "DC",
        name: "Workplace DC",
        startBalance: "1000",
        annualReturn: "5",
        monthlyContribution: "100",
        employerMonthlyContribution: "50",
        conversion: "RRSP",
      },
    ];

    const evaluation = evaluateDraft(draft);
    expect(evaluation.errors).toEqual([]);
    expect(evaluation.scenario?.accounts[0]).toMatchObject({
      type: "DC",
      employerMonthlyContribution: 50,
      conversion: "RRSP",
    });
  });

  it("treats blank contributions as zero but requires a balance", () => {
    const draft = createBlankDraft(NOW);
    draft.identity.birthDate = "1978-05-15";
    draft.identity.province = "ON";
    draft.identity.lifJurisdiction = "ON";
    draft.accounts = [
      {
        ...newAccountDraft("a_1"),
        type: "RRSP",
        name: "RRSP",
        startBalance: "100000",
        annualReturn: "6.5",
        monthlyContribution: "",
      },
    ];

    const valid = evaluateDraft(draft);
    expect(valid.errors).toEqual([]);
    expect(valid.scenario?.accounts[0]?.monthlyContribution).toBe(0);
    expect(valid.scenario?.accounts[0]?.annualReturn).toBe(0.065);

    draft.accounts[0]!.startBalance = "";
    const invalid = evaluateDraft(draft);
    expect(invalid.errors.map((error) => error.path)).toContain(
      "accounts.0.startBalance",
    );
  });

  it("keeps a TFSA retirement flag and drops it from registered types", () => {
    const draft = createBlankDraft(NOW);
    draft.identity.birthDate = "1978-05-15";
    draft.identity.province = "ON";
    draft.identity.lifJurisdiction = "ON";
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

  it("parses a stored draft and rejects a malformed one", () => {
    const draft = createBlankDraft(NOW);
    expect(parsePlanDraft(draft)).toEqual({ ok: true, draft });
    expect(parsePlanDraft({ draftVersion: 1 }).ok).toBe(false);
  });

  it("loads a pre-home draft without the new fields", () => {
    const current = createBlankDraft(NOW);
    const legacy = {
      ...current,
      schemaVersion: 2,
      accounts: [
        {
          id: "a_1",
          type: "RRSP",
          name: "RRSP",
          vehicle: "",
          startBalance: "1000",
          monthlyContribution: "0",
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
      expect(parsed.draft.schemaVersion).toBe(7);
      expect(parsed.draft.transfers).toEqual([]);
      expect(parsed.draft.oneOffExpenses).toEqual([]);
      expect(parsed.draft.homePurchases).toEqual([]);
      expect(parsed.draft.accounts[0]?.openedOn).toBe("");
      expect(parsed.draft.accounts[0]?.employerMonthlyContribution).toBe("");
      expect(parsed.draft.accounts[0]?.conversion).toBe("");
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
