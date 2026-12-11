import { describe, expect, it } from "vitest";

import {
  ageOnDate,
  ageOnJanuaryFirst,
  localDate,
} from "../../src/model/dates";
import { parseLocalDate } from "../../src/model/parse";
import { planSchedule } from "../../src/model/schedule";
import { createEmptyScenario } from "../../src/schema/defaults";
import type { Scenario } from "../../src/schema/scenario";

function scenario(options: {
  birthDate: string;
  planStartAge: number;
  planEndAge?: number;
}): Scenario {
  const base = createEmptyScenario({
    updatedAt: "2026-12-03T15:04:05-05:00",
    birthDate: options.birthDate,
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
          planStartAge: options.planStartAge,
          planEndAge: options.planEndAge ?? 95,
        },
      ],
    },
    accounts: [
      {
        id: "a_1",
        owner: "person_1",
        name: "RRSP",
        type: "RRSP",
        vehicle: "VEQT",
        startBalance: 100000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0.05,
      },
    ],
  };
}

describe("plan schedule specification", () => {
  it("computes age on a date across the birthday boundary", () => {
    const birthDate = parseLocalDate("1970-06-15");
    expect(birthDate).not.toBeNull();
    if (!birthDate) return;

    expect(ageOnDate(birthDate, localDate(2026, 6, 14))).toBe(55);
    expect(ageOnDate(birthDate, localDate(2026, 6, 15))).toBe(56);
    expect(ageOnDate(birthDate, localDate(2026, 6, 16))).toBe(56);
  });

  it("computes age on January 1 for both birthday boundaries", () => {
    const januaryFirst = parseLocalDate("1970-01-01");
    const decemberThirtyFirst = parseLocalDate("1970-12-31");
    expect(januaryFirst).not.toBeNull();
    expect(decemberThirtyFirst).not.toBeNull();
    if (!januaryFirst || !decemberThirtyFirst) return;

    expect(ageOnJanuaryFirst(januaryFirst, 2026)).toBe(56);
    expect(ageOnJanuaryFirst(decemberThirtyFirst, 2026)).toBe(55);
  });

  it("keeps a future plan on its natural drawdown year", () => {
    const schedule = planSchedule(
      scenario({ birthDate: "1970-06-15", planStartAge: 65 }),
      "2026-01-15",
    );
    expect(schedule).toEqual({
      retired: false,
      firstDrawdownYear: 2036,
      startAge: 65,
      endAge: 95,
      yearCount: 31,
    });
  });

  it("keeps an above-75 future plan on its natural drawdown year", () => {
    const schedule = planSchedule(
      scenario({ birthDate: "1948-03-10", planStartAge: 80 }),
      "2026-01-15",
    );
    expect(schedule).toEqual({
      retired: false,
      firstDrawdownYear: 2029,
      startAge: 80,
      endAge: 95,
      yearCount: 16,
    });
  });

  it("moves a retired plan to January of the next calendar year", () => {
    const schedule = planSchedule(
      scenario({
        birthDate: "1970-06-15",
        planStartAge: 50,
        planEndAge: 70,
      }),
      "2026-01-15",
    );
    expect(schedule).toEqual({
      retired: true,
      firstDrawdownYear: 2027,
      startAge: 56,
      endAge: 70,
      yearCount: 15,
    });
  });

  it("retires on the birthday once the plan-start age is reached", () => {
    const schedule = planSchedule(
      scenario({ birthDate: "1961-06-15", planStartAge: 65 }),
      "2026-06-15",
    );
    expect(schedule.retired).toBe(true);
    expect(schedule.firstDrawdownYear).toBe(2027);
    expect(schedule.startAge).toBe(65);
  });

  it("does not retire one day before the plan-start age", () => {
    const schedule = planSchedule(
      scenario({ birthDate: "1961-06-16", planStartAge: 65 }),
      "2026-06-15",
    );
    expect(schedule.retired).toBe(false);
    expect(schedule.firstDrawdownYear).toBe(2027);
    expect(schedule.startAge).toBe(65);
  });

  it("advances the start age for a January 1 birth", () => {
    const schedule = planSchedule(
      scenario({ birthDate: "1961-01-01", planStartAge: 65 }),
      "2026-01-01",
    );
    expect(schedule.retired).toBe(true);
    expect(schedule.firstDrawdownYear).toBe(2027);
    expect(schedule.startAge).toBe(66);
  });

  it("rejects an invalid today value", () => {
    expect(() =>
      planSchedule(
        scenario({ birthDate: "1970-06-15", planStartAge: 65 }),
        "not-a-date",
      ),
    ).toThrow();
  });
});
