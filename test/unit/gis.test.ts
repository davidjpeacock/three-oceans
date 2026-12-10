import { describe, expect, it } from "vitest";

import { computeGis } from "../../src/model/gis";
import { GIS_2026 } from "../../src/model/tax-config";

const annual = (monthly: number) => monthly * 12;

describe("Guaranteed Income Supplement", () => {
  it("pays the single maximum with no countable income", () => {
    const result = computeGis(
      [{ id: "p1", age: 65, oasReceived: 9000, netWorldIncome: 9000 }],
      1,
    );
    expect(result.total).toBeCloseTo(annual(GIS_2026.single.maxMonthly), 6);
  });

  it("excludes OAS from the single income test", () => {
    const lowOas = computeGis(
      [{ id: "p1", age: 65, oasReceived: 5000, netWorldIncome: 9000 }],
      1,
    );
    const highOas = computeGis(
      [{ id: "p1", age: 65, oasReceived: 9000, netWorldIncome: 13000 }],
      1,
    );
    expect(lowOas.total).toBeCloseTo(highOas.total, 6);
  });

  it("phases the single benefit out at the income cutoff", () => {
    const cutoff = GIS_2026.single.incomeCutoff;
    const atCutoff = computeGis(
      [
        {
          id: "p1",
          age: 65,
          oasReceived: 9000,
          netWorldIncome: 9000 + cutoff,
        },
      ],
      1,
    );
    expect(atCutoff.total).toBeCloseTo(0, 6);

    const halfway = computeGis(
      [
        {
          id: "p1",
          age: 65,
          oasReceived: 9000,
          netWorldIncome: 9000 + cutoff / 2,
        },
      ],
      1,
    );
    expect(halfway.total).toBeCloseTo(
      annual(GIS_2026.single.maxMonthly) / 2,
      6,
    );
  });

  it("pays nothing before age 65 or without OAS", () => {
    expect(
      computeGis(
        [{ id: "p1", age: 64, oasReceived: 9000, netWorldIncome: 9000 }],
        1,
      ).total,
    ).toBe(0);
    expect(
      computeGis(
        [{ id: "p1", age: 70, oasReceived: 0, netWorldIncome: 9000 }],
        1,
      ).total,
    ).toBe(0);
  });

  it("splits the couple both-OAS maximum equally", () => {
    const result = computeGis(
      [
        {
          id: "p1",
          age: 65,
          oasReceived: 9000,
          netWorldIncome: 9000,
        },
        {
          id: "p2",
          age: 65,
          oasReceived: 9000,
          netWorldIncome: 9000,
        },
      ],
      1,
    );
    const each = annual(GIS_2026.coupleBothOas.maxMonthlyEach);
    expect(result.total).toBeCloseTo(each * 2, 6);
    expect(result.persons[0]?.gis).toBeCloseTo(each, 6);
    expect(result.persons[1]?.gis).toBeCloseTo(each, 6);
  });

  it("uses the one-OAS couple category for the OAS recipient only", () => {
    const result = computeGis(
      [
        {
          id: "p1",
          age: 70,
          oasReceived: 9000,
          netWorldIncome: 9000,
        },
        {
          id: "p2",
          age: 60,
          oasReceived: 0,
          netWorldIncome: 5000,
        },
      ],
      1,
    );
    const recipient = result.persons.find((person) => person.id === "p1");
    const partner = result.persons.find((person) => person.id === "p2");
    expect(recipient?.gis).toBeGreaterThan(0);
    expect(partner?.gis).toBe(0);
  });

  it("indexes the maximum and cutoff together", () => {
    const atOne = computeGis(
      [{ id: "p1", age: 65, oasReceived: 0, netWorldIncome: 0 }],
      1,
    );
    const atTwo = computeGis(
      [{ id: "p1", age: 65, oasReceived: 0, netWorldIncome: 0 }],
      2,
    );
    expect(atTwo.total).toBeCloseTo(atOne.total * 2, 6);
  });
});
