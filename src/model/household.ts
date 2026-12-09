import {
  ageOnDate,
  ageOnJanuaryFirst,
  firstDrawdownYear,
} from "./dates";
import { parseLocalDate } from "./parse";
import type {
  Person,
  Scenario,
  ValidationProblem,
} from "../schema/scenario";

/**
 * The stage-1 model stores one person. Stage 2 will use the full persons array
 * and this accessor becomes the person-one shortcut for single-person paths.
 */
export function primaryPerson(scenario: Scenario): Person {
  const person = scenario.household.persons[0];
  if (!person) {
    throw new Error("A scenario must contain at least one person.");
  }
  return person;
}

export function householdProvince(
  scenario: Scenario,
): Scenario["household"]["province"] {
  return scenario.household.province;
}

export type PersonSchedule = {
  readonly person: Person;
  readonly firstYear: number;
  readonly endYear: number;
  readonly startAge: number;
  readonly retired: boolean;
};

export type HouseholdSchedule = {
  readonly persons: readonly PersonSchedule[];
  readonly firstYear: number;
  readonly endYear: number;
  /** True when the people do not start drawdown in the same calendar year. */
  readonly staggered: boolean;
  readonly retired: boolean;
};

export function householdSchedule(
  scenario: Scenario,
  today: string,
): HouseholdSchedule {
  const todayDate = parseLocalDate(today);
  if (!todayDate) {
    throw new Error(`Invalid today: ${today}`);
  }

  const persons = scenario.household.persons.map((person) => {
    const birthDate = parseLocalDate(person.birthDate);
    if (!birthDate) {
      throw new Error(`Invalid birthDate: ${person.birthDate}`);
    }
    const retired = ageOnDate(birthDate, todayDate) >= person.planStartAge;
    const firstYear = retired
      ? todayDate.year + 1
      : firstDrawdownYear(birthDate, person.planStartAge);
    const startAge = ageOnJanuaryFirst(birthDate, firstYear);
    return {
      person,
      firstYear,
      endYear: firstYear + (person.planEndAge - startAge),
      startAge,
      retired,
    };
  });
  const firstYear = Math.min(...persons.map((entry) => entry.firstYear));
  const endYear = Math.max(...persons.map((entry) => entry.endYear));
  return {
    persons,
    firstYear,
    endYear,
    staggered: new Set(persons.map((entry) => entry.firstYear)).size > 1,
    retired: persons.every((entry) => entry.retired),
  };
}

export function householdScheduleProblem(
  scenario: Scenario,
  today: string,
): ValidationProblem | null {
  if (!householdSchedule(scenario, today).staggered) return null;
  return {
    path: "household.persons",
    message:
      "Both people must start drawdown in the same calendar year in this stage.",
    code: "staggeredRetirement",
  };
}
