import type { Scenario } from "../schema/scenario";
import {
  ageOnDate,
  ageOnJanuaryFirst,
  firstDrawdownYear as firstDrawdownCalendarYear,
} from "./dates";
import { primaryPerson } from "./household";
import { parseLocalDate } from "./parse";

export type PlanSchedule = {
  /** True once the person's age on `today` has reached `planStartAge`. */
  readonly retired: boolean;
  /**
   * First calendar year in the drawdown schedule. A retired plan starts on
   * January 1 of the next calendar year so the first row is a full year.
   */
  readonly firstDrawdownYear: number;
  /** Age on January 1 of `firstDrawdownYear`. */
  readonly startAge: number;
  readonly endAge: number;
  readonly yearCount: number;
};

/**
 * Resolve when drawdown starts and the ages that schedule uses. `today` is a
 * required input so the schedule never reads the wall clock.
 */
export function planSchedule(scenario: Scenario, today: string): PlanSchedule {
  const person = primaryPerson(scenario);
  const birthDate = parseLocalDate(person.birthDate);
  if (!birthDate) {
    throw new Error(`Invalid birthDate: ${person.birthDate}`);
  }
  const todayDate = parseLocalDate(today);
  if (!todayDate) {
    throw new Error(`Invalid today: ${today}`);
  }

  const planStartAge = person.planStartAge;
  const retired = ageOnDate(birthDate, todayDate) >= planStartAge;
  const firstDrawdownYear = retired
    ? todayDate.year + 1
    : firstDrawdownCalendarYear(birthDate, planStartAge);
  const startAge = ageOnJanuaryFirst(birthDate, firstDrawdownYear);
  const endAge = person.planEndAge;

  return {
    retired,
    firstDrawdownYear,
    startAge,
    endAge,
    yearCount: Math.max(1, endAge - startAge + 1),
  };
}
