import { describe, expect, it } from "vitest";

import { drawdownAnnualReturn } from "../../src/model/drawdown";
import { account, baseScenario, buildModel } from "../fixtures/scenarios";

const ALLOCATION = {
  share: 0.4,
  annualReturn: 0.03,
  vehicle: "Bond",
} as const;

type RetirementAllocation = {
  share: number;
  annualReturn: number;
  vehicle?: string;
};

function allocation(
  overrides: { share?: number; annualReturn?: number } = {},
): RetirementAllocation {
  return {
    share: overrides.share ?? ALLOCATION.share,
    annualReturn: overrides.annualReturn ?? ALLOCATION.annualReturn,
    vehicle: ALLOCATION.vehicle,
  };
}

describe("drawdownAnnualReturn", () => {
  it("keeps the accumulation return when no allocation is present", () => {
    const rrsp = account("a_1", "RRSP", { annualReturn: 0.065 });
    expect(drawdownAnnualReturn(rrsp)).toBe(0.065);
  });

  it("blends the accumulation and post-retirement returns", () => {
    const rrsp = account("a_1", "RRSP", {
      annualReturn: 0.065,
      retirementAllocation: allocation({}),
    });
    expect(drawdownAnnualReturn(rrsp)).toBeCloseTo(0.051, 12);
  });

  it("keeps the blend at the share endpoints", () => {
    const kept = account("a_1", "RRSP", {
      annualReturn: 0.065,
      retirementAllocation: allocation({ share: 0 }),
    });
    const moved = account("a_1", "RRSP", {
      annualReturn: 0.065,
      retirementAllocation: allocation({ share: 1 }),
    });
    expect(drawdownAnnualReturn(kept)).toBeCloseTo(0.065, 12);
    expect(drawdownAnnualReturn(moved)).toBeCloseTo(0.03, 12);
  });

  it("applies the blend to every drawdown account type", () => {
    for (const type of ["RRSP", "RRIF", "LIRA", "LIF", "DC", "TFSA"] as const) {
      const entry = account("a_1", type, {
        annualReturn: 0.065,
        retirementAllocation: allocation({}),
      });
      expect(drawdownAnnualReturn(entry), type).toBeCloseTo(0.051, 12);
    }
  });
});

describe("drawdown account allocation", () => {
  it("carries the blend through both LIRA unlock halves", () => {
    const result = buildModel(
      baseScenario({
        planStartAge: 55,
        planEndAge: 75,
        liraConversionAge: 65,
        liraUnlockPercent: 0.5,
        accounts: [
          account("a_1", "LIRA", {
            startBalance: 200_000,
            annualReturn: 0.065,
            retirementAllocation: allocation({}),
          }),
        ],
      }),
    ).drawdown;

    expect(result.accounts.map((entry) => entry.key)).toEqual([
      "a_1.locked",
      "a_1.unlocked",
    ]);
    for (const entry of result.accounts) {
      expect(entry.annualReturn).toBeCloseTo(0.051, 12);
    }
  });

  it("carries the blend through both DC split halves", () => {
    const result = buildModel(
      baseScenario({
        planStartAge: 55,
        planEndAge: 75,
        liraConversionAge: 65,
        liraUnlockPercent: 0.5,
        accounts: [
          account("a_1", "DC", {
            conversion: "LIF",
            startBalance: 200_000,
            annualReturn: 0.065,
            retirementAllocation: allocation({}),
          }),
        ],
      }),
    ).drawdown;

    expect(result.accounts.map((entry) => entry.key)).toEqual([
      "a_1.locked",
      "a_1.unlocked",
    ]);
    for (const entry of result.accounts) {
      expect(entry.annualReturn).toBeCloseTo(0.051, 12);
    }
  });

  it("carries the blend through a DC conversion to RRSP", () => {
    const result = buildModel(
      baseScenario({
        planStartAge: 55,
        planEndAge: 75,
        accounts: [
          account("a_1", "DC", {
            conversion: "RRSP",
            startBalance: 200_000,
            annualReturn: 0.065,
            retirementAllocation: allocation({}),
          }),
        ],
      }),
    ).drawdown;

    expect(result.accounts.map((entry) => entry.key)).toEqual(["a_1"]);
    expect(result.accounts[0]?.annualReturn).toBeCloseTo(0.051, 12);
  });
});
