import { describe, expect, it } from "vitest";

import { buildDrawdown } from "../../src/model/drawdown";
import { buildHomeModel } from "../../src/model/home";
import {
  computeHouseholdTax,
  type HouseholdTaxPerson,
} from "../../src/model/household-tax";
import { buildProjection } from "../../src/model/projection";
import {
  consumeContribution,
  contributionRoom,
} from "../../src/model/spousal";
import { computeCanadianTaxAndClawback } from "../../src/model/tax";
import type { Scenario } from "../../src/schema/scenario";
import { SpousalReferenceLedger } from "./reference/spousal";
import { TODAY, account, baseScenario } from "../fixtures/scenarios";
import { assertProofClose } from "./tolerance";

function twoPersonScenario(options: {
  target?: number;
  contributor?: string;
  planStartAge?: number;
  rrspConversionAge?: number;
  person1EndAge?: number;
  person2EndAge?: number;
  events?: Scenario["events"];
  homePurchases?: Scenario["homePurchases"];
  pensionSplit?: Scenario["household"]["pensionSplit"];
  cppOas?: boolean;
} = {}): Scenario {
  const cpp = options.cppOas
    ? { baseAt65: 6_000, unit: "Annual" as const, startAge: 65 }
    : { baseAt65: 0, unit: "Annual" as const, startAge: 65 };
  const oas = options.cppOas
    ? { baseAt65: 7_000, unit: "Annual" as const, startAge: 65 }
    : { baseAt65: 0, unit: "Annual" as const, startAge: 65 };
  const base = baseScenario({
    birthDate: "1970-06-15",
    planStartAge: options.planStartAge ?? 65,
    planEndAge: options.person1EndAge ?? 70,
    rrspConversionAge: options.rrspConversionAge ?? 71,
    desiredAfterTaxIncome: options.target ?? 0,
    desiredIncomeUnit: "Annual",
    inflationRate: 0,
    accounts: [
      account("a_1", "RRSP", {
        owner: "person_1",
        ...(options.contributor === undefined
          ? {}
          : { contributor: options.contributor }),
        startBalance: 500_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0,
      }),
    ],
    events: options.events ?? [],
    homePurchases: options.homePurchases ?? [],
  });
  const first = base.household.persons[0]!;
  return {
    ...base,
    household: {
      ...base.household,
      pensionSplit: options.pensionSplit ?? null,
      survivor: {
        spendingPercent: 0.7,
        cppSurvivorPercent: 0.6,
      },
      persons: [
        {
          ...first,
          planStartAge: options.planStartAge ?? 65,
          planEndAge: options.person1EndAge ?? 70,
          rrspConversionAge: options.rrspConversionAge ?? 71,
          cpp,
          oas,
        },
        {
          ...first,
          id: "person_2",
          planStartAge: options.planStartAge ?? 65,
          planEndAge: options.person2EndAge ?? 70,
          rrspConversionAge: options.rrspConversionAge ?? 71,
          cpp,
          oas,
        },
      ],
    },
  };
}

function attributed(
  drawdown: ReturnType<typeof buildDrawdown>,
  year: number,
): number {
  return drawdown.attributionByYear.get(year)?.["a_1"] ?? 0;
}

function directTax(income: number, age: number, oas = 0): number {
  return computeCanadianTaxAndClawback({
    netWorldIncome: income,
    oasReceived: oas,
    inflationFactor: 1,
    provinceCode: "ON",
    age,
  });
}

describe("spousal RRSP proof: window and cap", () => {
  it("matches the independent FIFO reference over exhaustive small histories", () => {
    const years = [2018, 2019, 2020, 2021, 2022, 2023, 2024];
    for (let mask = 0; mask < 1 << years.length; mask += 1) {
      const contributions = years.map((year, index) => ({
        year,
        amount: (mask & (1 << index)) === 0 ? 0 : 100,
      }));
      const engineHistory = new Map(
        contributions.map(({ year, amount }) => [year, amount]),
      );

      for (const withdrawalYear of [2020, 2021, 2022, 2023, 2024]) {
        for (const firstAmount of [0, 50, 100, 150, 250]) {
          const history = new Map(engineHistory);
          const engineFirst = consumeContribution(
            history,
            withdrawalYear,
            firstAmount,
          );
          const referenceFirst = new SpousalReferenceLedger(contributions);
          const expectedFirst = referenceFirst.withdraw(
            withdrawalYear,
            firstAmount,
          );
          assertProofClose(
            engineFirst,
            expectedFirst.attributed,
            "first attributed amount",
          );
          assertProofClose(
            contributionRoom(history, withdrawalYear),
            referenceFirst.room(withdrawalYear),
            "room after the first withdrawal",
          );

          for (const secondAmount of [0, 75, 150, 300]) {
            const engineSecondHistory = new Map(history);
            const engineSecond = consumeContribution(
              engineSecondHistory,
              withdrawalYear,
              secondAmount,
            );
            const secondReference = new SpousalReferenceLedger(
              contributions,
            );
            secondReference.withdraw(withdrawalYear, firstAmount);
            const expectedSecond = secondReference.withdraw(
              withdrawalYear,
              secondAmount,
            );
            assertProofClose(
              engineSecond,
              expectedSecond.attributed,
              "second attributed amount",
            );
            assertProofClose(
              contributionRoom(engineSecondHistory, withdrawalYear),
              secondReference.room(withdrawalYear),
              "room after the second withdrawal",
            );
          }
        }
      }
    }
  });
});

