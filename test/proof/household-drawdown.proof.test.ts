import { describe, expect, it } from "vitest";

import type { Scenario } from "../../src/schema/scenario";
import {
  account,
  baseScenario,
  buildModel,
  pension,
} from "./scenarios";

function householdScenario(
  overrides: {
    target?: number;
    split?: Scenario["household"]["pensionSplit"];
    withPension?: boolean;
  } = {},
): Scenario {
  const base = baseScenario({
    birthDate: "1970-06-15",
    planStartAge: 65,
    planEndAge: 90,
    desiredAfterTaxIncome: overrides.target ?? 60_000,
    inflationRate: 0.02,
  });
  const first = base.household.persons[0]!;
  const second = {
    ...first,
    id: "person_2",
    cpp: { baseAt65: 8_000, startAge: 65 },
    oas: { baseAt65: 7_000, startAge: 65 },
  };
  return {
    ...base,
    household: {
      ...base.household,
      pensionSplit: overrides.split ?? null,
      persons: [
        {
          ...first,
          cpp: { baseAt65: 12_000, startAge: 65 },
          oas: { baseAt65: 8_000, startAge: 65 },
        },
        second,
      ],
    },
    accounts: [
      account("a_1", "RRSP", {
        owner: "person_1",
        startBalance: 300_000,
        monthlyContribution: 0,
        annualReturn: 0.05,
      }),
      account("a_2", "RRSP", {
        owner: "person_2",
        startBalance: 220_000,
        monthlyContribution: 0,
        annualReturn: 0.05,
      }),
    ],
    pensions: overrides.withPension
      ? [
          pension("p_1", {
            owner: "person_1",
            startAge: 65,
            annualBenefit: 24_000,
            bridgeTo65: 0,
            indexingShare: 1,
          }),
        ]
      : [],
  };
}

function staggeredScenario(): Scenario {
  const base = baseScenario({
    birthDate: "1960-06-15",
    planStartAge: 60,
    planEndAge: 95,
    desiredAfterTaxIncome: 55_000,
    inflationRate: 0.02,
  });
  const first = base.household.persons[0]!;
  const second = {
    ...first,
    id: "person_2",
    birthDate: "1970-06-15",
    planStartAge: 65,
    cpp: { baseAt65: 9_000, startAge: 65 },
    oas: { baseAt65: 7_000, startAge: 65 },
  };
  return {
    ...base,
    household: {
      ...base.household,
      persons: [
        {
          ...first,
          cpp: { baseAt65: 12_000, startAge: 65 },
          oas: { baseAt65: 8_000, startAge: 65 },
        },
        second,
      ],
    },
    accounts: [
      account("a_1", "RRSP", {
        owner: "person_1",
        startBalance: 500_000,
        monthlyContribution: 0,
        annualReturn: 0.04,
      }),
      account("a_2", "RRSP", {
        owner: "person_2",
        startBalance: 250_000,
        monthlyContribution: 1_000,
        annualReturn: 0.05,
      }),
    ],
  };
}

describe("household drawdown proof", () => {
  it("computes two owned accounts and meets the household target", () => {
    const model = buildModel(householdScenario());
    expect(model.drawdown.accounts).toHaveLength(2);
    expect(
      model.drawdown.accounts.map((entry) => entry.ownerId).sort(),
    ).toEqual(["person_1", "person_2"]);

    for (const row of model.drawdown.rows) {
      const net = row.values["series.netIncome"];
      const target = row.values["series.targetNet"];
      expect(typeof net).toBe("number");
      expect(typeof target).toBe("number");
      expect(net as number).toBeGreaterThanOrEqual((target as number) - 0.5);
      expect(row.values["summary.tax"]).toBeGreaterThan(0);
    }
  });

  it("starts at the first retirement and enters the second person later", () => {
    const scenario = staggeredScenario();
    const model = buildModel(scenario);
    expect(model.drawdown.firstDrawdownCalendarYear).toBe(2027);
    expect(model.drawdown.startAge).toBe(66);
    const second = model.drawdown.accounts.find(
      (entry) => entry.ownerId === "person_2",
    );
    expect(second?.entryYear).toBe(2036);

    const before = model.drawdown.rows.find(
      (row) => row.values["timeline.year"] === 2035,
    );
    expect(before).toBeDefined();
    expect(before?.values["account.a_2.startBalance"]).toBeGreaterThan(0);
    expect(before?.values["account.a_2.extraDraw"]).toBeUndefined();
    const firstEnd = before?.values["account.a_1.endBalance"];
    const secondEnd = before?.values["account.a_2.endBalance"];
    expect(typeof firstEnd).toBe("number");
    expect(typeof secondEnd).toBe("number");
    expect(before?.values["summary.totalEndBalance"]).toBeCloseTo(
      (firstEnd as number) + (secondEnd as number),
      6,
    );

    for (const row of model.drawdown.rows) {
      const net = row.values["series.netIncome"];
      const target = row.values["series.targetNet"];
      expect(net as number).toBeGreaterThanOrEqual((target as number) - 0.5);
    }
  });

  it("sums per-person tax and net income to the household totals", () => {
    const model = buildModel(householdScenario({ withPension: true }));
    for (const row of model.drawdown.rows) {
      const firstTax = row.values["person.1.tax"];
      const secondTax = row.values["person.2.tax"];
      const firstNet = row.values["person.1.netIncome"];
      const secondNet = row.values["person.2.netIncome"];
      expect(typeof firstTax).toBe("number");
      expect(typeof secondTax).toBe("number");
      expect(typeof firstNet).toBe("number");
      expect(typeof secondNet).toBe("number");
      expect((firstTax as number) + (secondTax as number)).toBeCloseTo(
        row.values["summary.tax"] as number,
        6,
      );
      expect((firstNet as number) + (secondNet as number)).toBeCloseTo(
        row.values["series.netIncome"] as number,
        6,
      );
      expect(row.values["timeline.age.person2"]).toBeGreaterThan(0);
    }
  });

  it("shifts tax between the two people under an explicit split", () => {
    const unsplit = buildModel(householdScenario({ withPension: true }));
    const split = buildModel(
      householdScenario({
        withPension: true,
        split: {
          fromPersonId: "person_1",
          toPersonId: "person_2",
          percent: 0.5,
        },
      }),
    );

    const unsplitRow = unsplit.drawdown.rows[0]!;
    const splitRow = split.drawdown.rows[0]!;
    expect(splitRow.values["person.1.tax"]).toBeLessThan(
      unsplitRow.values["person.1.tax"] as number,
    );
    expect(splitRow.values["person.2.tax"]).toBeGreaterThan(
      unsplitRow.values["person.2.tax"] as number,
    );
    expect(
      (splitRow.values["person.1.tax"] as number) +
        (splitRow.values["person.2.tax"] as number),
    ).toBeCloseTo(splitRow.values["summary.tax"] as number, 6);
  });

  it("applies an explicit pension split and keeps the target met", () => {
    const unsplit = buildModel(householdScenario({ withPension: true }));
    const split = buildModel(
      householdScenario({
        withPension: true,
        split: {
          fromPersonId: "person_1",
          toPersonId: "person_2",
          percent: 0.5,
        },
      }),
    );

    const unsplitTax = unsplit.drawdown.rows[0]?.values["summary.tax"];
    const splitTax = split.drawdown.rows[0]?.values["summary.tax"];
    expect(splitTax).not.toBe(unsplitTax);
    for (const row of split.drawdown.rows) {
      const net = row.values["series.netIncome"];
      const target = row.values["series.targetNet"];
      expect(net as number).toBeGreaterThanOrEqual((target as number) - 0.5);
    }
  });
});
