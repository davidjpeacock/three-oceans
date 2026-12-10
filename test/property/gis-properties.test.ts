import fc from "fast-check";
import { describe, it } from "vitest";

import { computeGis, type GisPerson } from "../../src/model/gis";
import { computeHouseholdTax } from "../../src/model/household-tax";
import { GIS_2026 } from "../../src/model/tax-config";
import { PROVINCE_CODES } from "../../src/schema/scenario";
import { assertClose, runProperty, sum } from "./property-helpers";

const person = (
  id: string,
  age: number,
  oasReceived: number,
  countableIncome: number,
): GisPerson => ({
  id,
  age,
  oasReceived,
  netWorldIncome: oasReceived + countableIncome,
});

const recipients = (persons: readonly GisPerson[]): GisPerson[] =>
  persons.filter((entry) => entry.age >= 65 && entry.oasReceived > 0.005);

function categoryMaximum(
  persons: readonly GisPerson[],
  inflationFactor: number,
): number {
  const recipientsCount = recipients(persons).length;
  if (recipientsCount === 0) return 0;
  if (persons.length === 1) {
    return GIS_2026.single.maxMonthly * 12 * inflationFactor;
  }
  if (recipientsCount === 2) {
    return (
      GIS_2026.coupleBothOas.maxMonthlyEach * 12 * inflationFactor * 2
    );
  }
  return GIS_2026.coupleOneOas.maxMonthly * 12 * inflationFactor;
}

const age = fc.integer({ min: 55, max: 95 });
const oas = fc.double({
  min: 0,
  max: 20_000,
  noNaN: true,
  noDefaultInfinity: true,
});
const countable = fc.double({
  min: 0,
  max: 200_000,
  noNaN: true,
  noDefaultInfinity: true,
});
const inflation = fc.double({
  min: 0.5,
  max: 2,
  noNaN: true,
  noDefaultInfinity: true,
});

const singleCase = fc
  .record({ age, oas, countable, inflation })
  .map((generated) => ({
    persons: [
      person("p1", generated.age, generated.oas, generated.countable),
    ],
    inflation: generated.inflation,
  }));

const coupleCase = fc
  .record({
    age1: age,
    age2: age,
    oas1: oas,
    oas2: oas,
    countable1: countable,
    countable2: countable,
    inflation,
  })
  .map((generated) => ({
    persons: [
      person("p1", generated.age1, generated.oas1, generated.countable1),
      person("p2", generated.age2, generated.oas2, generated.countable2),
    ],
    inflation: generated.inflation,
  }));

const caseArbitrary = fc.oneof(singleCase, coupleCase);

