import { describe, expect, it } from "vitest";

import {
  computeHouseholdTax,
  solveHouseholdGrossNeededForNet,
  type HouseholdTaxPerson,
} from "../../src/model/household-tax";
import { computeCanadianTaxAndClawback } from "../../src/model/tax";
import { assertProofClose } from "./tolerance";

const basePerson = (
  overrides: Partial<HouseholdTaxPerson> = {},
): HouseholdTaxPerson => ({
  id: "person_1",
  age: 70,
  netWorldIncome: 80_000,
  oasReceived: 8_000,
  eligiblePensionIncome: 30_000,
  ...overrides,
});

const directTax = (
  income: number,
  age: number,
  oas: number,
): number =>
  computeCanadianTaxAndClawback({
    netWorldIncome: income,
    oasReceived: oas,
    inflationFactor: 1,
    provinceCode: "ON",
    age,
  });

describe("household tax proof: per-person returns", () => {
  it("matches the single-person tax function when there is one person", () => {
    const person = basePerson();
    const result = computeHouseholdTax({
      persons: [person],
      inflationFactor: 1,
      provinceCode: "ON",
    });

    assertProofClose(result.totalTax, directTax(80_000, 70, 8_000), "single person tax");
    assertProofClose(result.totalNetIncome, 80_000 - result.totalTax, "single person net");
  });

  it("adds non-taxable GIS without changing tax", () => {
    const persons = [
      basePerson({
        netWorldIncome: 20_000,
        oasReceived: 8_000,
        eligiblePensionIncome: 0,
      }),
      basePerson({
        id: "person_2",
        age: 68,
        netWorldIncome: 15_000,
        oasReceived: 7_000,
        eligiblePensionIncome: 0,
      }),
    ];
    const without = computeHouseholdTax({
      persons,
      inflationFactor: 1,
      provinceCode: "ON",
    });
    const withGis = computeHouseholdTax({
      persons,
      inflationFactor: 1,
      provinceCode: "ON",
      includeGis: true,
    });

    expect(withGis.totalGis).toBeGreaterThan(0);
    assertProofClose(withGis.totalTax, without.totalTax, "GIS does not add tax");
    assertProofClose(
      withGis.totalNetIncome - without.totalNetIncome,
      withGis.totalGis,
      "GIS adds to net income",
    );
    assertProofClose(
      withGis.persons.reduce((sum, person) => sum + person.gis, 0),
      withGis.totalGis,
      "per-person GIS sums to the total",
    );
  });

  it("pays GIS only to the OAS recipient in a one-OAS couple", () => {
    const persons = [
      basePerson({
        age: 70,
        netWorldIncome: 20_000,
        oasReceived: 8_000,
        eligiblePensionIncome: 0,
      }),
      basePerson({
        id: "person_2",
        age: 60,
        netWorldIncome: 10_000,
        oasReceived: 0,
        eligiblePensionIncome: 0,
      }),
    ];
    const result = computeHouseholdTax({
      persons,
      inflationFactor: 1,
      provinceCode: "ON",
      includeGis: true,
    });
    expect(
      result.persons.find((person) => person.id === "person_1")?.gis,
    ).toBeGreaterThan(0);
    expect(
      result.persons.find((person) => person.id === "person_2")?.gis,
    ).toBe(0);
  });

  it("sums two returns without splitting", () => {
    const first = basePerson();
    const second = basePerson({
      id: "person_2",
      age: 67,
      netWorldIncome: 24_000,
      oasReceived: 6_000,
      eligiblePensionIncome: 0,
    });
    const result = computeHouseholdTax({
      persons: [first, second],
      inflationFactor: 1,
      provinceCode: "ON",
    });

    const expectedTax =
      directTax(first.netWorldIncome, first.age, first.oasReceived) +
      directTax(second.netWorldIncome, second.age, second.oasReceived);
    assertProofClose(result.totalTax, expectedTax, "unsplit household tax");
    assertProofClose(
      result.totalNetIncome,
      first.netWorldIncome + second.netWorldIncome - result.totalTax,
      "unsplit household net",
    );
  });
});

