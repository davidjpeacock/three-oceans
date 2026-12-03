import type { LifJurisdiction } from "./scenario";

/**
 * Maximum share of a LIRA that may be unlocked at maturity, by pension
 * jurisdiction. A cap can also depend on the conversion age, so read it through
 * `liraUnlockCapFor`.
 */
export const LIRA_UNLOCK_CAPS: Readonly<Record<LifJurisdiction, number>> = {
  AB: 0.5,
  BC: 0,
  MB: 1,
  NB: 0.25,
  NL: 0,
  NS: 0.5,
  NT: 0.5,
  NU: 0.5,
  ON: 0.5,
  PE: 0,
  QC: 0,
  SK: 1,
  YT: 0.5,
  FED: 0.5,
};

/**
 * Mirrors the v0.8.2 jurisdiction table. BC, NL, QC, and PE do not offer the
 * modelled unlock; the age gates are Ontario/Nova Scotia at 55, Alberta at 50,
 * Manitoba at 55 for 50% and 65 for 100%, Saskatchewan at 55, and the federal
 * jurisdictions at 55.
 */
export function liraUnlockCapFor(
  jurisdiction: LifJurisdiction,
  conversionAge: number,
): number {
  const atLeast = (age: number) => conversionAge >= age;

  switch (jurisdiction) {
    case "ON":
    case "NS":
      return atLeast(55) ? 0.5 : 0;
    case "AB":
      return atLeast(50) ? 0.5 : 0;
    case "MB":
      return atLeast(65) ? 1 : atLeast(55) ? 0.5 : 0;
    case "SK":
      return atLeast(55) ? 1 : 0;
    case "NB":
      return 0.25;
    case "FED":
    case "YT":
    case "NT":
    case "NU":
      return atLeast(55) ? 0.5 : 0;
    case "BC":
    case "NL":
    case "PE":
    case "QC":
      return 0;
  }
}
