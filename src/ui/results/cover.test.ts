import { describe, expect, it } from "vitest";

import { createEmptyScenario } from "../../schema/defaults";
import { SAMPLE_SCENARIO, sampleById } from "../../schema/samples";
import type { Scenario } from "../../schema/scenario";
import { formattersFor } from "../format";
import { en } from "../i18n/messages";
import { buildScenarioView } from "./buildView";
import { buildCover } from "./cover";

const TODAY = "2026-12-03";
const FORMAT = formattersFor("en-CA");

describe("buildCover", () => {
  it("leads a retirement plan with the portfolio at retirement and debt freedom", () => {
    const view = buildScenarioView(SAMPLE_SCENARIO, TODAY);
    const cover = buildCover(view, en, FORMAT);

    expect(cover).not.toBeNull();
    expect(cover?.primary.label).toBe("Portfolio at retirement");
    expect(cover?.primary.value).toMatch(/^\$/);
    expect(cover?.primary.sub).toMatch(/^At age \d+$/);
    expect(cover?.secondary?.label).toBe("Debt-free");
    expect(cover?.secondary?.sub).toMatch(/^Age \d+$/);
    expect(cover?.duplicateCardIds).toContain("retirement-balance");
    expect(cover?.sparkline.length).toBeGreaterThan(1);
  });

  it("leads an already-retired plan with today's portfolio", () => {
    const sample = sampleById("already-retired");
    if (!sample) throw new Error("missing already-retired sample");

    const view = buildScenarioView(sample.scenario, "2026-12-07");
    const cover = buildCover(view, en, FORMAT);

    expect(cover).not.toBeNull();
    expect(cover?.primary.label).toBe("Portfolio today");
    expect(cover?.primary.sub).toBe("Retired at 65");
    expect(cover?.duplicateCardIds).toContain("retirement-balance");
  });

  it("leads a debt-only plan with the payoff date and starting debt", () => {
    const sample = sampleById("debt-payoff-only");
    if (!sample) throw new Error("missing debt-only sample");

    const view = buildScenarioView(sample.scenario, TODAY);
    const cover = buildCover(view, en, FORMAT);

    expect(cover).not.toBeNull();
    expect(cover?.primary.label).toBe("Debt-free");
    expect(cover?.secondary?.label).toBe("Starting debt");
    expect(cover?.tone).toBe("debt");
    expect(cover?.duplicateCardIds).toContain("starting-debt");
    expect(cover?.sparkline.length).toBeGreaterThan(1);
  });

  it("uses the projected balance for a projection-only plan", () => {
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

    const view = buildScenarioView(scenario, TODAY);
    const cover = buildCover(view, en, FORMAT);

    expect(cover?.primary.label).toBe("Projected balance");
    expect(cover?.secondary).toBeNull();
    expect(cover?.duplicateCardIds).toEqual(["projected-balance"]);
  });
});
