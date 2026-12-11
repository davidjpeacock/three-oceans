import { describe, expect, it } from "vitest";

import type { Scenario } from "../../src/schema/scenario";
import {
  account,
  baseScenario,
  buildModel,
} from "../fixtures/scenarios";

const ALLOCATION = {
  share: 0.4,
  annualReturn: 0.03,
  vehicle: "Bond",
} as const;

function numberValue(
  row: { readonly values: Readonly<Record<string, unknown>> } | undefined,
  key: string,
): number {
  if (!row) throw new Error("missing drawdown row");
  return Number(row.values[key]);
}

function twoPersonScenario(): Scenario {
  const base = baseScenario({
    birthDate: "1960-06-15",
    planStartAge: 60,
    planEndAge: 90,
    desiredAfterTaxIncome: 0,
  });
  const first = base.household.persons[0]!;
  const second = {
    ...first,
    id: "person_2",
    birthDate: "1970-06-15",
    planStartAge: 65,
  };
  return {
    ...base,
    household: {
      ...base.household,
      survivor: {
        spendingPercent: 0.7,
        cppSurvivorPercent: 0.6,
      },
      persons: [first, second],
    },
    accounts: [
      account("a_1", "RRSP", {
        owner: "person_1",
        startBalance: 100_000,
        annualReturn: 0.065,
        retirementAllocation: ALLOCATION,
      }),
      account("a_2", "RRSP", {
        owner: "person_2",
        startBalance: 100_000,
        annualReturn: 0.065,
        retirementAllocation: ALLOCATION,
      }),
    ],
  };
}

describe("retirement allocation specification", () => {
  it("grows a drawdown balance at the blended return", () => {
    const model = buildModel(
      baseScenario({
        planStartAge: 55,
        planEndAge: 56,
        desiredAfterTaxIncome: 0,
        accounts: [
          account("a_1", "RRSP", {
            startBalance: 100_000,
            annualReturn: 0.065,
            retirementAllocation: ALLOCATION,
          }),
        ],
      }),
    );

    expect(model.drawdown.rows).toHaveLength(1);
    const row = model.drawdown.rows[0];
    expect(numberValue(row, "account.a_1.startBalance")).toBeCloseTo(
      100_000,
      6,
    );
    expect(numberValue(row, "account.a_1.endBalance")).toBeCloseTo(
      105_100,
      6,
    );
  });

  it("leaves the projection on the accumulation return", () => {
    const withoutAllocation = baseScenario({
      planStartAge: 65,
      planEndAge: 90,
      accounts: [
        account("a_1", "RRSP", {
          startBalance: 100_000,
          annualReturn: 0.065,
        }),
      ],
    });
    const withAllocation = baseScenario({
      planStartAge: 65,
      planEndAge: 90,
      accounts: [
        account("a_1", "RRSP", {
          startBalance: 100_000,
          annualReturn: 0.065,
          retirementAllocation: ALLOCATION,
        }),
      ],
    });

    const plain = buildModel(withoutAllocation).projection;
    const allocated = buildModel(withAllocation).projection;
    expect(allocated.accountBalances.get("a_1")).toEqual(
      plain.accountBalances.get("a_1"),
    );
  });

  it("matches an absent allocation when the moved share is zero", () => {
    const plain = baseScenario({
      planStartAge: 65,
      planEndAge: 90,
      desiredAfterTaxIncome: 40_000,
      accounts: [
        account("a_1", "RRSP", {
          startBalance: 200_000,
          annualReturn: 0.065,
        }),
      ],
    });
    const zero = baseScenario({
      planStartAge: 65,
      planEndAge: 90,
      desiredAfterTaxIncome: 40_000,
      accounts: [
        account("a_1", "RRSP", {
          startBalance: 200_000,
          annualReturn: 0.065,
          retirementAllocation: { ...ALLOCATION, share: 0 },
        }),
      ],
    });

    expect(buildModel(zero).drawdown.rows).toEqual(
      buildModel(plain).drawdown.rows,
    );
  });

  it("uses the blended return for the LIF prior-year earnings test", () => {
    const model = buildModel(
      baseScenario({
        planStartAge: 55,
        planEndAge: 70,
        desiredAfterTaxIncome: 0,
        accounts: [
          account("a_1", "LIF", {
            startBalance: 1_000_000,
            annualReturn: 0.05,
            retirementAllocation: { share: 1, annualReturn: 0.12 },
          }),
        ],
      }),
    );

    const first = model.drawdown.rows[0];
    const second = model.drawdown.rows[1];
    const firstStart = numberValue(first, "account.a_1.startBalance");
    const firstMinimum = numberValue(first, "account.a_1.minDraw");
    const expectedPriorYearEarnings = (firstStart - firstMinimum) * 0.12;

    expect(numberValue(second, "account.a_1.maxDraw")).toBeCloseTo(
      expectedPriorYearEarnings,
      6,
    );
  });

  it("switches each person's account at their own drawdown entry", () => {
    const model = buildModel(twoPersonScenario());
    const entries = model.drawdown.accounts.map((entry) => ({
      key: entry.key,
      entryYear: entry.entryYear,
      annualReturn: entry.annualReturn,
    }));

    expect(entries.map((entry) => [entry.key, entry.entryYear])).toEqual([
      ["a_1", 2027],
      ["a_2", 2036],
    ]);
    for (const entry of entries) {
      expect(entry.annualReturn).toBeCloseTo(0.051, 12);
    }
  });
});
