import type { Person, Scenario } from "../schema/scenario";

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