describe("GIS property invariants", () => {
  it("is finite, non-negative, and bounded by the active category", () => {
    runProperty(
      fc.property(caseArbitrary, ({ persons, inflation: factor }) => {
        const result = computeGis(persons, factor);
        const maximum = categoryMaximum(persons, factor);
        assertClose(
          sum(result.persons.map((entry) => entry.gis)),
          result.total,
          "GIS person sum",
          1e-9,
        );
        result.persons.forEach((entry) => {
          if (!Number.isFinite(entry.gis) || entry.gis < -1e-9) {
            throw new Error(`invalid GIS amount: ${entry.gis}`);
          }
          if (entry.gis > maximum + 1e-6) {
            throw new Error(
              `GIS amount ${entry.gis} exceeds category maximum ${maximum}`,
            );
          }
        });
        if (result.total > maximum + 1e-6) {
          throw new Error(
            `GIS total ${result.total} exceeds category maximum ${maximum}`,
          );
        }
      }),
    );
  });

  it("does not increase when countable income rises", () => {
    runProperty(
      fc.property(caseArbitrary, countable, (input, extra) => {
        const higher = input.persons.map((entry) => ({
          ...entry,
          netWorldIncome: entry.netWorldIncome + extra,
        }));
        const low = computeGis(input.persons, input.inflation).total;
        const high = computeGis(higher, input.inflation).total;
        if (high > low + 1e-6) {
          throw new Error(`GIS rose with income: ${low} to ${high}`);
        }
      }),
    );
  });

  it("excludes OAS from the income test", () => {
    const recipientCase = fc.record({
      age: fc.integer({ min: 65, max: 95 }),
      oas: fc.double({
        min: 1,
        max: 20_000,
        noNaN: true,
        noDefaultInfinity: true,
      }),
      countable,
      inflation,
    });

    runProperty(
      fc.property(recipientCase, fc.integer({ min: 0, max: 20_000 }), (input, shift) => {
        const base = [
          person("p1", input.age, input.oas, input.countable),
        ];
        const shifted = [
          person("p1", input.age, input.oas + shift, input.countable),
        ];
        assertClose(
          computeGis(shifted, input.inflation).total,
          computeGis(base, input.inflation).total,
          "OAS exclusion",
          1e-9,
        );
      }),
    );
  });

  it("pays nothing before 65 or without OAS", () => {
    runProperty(
      fc.property(
        fc.integer({ min: 55, max: 64 }),
        fc.double({
          min: 0,
          max: 20_000,
          noNaN: true,
          noDefaultInfinity: true,
        }),
        countable,
        inflation,
        (underAge, oasReceived, income, factor) => {
          const result = computeGis(
            [person("p1", underAge, oasReceived, income)],
            factor,
          );
          if (result.total !== 0) {
            throw new Error(`GIS paid before 65: ${result.total}`);
          }
        },
      ),
    );

    runProperty(
      fc.property(
        fc.integer({ min: 65, max: 95 }),
        countable,
        inflation,
        (ageAtLeast65, income, factor) => {
          const result = computeGis(
            [person("p1", ageAtLeast65, 0, income)],
            factor,
          );
          if (result.total !== 0) {
            throw new Error(`GIS paid without OAS: ${result.total}`);
          }
        },
      ),
    );
  });

  it("reaches zero at or above the income cutoff", () => {
    runProperty(
      fc.property(
        fc.integer({ min: 65, max: 95 }),
        fc.double({
          min: 1,
          max: 20_000,
          noNaN: true,
          noDefaultInfinity: true,
        }),
        inflation,
        (ageAtLeast65, oasReceived, factor) => {
          const cutoff = GIS_2026.single.incomeCutoff * factor;
          [cutoff, cutoff + 100].forEach((income) => {
            const result = computeGis(
              [person("p1", ageAtLeast65, oasReceived, income)],
              factor,
            );
            assertClose(
              result.total,
              0,
              `GIS at income ${income}`,
              1e-6,
            );
          });
        },
      ),
    );
  });

  it("phases out linearly between the maximum and cutoff", () => {
    runProperty(
      fc.property(
        fc.integer({ min: 65, max: 95 }),
        fc.double({
          min: 1,
          max: 20_000,
          noNaN: true,
          noDefaultInfinity: true,
        }),
        fc.double({
          min: 0,
          max: 1,
          noNaN: true,
          noDefaultInfinity: true,
        }),
        inflation,
        (ageAtLeast65, oasReceived, share, factor) => {
          const maximum = GIS_2026.single.maxMonthly * 12 * factor;
          const cutoff = GIS_2026.single.incomeCutoff * factor;
          const result = computeGis(
            [person("p1", ageAtLeast65, oasReceived, cutoff * share)],
            factor,
          );
          assertClose(
            result.total,
            maximum * (1 - share),
            "GIS phase-out",
            1e-6,
          );
        },
      ),
    );
  });

  it("is non-taxable in the household return", () => {
    runProperty(
      fc.property(
        fc.array(
          fc.record({
            age,
            oas,
            countable,
          }),
          { minLength: 1, maxLength: 2 },
        ),
        fc.constantFrom(...PROVINCE_CODES),
        inflation,
        (entries, provinceCode, factor) => {
          const persons = entries.map((entry, index) => ({
            id: `p${index + 1}`,
            age: entry.age,
            netWorldIncome: entry.oas + entry.countable,
            oasReceived: entry.oas,
            eligiblePensionIncome: 0,
          }));
          const withoutGis = computeHouseholdTax({
            persons,
            inflationFactor: factor,
            provinceCode,
          });
          const withGis = computeHouseholdTax({
            persons,
            inflationFactor: factor,
            provinceCode,
            includeGis: true,
          });

          assertClose(
            withGis.totalTax,
            withoutGis.totalTax,
            "GIS tax neutrality",
            1e-9,
          );
          assertClose(
            withGis.totalNetIncome - withoutGis.totalNetIncome,
            withGis.totalGis,
            "GIS net addition",
            1e-9,
          );
          withGis.persons.forEach((entry, index) => {
            assertClose(
              entry.tax,
              withoutGis.persons[index]?.tax ?? 0,
              "per-person GIS tax neutrality",
              1e-9,
            );
            assertClose(
              entry.netIncome - (withoutGis.persons[index]?.netIncome ?? 0),
              entry.gis,
              "per-person GIS net addition",
              1e-9,
            );
          });
        },
      ),
    );
  });
});
