import { describe, expect, it } from "vitest";

import { buildDrawdown } from "../../src/model/drawdown";
import { buildProjection } from "../../src/model/projection";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Account, Scenario } from "../../src/schema/scenario";

const TODAY = "2026-01-15";

function account(
  id: string,
  type: Account["type"],
  overrides: Record<string, unknown> = {},
): Account {
  const base: Record<string, unknown> = {
    id,
    name: `Account ${id}`,
    vehicle: "VEQT",
    startBalance: 100_000,
    contributionAmount: 0,
    contributionFrequency: "Monthly",
    annualReturn: 0.04,
    type,
    ...overrides,
  };
  if (type === "TFSA" && base["retirement"] === undefined) {
    base["retirement"] = true;
  }
  return base as Account;
}

function scenario(
  accounts: Account[],
  you: Partial<Scenario["household"]["persons"][number]> = {},
): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
  return {
    ...base,
    household: {
      ...base.household,
      persons: [
        {
          ...base.household.persons[0]!,
          planStartAge: 65,
          planEndAge: 90,
          ...you,
        },
      ],
    },
    accounts,
  };
}

function drawdown(input: Scenario) {
  const projection = buildProjection(input, TODAY);
  return buildDrawdown(input, TODAY, projection);
}

describe("drawdown account vehicle", () => {
  it("copies the vehicle from each drawdown account", () => {
    const result = drawdown(
      scenario([
        account("a_1", "RRSP", { vehicle: "VEQT" }),
        account("a_2", "TFSA", { vehicle: "CASH.TO" }),
        account("a_3", "LIF", { vehicle: "GIC" }),
      ]),
    );

    expect(
      result.accounts.map((entry) => [entry.key, entry.vehicle]),
    ).toEqual([
      ["a_1", "VEQT"],
      ["a_2", "CASH.TO"],
      ["a_3", "GIC"],
    ]);
  });

  it("leaves the vehicle undefined when the account has none", () => {
    const result = drawdown(
      scenario([account("a_1", "RRSP", { vehicle: undefined })]),
    );

    expect(result.accounts.map((entry) => entry.vehicle)).toEqual([
      undefined,
    ]);
  });

  it("preserves the vehicle through both LIRA split halves", () => {
    const result = drawdown(
      scenario([account("a_1", "LIRA", { vehicle: "Balanced" })], {
        liraConversionAge: 65,
        liraUnlockPercent: 0.5,
      }),
    );

    expect(
      result.accounts.map((entry) => ({
        key: entry.key,
        type: entry.type,
        sourceType: entry.sourceType,
        qualifier: entry.qualifier,
        vehicle: entry.vehicle,
      })),
    ).toEqual([
      {
        key: "a_1.locked",
        type: "LIRA",
        sourceType: "LIRA",
        qualifier: "locked",
        vehicle: "Balanced",
      },
      {
        key: "a_1.unlocked",
        type: "RRSP",
        sourceType: "LIRA",
        qualifier: "unlocked",
        vehicle: "Balanced",
      },
    ]);
  });

  it("carries the vehicle through a DC pension conversion", () => {
    const rrspPath = drawdown(
      scenario([
        account("a_1", "DC", {
          conversion: "RRSP",
          employerContributionAmount: 0,
          vehicle: "VGRO",
        }),
      ]),
    );
    expect(
      rrspPath.accounts.map((entry) => [
        entry.key,
        entry.type,
        entry.sourceType,
        entry.vehicle,
      ]),
    ).toEqual([["a_1", "RRSP", "DC", "VGRO"]]);

    const lifPath = drawdown(
      scenario([
        account("a_2", "DC", {
          conversion: "LIF",
          employerContributionAmount: 0,
          vehicle: "GIC",
        }),
      ]),
    );
    expect(
      lifPath.accounts.map((entry) => [
        entry.key,
        entry.type,
        entry.sourceType,
        entry.vehicle,
      ]),
    ).toEqual([["a_2", "LIRA", "DC", "GIC"]]);
  });

  it("preserves the vehicle through a split DC pension", () => {
    const result = drawdown(
      scenario(
        [
          account("a_1", "DC", {
            conversion: "LIF",
            employerContributionAmount: 0,
            vehicle: "VGRO",
          }),
        ],
        { liraConversionAge: 65, liraUnlockPercent: 0.5 },
      ),
    );

    expect(
      result.accounts.map((entry) => [
        entry.key,
        entry.type,
        entry.sourceType,
        entry.vehicle,
      ]),
    ).toEqual([
      ["a_1.locked", "LIRA", "DC", "VGRO"],
      ["a_1.unlocked", "RRSP", "DC", "VGRO"],
    ]);
  });
});