describe("spousal RRSP proof: drawdown routing", () => {
  it("attributes only the window cap and reports the rest to the owner", () => {
    const scenario = twoPersonScenario({
      target: 40_000,
      contributor: "person_2",
      events: [
        { id: "e_1", date: "2033-06-15", amount: 3_000, account: "a_1" },
        { id: "e_2", date: "2034-06-15", amount: 4_000, account: "a_1" },
        { id: "e_3", date: "2035-06-15", amount: 5_000, account: "a_1" },
        { id: "e_4", date: "2036-01-05", amount: 6_000, account: "a_1" },
      ],
    });
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);
    const row = drawdown.rows[0]!;
    const gross = Number(row.values["summary.portfolioWithdrawal"]);
    const attributedAmount = attributed(drawdown, 2036);

    expect(attributedAmount).toBe(15_000);
    expect(attributed(drawdown, 2037)).toBe(0);
    assertProofClose(
      Number(row.values["person.1.tax"]),
      directTax(gross - attributedAmount, 65),
      "owner tax on the un-attributed share",
      "tax",
    );
    assertProofClose(
      Number(row.values["person.2.tax"]),
      directTax(attributedAmount, 65),
      "contributor tax on the attributed share",
      "tax",
    );
    assertProofClose(
      Number(row.values["summary.tax"]),
      Number(row.values["person.1.tax"]) +
        Number(row.values["person.2.tax"]),
      "household tax is the sum of the two returns",
      "tax",
    );
    assertProofClose(
      Number(row.values["person.1.netIncome"]) +
        Number(row.values["person.2.netIncome"]),
      Number(row.values["summary.netIncome"]),
      "per-person net income sums to the household",
      "money",
    );
  });

  it("carries attribution through the RRSP to RRIF conversion", () => {
    const scenario = twoPersonScenario({
      contributor: "person_2",
      planStartAge: 64,
      rrspConversionAge: 65,
      events: [
        { id: "e_1", date: "2034-06-15", amount: 5_000, account: "a_1" },
        { id: "e_2", date: "2035-01-05", amount: 6_000, account: "a_1" },
      ],
    });
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);

    expect(drawdown.rows[0]?.values["account.a_1.craMin"]).toBe(0);
    expect(attributed(drawdown, 2035)).toBe(0);
    expect(
      Number(drawdown.rows[1]?.values["account.a_1.craMin"]),
    ).toBeGreaterThan(11_000);
    expect(attributed(drawdown, 2036)).toBe(11_000);
  });

  it("applies pension splitting after attribution", () => {
    const scenario = twoPersonScenario({
      contributor: "person_2",
      planStartAge: 64,
      rrspConversionAge: 65,
      pensionSplit: {
        fromPersonId: "person_2",
        toPersonId: "person_1",
        percent: 0.5,
      },
      events: [
        { id: "e_1", date: "2034-06-15", amount: 5_000, account: "a_1" },
        { id: "e_2", date: "2035-01-05", amount: 6_000, account: "a_1" },
      ],
    });
    const projection = buildProjection(scenario, TODAY);
    const drawdown = buildDrawdown(scenario, TODAY, projection);
    const row = drawdown.rows[1]!;
    const minimum = Number(row.values["account.a_1.craMin"]);
    const attributedAmount = attributed(drawdown, 2036);
    const transfer = attributedAmount * 0.5;

    expect(attributedAmount).toBe(11_000);
    assertProofClose(
      Number(row.values["person.1.tax"]),
      directTax(minimum - attributedAmount + transfer, 65),
      "transferee tax after the split",
      "tax",
    );
    assertProofClose(
      Number(row.values["person.2.tax"]),
      directTax(attributedAmount - transfer, 65),
      "transferor tax after the split",
      "tax",
    );
  });
});