describe("household tax proof: spousal attribution", () => {
  it("routes the first attributed dollars to the contributor before the target check", () => {
    const owner: HouseholdTaxPerson = {
      id: "person_1",
      age: 65,
      netWorldIncome: 20_000,
      oasReceived: 0,
      eligiblePensionIncome: 0,
    };
    const contributor: HouseholdTaxPerson = {
      id: "person_2",
      age: 65,
      netWorldIncome: 10_000,
      oasReceived: 0,
      eligiblePensionIncome: 0,
    };
    const targetNet = 50_000;
    const withdrawal = solveHouseholdGrossNeededForNet({
      persons: [owner, contributor],
      targetNet,
      taxFreeNet: 0,
      ownerId: owner.id,
      availableRoom: 100_000,
      inflationFactor: 1,
      provinceCode: "ON",
      eligibleWithdrawal: false,
      attribution: {
        contributorId: contributor.id,
        room: 5_000,
        eligible: false,
      },
    });
    const attributed = Math.min(withdrawal, 5_000);
    const expected = computeHouseholdTax({
      persons: [
        { ...owner, netWorldIncome: owner.netWorldIncome + withdrawal - attributed },
        {
          ...contributor,
          netWorldIncome: contributor.netWorldIncome + attributed,
        },
      ],
      inflationFactor: 1,
      provinceCode: "ON",
    });

    expect(attributed).toBe(5_000);
    assertProofClose(
      expected.totalNetIncome,
      targetNet,
      "attributed gross-up meets the target",
      "bisectionNet",
    );
  });

  it("does not attribute past the window and leaves the rest with the owner", () => {
    const owner: HouseholdTaxPerson = {
      id: "person_1",
      age: 65,
      netWorldIncome: 20_000,
      oasReceived: 0,
      eligiblePensionIncome: 0,
    };
    const contributor: HouseholdTaxPerson = {
      id: "person_2",
      age: 65,
      netWorldIncome: 10_000,
      oasReceived: 0,
      eligiblePensionIncome: 0,
    };
    const targetNet = 50_000;
    const withdrawal = solveHouseholdGrossNeededForNet({
      persons: [owner, contributor],
      targetNet,
      taxFreeNet: 0,
      ownerId: owner.id,
      availableRoom: 100_000,
      inflationFactor: 1,
      provinceCode: "ON",
      eligibleWithdrawal: false,
      attribution: {
        contributorId: contributor.id,
        room: 0,
        eligible: false,
      },
    });
    const expected = computeHouseholdTax({
      persons: [
        {
          ...owner,
          netWorldIncome: owner.netWorldIncome + withdrawal,
        },
        contributor,
      ],
      inflationFactor: 1,
      provinceCode: "ON",
    });

    assertProofClose(
      expected.totalNetIncome,
      targetNet,
      "owner-only gross-up meets the target",
      "bisectionNet",
    );
  });
});

