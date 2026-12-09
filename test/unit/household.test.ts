import { describe, expect, it } from "vitest";

import { createEmptyScenario } from "../../src/schema/defaults";
import {
  householdSchedule,
  householdScheduleProblem,
} from "../../src/model/household";

const TODAY = "2026-01-15";

function scenario() {
  return createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: "1970-06-15",
    province: "ON",
    lifJurisdiction: "ON",
  });
}

describe("household schedule", () => {
  it("starts a one-person plan at the person's drawdown year", () => {
    const base = scenario();
    const schedule = householdSchedule(base, TODAY);
    expect(schedule.staggered).toBe(false);
    expect(schedule.persons[0]?.firstYear).toBe(2036);
    expect(schedule.firstYear).toBe(2036);
  });

  it("allows two people who start in the same calendar year", () => {
    const base = scenario();
    const first = base.household.persons[0]!;
    const second = { ...first, id: "person_2" };
    const withCouple = {
      ...base,
      household: { ...base.household, persons: [first, second] },
    };
    const schedule = householdSchedule(withCouple, TODAY);
    expect(schedule.staggered).toBe(false);
    expect(householdScheduleProblem(withCouple, TODAY)).toBeNull();
  });

  it("reports staggered first drawdown years", () => {
    const base = scenario();
    const first = base.household.persons[0]!;
    const second = {
      ...first,
      id: "person_2",
      birthDate: "1975-06-15",
    };
    const withCouple = {
      ...base,
      household: { ...base.household, persons: [first, second] },
    };
    const schedule = householdSchedule(withCouple, TODAY);
    expect(schedule.staggered).toBe(true);
    expect(householdScheduleProblem(withCouple, TODAY)).toMatchObject({
      code: "staggeredRetirement",
    });
  });
});