describe("spousal RRSP proof: GIS and survivor", () => {
  it("leaves total GIS unchanged for the same combined income", () => {
    const first: HouseholdTaxPerson = {
      id: "person_1",
      age: 70,
      netWorldIncome: 30_000,
      oasReceived: 8_000,
      eligiblePensionIncome: 0,
    };
    const second: HouseholdTaxPerson = {
      id: "person_2",
      age: 68,
      netWorldIncome: 20_000,
      oasReceived: 7_000,
      eligiblePensionIncome: 0,
    };
    const splitA = computeHouseholdTax({
      persons: [first, second],
      inflationFactor: 1,
      provinceCode: "ON",
      includeGis: true,
    });
    const splitB = computeHouseholdTax({
      persons: [
        { ...first, netWorldIncome: 20_000 },
        { ...second, netWorldIncome: 30_000 },
      ],
      inflationFactor: 1,
      provinceCode: "ON",
      includeGis: true,
    });

    assertProofClose(splitA.totalGis, splitB.totalGis, "GIS is combined");
    assertProofClose(
      splitA.totalGis,
      2 * (splitA.persons[0]?.gis ?? 0),
      "couple GIS is split equally",
    );
  });

  it("adds HBP repayments during drawdown to the attribution ledger", () => {
    const scenario = twoPersonScenario({
      contributor: "person_2",
      planStartAge: 64,
      rrspConversionAge: 71,
      person1EndAge: 95,
      person2EndAge: 95,
      cppOas: true,
      homePurchases: [
        {
          id: "h_1",
          date: "2034-06-15",
          program: "HBP",
          account: "a_1",
          amount: 20_000,
          repayment: { mode: "minimum" },
          repaymentAccount: "a_1",
        },
      ],
    });
    const home = buildHomeModel(scenario, TODAY);
    const projection = buildProjection(
      scenario,
      TODAY,
      undefined,
      home,
    );
    const drawdown = buildDrawdown(
      scenario,
      TODAY,
      projection,
      undefined,
      home,
    );
    const row = drawdown.rows.find(
      (entry) => entry.values["timeline.year"] === 2042,
    )!;

    expect(Number(row.values["account.a_1.craMin"])).toBeGreaterThan(0);
    expect(attributed(drawdown, 2042)).toBeGreaterThan(0);
  });

  it("stops attribution when the contributor dies first", () => {
    const scenario = twoPersonScenario({
      contributor: "person_2",
      planStartAge: 64,
      rrspConversionAge: 71,
      person1EndAge: 95,
      person2EndAge: 70,
      cppOas: true,
      homePurchases: [
        {
          id: "h_1",
          date: "2034-06-15",
          program: "HBP",
          account: "a_1",
          amount: 20_000,
          repayment: { mode: "minimum" },
          repaymentAccount: "a_1",
        },
      ],
    });
    const home = buildHomeModel(scenario, TODAY);
    const projection = buildProjection(
      scenario,
      TODAY,
      undefined,
      home,
    );
    const drawdown = buildDrawdown(
      scenario,
      TODAY,
      projection,
      undefined,
      home,
    );

    expect(drawdown.survivorStartCalendarYear).toBe(2042);
    const survivorRow = drawdown.rows.find(
      (row) => row.values["timeline.year"] === 2042,
    )!;
    expect(
      Number(survivorRow.values["account.a_1.craMin"]),
    ).toBeGreaterThan(0);
    expect(attributed(drawdown, 2042)).toBe(0);
    expect(attributed(drawdown, 2043)).toBe(0);
  });

  it("rolls the contributor and ledger into the survivor when the annuitant dies first", () => {
    const scenario = twoPersonScenario({
      contributor: "person_2",
      planStartAge: 64,
      rrspConversionAge: 71,
      person1EndAge: 70,
      person2EndAge: 95,
      cppOas: true,
      homePurchases: [
        {
          id: "h_1",
          date: "2034-06-15",
          program: "HBP",
          account: "a_1",
          amount: 20_000,
          repayment: { mode: "minimum" },
          repaymentAccount: "a_1",
        },
      ],
    });
    const home = buildHomeModel(scenario, TODAY);
    const projection = buildProjection(
      scenario,
      TODAY,
      undefined,
      home,
    );
    const drawdown = buildDrawdown(
      scenario,
      TODAY,
      projection,
      undefined,
      home,
    );
    const survivorRow = drawdown.rows.find(
      (row) => row.values["timeline.year"] === 2042,
    )!;

    expect(drawdown.survivorPersonId).toBe("person_2");
    expect(drawdown.accounts[0]?.contributorId).toBe("person_2");
    expect(attributed(drawdown, 2042)).toBe(0);
    expect(survivorRow.values["person.1.netIncome"]).toBe(0);
    expect(Number(survivorRow.values["person.2.netIncome"])).toBeGreaterThan(
      0,
    );
  });
});
