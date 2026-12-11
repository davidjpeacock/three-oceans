import { describe, expect, it } from "vitest";

import { account, baseScenario, buildModel } from "../../../test/fixtures/scenarios";
import { retirementAllocationNotes } from "./allocationNotes";

const ALLOCATION = {
  share: 0.4,
  annualReturn: 0.03,
  vehicle: "Bond",
} as const;

function notesFor(
  scenario: ReturnType<typeof baseScenario>,
) {
  const model = buildModel(scenario);
  return retirementAllocationNotes(scenario, model.drawdown.accounts);
}

describe("retirement allocation notes", () => {
  it("derives the moved and remaining shares from a drawdown account", () => {
    const scenario = baseScenario({
      planStartAge: 60,
      planEndAge: 80,
      accounts: [
        account("a_1", "RRSP", {
          name: "Personal RRSP",
          vehicle: "VEQT",
          startBalance: 300_000,
          annualReturn: 0.065,
          retirementAllocation: ALLOCATION,
        }),
      ],
    });

    const notes = notesFor(scenario);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({
      key: "a_1",
      name: "Personal RRSP",
      entryYear: 2031,
      share: 0.4,
      movedReturn: 0.03,
      remainingReturn: 0.065,
      movedVehicle: "Bond",
      remainingVehicle: "VEQT",
    });
    expect(notes[0]?.blended).toBeCloseTo(0.051, 12);
  });

  it("dedupes a split LIRA to one source note", () => {
    const scenario = baseScenario({
      planStartAge: 55,
      planEndAge: 80,
      liraConversionAge: 65,
      liraUnlockPercent: 0.5,
      accounts: [
        account("a_1", "LIRA", {
          name: "Former employer",
          vehicle: "Balanced",
          startBalance: 300_000,
          annualReturn: 0.065,
          retirementAllocation: ALLOCATION,
        }),
      ],
    });

    const notes = notesFor(scenario);
    expect(notes).toHaveLength(1);
    expect(notes[0]?.key).toBe("a_1");
    expect(notes[0]?.blended).toBeCloseTo(0.051, 12);
  });

  it("skips a zero share and a projection-only account", () => {
    const zero = baseScenario({
      planStartAge: 60,
      planEndAge: 80,
      accounts: [
        account("a_1", "RRSP", {
          annualReturn: 0.065,
          retirementAllocation: { ...ALLOCATION, share: 0 },
        }),
      ],
    });
    expect(notesFor(zero)).toEqual([]);

    const projectionOnly = baseScenario({
      planStartAge: 60,
      planEndAge: 80,
      accounts: [
        account("a_1", "TFSA", {
          retirement: false,
          annualReturn: 0.05,
          retirementAllocation: ALLOCATION,
        }),
      ],
    });
    expect(notesFor(projectionOnly)).toEqual([]);
  });

  it("leaves vehicle labels optional", () => {
    const scenario = baseScenario({
      planStartAge: 60,
      planEndAge: 80,
      accounts: [
        account("a_1", "TFSA", {
          retirement: true,
          vehicle: undefined,
          annualReturn: 0.05,
          retirementAllocation: {
            share: 0.5,
            annualReturn: 0.02,
          },
        }),
      ],
    });

    const notes = notesFor(scenario);
    expect(notes).toHaveLength(1);
    expect(notes[0]?.movedVehicle).toBeUndefined();
    expect(notes[0]?.remainingVehicle).toBeUndefined();
  });
});
