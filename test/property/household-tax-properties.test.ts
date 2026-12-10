import fc from "fast-check";
import { describe, it } from "vitest";

import {
  computeHouseholdTax,
  type HouseholdTaxPerson,
  type PensionSplit,
} from "../../src/model/household-tax";
import { PROVINCE_CODES } from "../../src/schema/scenario";
import { assertClose, runProperty, sum } from "./property-helpers";

const ages = fc.integer({ min: 55, max: 95 });
const income = fc.double({
  min: 0,
  max: 300_000,
  noNaN: true,
  noDefaultInfinity: true,
});
const share = fc.double({
  min: 0,
  max: 1,
  noNaN: true,
  noDefaultInfinity: true,
});
const inflation = fc.double({
  min: 0.5,
  max: 2,
  noNaN: true,
  noDefaultInfinity: true,
});
const province = fc.constantFrom(...PROVINCE_CODES);

const personCase = fc
  .record({ age: ages, income, oasShare: share, eligibleShare: share })
  .map(
    (generated): HouseholdTaxPerson => ({
      id: "p",
      age: generated.age,
      netWorldIncome: generated.income,
      oasReceived: generated.income * generated.oasShare,
      eligiblePensionIncome: generated.income * generated.eligibleShare,
    }),
  );

const withIds = (persons: HouseholdTaxPerson[]): HouseholdTaxPerson[] =>
  persons.map((person, index) => ({ ...person, id: `p${index + 1}` }));

const household = fc
  .array(personCase, { minLength: 1, maxLength: 2 })
  .map(withIds);

const percent = fc.double({
  min: 0,
  max: 0.5,
  noNaN: true,
  noDefaultInfinity: true,
});

function splitFor(
  persons: readonly HouseholdTaxPerson[],
  fromFirst: boolean,
  splitPercent: number,
): PensionSplit | null {
  if (persons.length < 2) return null;
  return {
    fromPersonId: fromFirst ? "p1" : "p2",
    toPersonId: fromFirst ? "p2" : "p1",
    percent: splitPercent,
  };
}

const inputCase = fc.record({
  persons: household,
  province,
  inflation,
  percent,
  fromFirst: fc.boolean(),
});

describe("household tax property invariants", () => {
  it("reports totals that equal the sum of the person returns", () => {
    runProperty(
      fc.property(inputCase, (input) => {
        const split = splitFor(input.persons, input.fromFirst, input.percent);
        const result = computeHouseholdTax({
          persons: input.persons,
          inflationFactor: input.inflation,
          provinceCode: input.province,
          ...(split ? { split } : {}),
        });

        assertClose(
          result.totalTax,
          sum(result.persons.map((entry) => entry.tax)),
          "household tax sum",
          1e-9,
        );
        assertClose(
          result.totalNetIncome,
          sum(result.persons.map((entry) => entry.netIncome)),
          "household net sum",
          1e-9,
        );
        assertClose(
          result.totalGis,
          sum(result.persons.map((entry) => entry.gis)),
          "household GIS sum",
          1e-9,
        );

        result.persons.forEach((entry, index) => {
          const person = input.persons[index];
          if (!person) throw new Error("missing person input");
          const adjustedIncome = Math.max(
            0,
            person.netWorldIncome -
              entry.splitTransferred +
              entry.splitReceived,
          );
          assertClose(
            entry.netIncome,
            adjustedIncome - entry.tax + entry.gis,
            "person net identity",
            1e-9,
          );
          if (
            !Number.isFinite(entry.tax) ||
            entry.tax < -1e-9 ||
            entry.gis < -1e-9 ||
            entry.netIncome < -1e-9
          ) {
            throw new Error("negative or non-finite household result");
          }
        });
      }),
    );
  });

  it("moves exactly the elected split share between the two returns", () => {
    runProperty(
      fc.property(
        household,
        province,
        inflation,
        percent,
        fc.boolean(),
        (persons, provinceCode, factor, splitPercent, fromFirst) => {
          if (persons.length !== 2) return;
          const split = splitFor(persons, fromFirst, splitPercent);
          if (!split) return;
          const result = computeHouseholdTax({
            persons,
            inflationFactor: factor,
            provinceCode,
            split,
          });
          const from = persons.find(
            (entry) => entry.id === split.fromPersonId,
          );
          if (!from) throw new Error("missing transferor");
          const expected =
            Math.max(0, from.eligiblePensionIncome) * split.percent;

          assertClose(
            result.splitTransferred,
            expected,
            "household split transfer",
            1e-9,
          );
          assertClose(
            sum(result.persons.map((entry) => entry.splitReceived)),
            expected,
            "split received total",
            1e-9,
          );
          assertClose(
            sum(result.persons.map((entry) => entry.splitTransferred)),
            expected,
            "split transferred total",
            1e-9,
          );

          result.persons.forEach((entry) => {
            if (entry.id === split.fromPersonId) {
              assertClose(
                entry.splitTransferred,
                expected,
                "transferor share",
                1e-9,
              );
              assertClose(entry.splitReceived, 0, "transferor receipt", 1e-9);
            } else if (entry.id === split.toPersonId) {
              assertClose(
                entry.splitReceived,
                expected,
                "transferee share",
                1e-9,
              );
              assertClose(
                entry.splitTransferred,
                0,
                "transferee transfer",
                1e-9,
              );
            } else {
              assertClose(entry.splitReceived, 0, "unrelated receipt", 1e-9);
              assertClose(
                entry.splitTransferred,
                0,
                "unrelated transfer",
                1e-9,
              );
            }
          });

          const adjustedTotal = sum(
            result.persons.map((entry, index) =>
              Math.max(
                0,
                (persons[index]?.netWorldIncome ?? 0) -
                  entry.splitTransferred +
                  entry.splitReceived,
              ),
            ),
          );
          assertClose(
            adjustedTotal,
            sum(persons.map((entry) => entry.netWorldIncome)),
            "split income conservation",
            1e-9,
          );
        },
      ),
    );
  });

  it("leaves split fields at zero when no election is supplied", () => {
    runProperty(
      fc.property(household, province, inflation, (persons, provinceCode, factor) => {
        const result = computeHouseholdTax({
          persons,
          inflationFactor: factor,
          provinceCode,
        });
        result.persons.forEach((entry) => {
          assertClose(entry.splitReceived, 0, "unexpected split receipt", 1e-9);
          assertClose(
            entry.splitTransferred,
            0,
            "unexpected split transfer",
            1e-9,
          );
        });
        assertClose(result.splitTransferred, 0, "unexpected split total", 1e-9);
      }),
    );
  });
});
