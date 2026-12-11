import { describe, expect, it } from "vitest";

import type { Scenario } from "../../src/schema/scenario";
import {
  account,
  baseScenario,
  buildModel,
  pension,
} from "../fixtures/scenarios";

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
    desiredIncomeUnit: "Annual",
    inflationRate: 0.02,
  });
  const first = base.household.persons[0]!;
  const second = {
    ...first,
    id: "person_2",
    cpp: { baseAt65: 8_000, unit: "Annual" as const, startAge: 65 },
    oas: { baseAt65: 7_000, unit: "Annual" as const, startAge: 65 },
  };
  return {
    ...base,
    household: {
      ...base.household,
      pensionSplit: overrides.split ?? null,
      survivor: {
        spendingPercent: 0.7,
        cppSurvivorPercent: 0.6,
      },
      persons: [
        {
          ...first,
          cpp: { baseAt65: 12_000, unit: "Annual" as const, startAge: 65 },
          oas: { baseAt65: 8_000, unit: "Annual" as const, startAge: 65 },
        },
        second,
      ],
    },
    accounts: [
      account("a_1", "RRSP", {
        owner: "person_1",
        startBalance: 300_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.05,
      }),
      account("a_2", "RRSP", {
        owner: "person_2",
        startBalance: 220_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.05,
      }),
    ],
    pensions: overrides.withPension
      ? [
          pension("p_1", {
            owner: "person_1",
            startAge: 65,
            benefitAmount: 24_000,
            benefitUnit: "Annual",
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
    desiredIncomeUnit: "Annual",
    inflationRate: 0.02,
  });
  const first = base.household.persons[0]!;
  const second = {
    ...first,
    id: "person_2",
    birthDate: "1970-06-15",
    planStartAge: 65,
    cpp: { baseAt65: 9_000, unit: "Annual" as const, startAge: 65 },
    oas: { baseAt65: 7_000, unit: "Annual" as const, startAge: 65 },
  };
  return {
    ...base,
    household: {
      ...base.household,
      survivor: {
        spendingPercent: 0.7,
        cppSurvivorPercent: 0.6,
      },
      persons: [
        {
          ...first,
          cpp: { baseAt65: 12_000, unit: "Annual" as const, startAge: 65 },
          oas: { baseAt65: 8_000, unit: "Annual" as const, startAge: 65 },
        },
        second,
      ],
    },
    accounts: [
      account("a_1", "RRSP", {
        owner: "person_1",
        startBalance: 500_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.04,
      }),
      account("a_2", "RRSP", {
        owner: "person_2",
        startBalance: 250_000,
        contributionAmount: 1_000,
        contributionFrequency: "Monthly",
        annualReturn: 0.05,
      }),
    ],
  };
}

function survivorScenario(): Scenario {
  const base = baseScenario({
    birthDate: "1960-06-15",
    planStartAge: 65,
    planEndAge: 80,
    desiredAfterTaxIncome: 60_000,
    desiredIncomeUnit: "Annual",
    inflationRate: 0.02,
  });
  const first = base.household.persons[0]!;
  const second = {
    ...first,
    id: "person_2",
    birthDate: "1965-06-15",
    planStartAge: 65,
    planEndAge: 95,
    cpp: { baseAt65: 9_000, unit: "Annual" as const, startAge: 65 },
    oas: { baseAt65: 7_000, unit: "Annual" as const, startAge: 65 },
  };
  return {
    ...base,
    household: {
      ...base.household,
      survivor: {
        spendingPercent: 0.7,
        cppSurvivorPercent: 0.6,
      },
      persons: [
        {
          ...first,
          cpp: { baseAt65: 12_000, unit: "Annual" as const, startAge: 65 },
          oas: { baseAt65: 8_000, unit: "Annual" as const, startAge: 65 },
        },
        second,
      ],
    },
    accounts: [
      account("a_1", "RRSP", {
        owner: "person_1",
        startBalance: 800_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.04,
      }),
      account("a_2", "RRSP", {
        owner: "person_2",
        startBalance: 400_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.04,
      }),
    ],
    pensions: [
      pension("p_1", {
        owner: "person_1",
        startAge: 65,
        benefitAmount: 24_000,
        benefitUnit: "Annual",
        bridgeTo65: 0,
        indexingShare: 1,
        survivorPercent: 1,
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

    const firstDeath = model.drawdown.firstDeathCalendarYear;
    expect(firstDeath).not.toBeNull();
    for (const row of model.drawdown.rows) {
      if (
        firstDeath !== null &&
        (row.values["timeline.year"] as number) > firstDeath
      ) {
        continue;
      }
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

  it("starts the survivor transition after the earlier plan end", () => {
    const model = buildModel(survivorScenario());
    const {
      firstDeathCalendarYear,
      survivorStartCalendarYear,
      survivorPersonId,
    } = model.drawdown;
    expect(firstDeathCalendarYear).not.toBeNull();
    expect(survivorPersonId).toBe("person_2");
    expect(survivorStartCalendarYear).toBe(
      (firstDeathCalendarYear ?? 0) + 1,
    );

    const firstDeathRow = model.drawdown.rows.find(
      (row) => row.values["timeline.year"] === firstDeathCalendarYear,
    );
    const survivorRow = model.drawdown.rows.find(
      (row) => row.values["timeline.year"] === survivorStartCalendarYear,
    );
    expect(firstDeathRow).toBeDefined();
    expect(survivorRow).toBeDefined();
    if (!firstDeathRow || !survivorRow) return;

    expect(survivorRow.values["person.1.cpp"]).toBe(0);
    expect(survivorRow.values["person.1.oas"]).toBe(0);
    expect(survivorRow.values["person.1.tax"]).toBe(0);
    expect(survivorRow.values["person.1.netIncome"]).toBe(0);
    expect(
      survivorRow.values["person.2.cpp"],
    ).toBeGreaterThan(firstDeathRow.values["person.2.cpp"] as number);
    expect(
      survivorRow.values["person.2.netIncome"],
    ).toBeGreaterThan(0);
    expect(
      (survivorRow.values["person.1.tax"] as number) +
        (survivorRow.values["person.2.tax"] as number),
    ).toBeCloseTo(survivorRow.values["summary.tax"] as number, 6);
    expect(
      (survivorRow.values["person.1.netIncome"] as number) +
        (survivorRow.values["person.2.netIncome"] as number),
    ).toBeCloseTo(survivorRow.values["series.netIncome"] as number, 6);

    const priorTarget = firstDeathRow.values["series.targetNet"] as number;
    const survivorTarget = survivorRow.values["series.targetNet"] as number;
    expect(survivorTarget).toBeCloseTo(priorTarget * 0.7 * 1.02, 6);
  });

  it("rolls the portfolio to the survivor and keeps the target met", () => {
    const model = buildModel(survivorScenario());
    const death = model.drawdown.firstDeathCalendarYear;
    const start = model.drawdown.survivorStartCalendarYear;
    expect(death).not.toBeNull();
    expect(start).not.toBeNull();
    if (death === null || start === null) return;

    const prior = model.drawdown.rows.find(
      (row) => row.values["timeline.year"] === death,
    );
    const survivor = model.drawdown.rows.find(
      (row) => row.values["timeline.year"] === start,
    );
    expect(prior).toBeDefined();
    expect(survivor).toBeDefined();
    if (!prior || !survivor) return;

    const accountStartTotal = model.drawdown.accounts.reduce(
      (sum, account) => {
        const value = survivor.values[`account.${account.key}.startBalance`];
        return sum + (typeof value === "number" ? value : 0);
      },
      0,
    );
    expect(accountStartTotal).toBeCloseTo(
      prior.values["summary.totalEndBalance"] as number,
      6,
    );

    for (const row of model.drawdown.rows) {
      const net = row.values["series.netIncome"];
      const target = row.values["series.targetNet"];
      expect(net as number).toBeGreaterThanOrEqual((target as number) - 0.5);
    }
  });
});