describe("household tax proof: pension splitting", () => {
  it("moves the chosen share of eligible pension income to the other return", () => {
    const first = basePerson();
    const second = basePerson({
      id: "person_2",
      age: 67,
      netWorldIncome: 24_000,
      oasReceived: 6_000,
      eligiblePensionIncome: 0,
    });
    const result = computeHouseholdTax({
      persons: [first, second],
      inflationFactor: 1,
      provinceCode: "ON",
      split: {
        fromPersonId: "person_1",
        toPersonId: "person_2",
        percent: 0.5,
      },
    });

    expect(result.splitTransferred).toBe(15_000);
    const firstResult = result.persons.find((person) => person.id === "person_1");
    const secondResult = result.persons.find((person) => person.id === "person_2");
    expect(firstResult?.splitTransferred).toBe(15_000);
    expect(secondResult?.splitReceived).toBe(15_000);
    assertProofClose(
      firstResult?.tax ?? 0,
      directTax(80_000 - 15_000, 70, 8_000),
      "transferor tax",
    );
    assertProofClose(
      secondResult?.tax ?? 0,
      directTax(24_000 + 15_000, 67, 6_000),
      "transferee tax",
    );
    assertProofClose(
      result.totalTax,
      result.persons.reduce((sum, person) => sum + person.tax, 0),
      "household total tax",
    );
    assertProofClose(
      result.totalNetIncome,
      first.netWorldIncome + second.netWorldIncome - result.totalTax,
      "household net is unchanged by the split",
    );
  });

  it("supports a partial share and applies only to eligible pension income", () => {
    const person = basePerson({ eligiblePensionIncome: 10_000 });
    const result = computeHouseholdTax({
      persons: [
        person,
        basePerson({
          id: "person_2",
          netWorldIncome: 0,
          oasReceived: 0,
          eligiblePensionIncome: 0,
        }),
      ],
      inflationFactor: 1,
      provinceCode: "ON",
      split: {
        fromPersonId: "person_1",
        toPersonId: "person_2",
        percent: 0.25,
      },
    });

    expect(result.splitTransferred).toBe(2_500);
  });

  it("transfers nothing when the transferor has no eligible pension income", () => {
    const result = computeHouseholdTax({
      persons: [
        basePerson({ eligiblePensionIncome: 0 }),
        basePerson({
          id: "person_2",
          netWorldIncome: 0,
          oasReceived: 0,
          eligiblePensionIncome: 0,
        }),
      ],
      inflationFactor: 1,
      provinceCode: "ON",
      split: {
        fromPersonId: "person_1",
        toPersonId: "person_2",
        percent: 0.5,
      },
    });

    expect(result.splitTransferred).toBe(0);
    assertProofClose(
      result.persons[0]?.tax ?? 0,
      directTax(80_000, 70, 8_000),
      "no eligible pension tax",
    );
  });

  it("does not change the transferor's OAS received or the total income", () => {
    const result = computeHouseholdTax({
      persons: [
        basePerson({ netWorldIncome: 100_000, oasReceived: 8_000 }),
        basePerson({
          id: "person_2",
          netWorldIncome: 0,
          oasReceived: 0,
          eligiblePensionIncome: 0,
        }),
      ],
      inflationFactor: 1,
      provinceCode: "ON",
      split: {
        fromPersonId: "person_1",
        toPersonId: "person_2",
        percent: 0.5,
      },
    });

    expect(result.persons[0]?.splitTransferred).toBe(15_000);
    assertProofClose(
      result.totalNetIncome,
      100_000 - result.totalTax,
      "total net income after split",
    );
  });

  it("rejects invalid split directions and percentages", () => {
    const persons = [
      basePerson(),
      basePerson({ id: "person_2", eligiblePensionIncome: 0 }),
    ];
    const base = {
      persons,
      inflationFactor: 1,
      provinceCode: "ON",
    };

    expect(() =>
      computeHouseholdTax({
        ...base,
        split: {
          fromPersonId: "person_1",
          toPersonId: "person_1",
          percent: 0.5,
        },
      }),
    ).toThrow(RangeError);
    expect(() =>
      computeHouseholdTax({
        ...base,
        split: {
          fromPersonId: "person_1",
          toPersonId: "person_2",
          percent: 0.51,
        },
      }),
    ).toThrow(RangeError);
    expect(() =>
      computeHouseholdTax({
        ...base,
        split: {
          fromPersonId: "person_1",
          toPersonId: "person_2",
          percent: -0.01,
        },
      }),
    ).toThrow(RangeError);
    expect(() =>
      computeHouseholdTax({
        ...base,
        split: {
          fromPersonId: "person_1",
          toPersonId: "person_9",
          percent: 0.5,
        },
      }),
    ).toThrow("unknown person");
  });
});
