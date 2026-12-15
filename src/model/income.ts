import type {
  Account,
  Debts,
  Pension,
  Person,
  ProvincialDisabilitySupport,
  Scenario,
} from "../schema/scenario";
import {
  annualIncomeAmount,
  annualSalaryFromPeriod,
  monthlyPaymentEquivalent,
} from "./payments";

/**
 * Annual values derived from the raw inputs stored in the scenario. The
 * scenario keeps the amount and the unit the user entered; these helpers are
 * the only place the model converts them.
 */
export function annualCpp(person: Pick<Person, "cpp">): number {
  return annualIncomeAmount(person.cpp.baseAt65, person.cpp.unit);
}

export function annualOas(person: Pick<Person, "oas">): number {
  return annualIncomeAmount(person.oas.baseAt65, person.oas.unit);
}

export function annualCppDisability(
  person: Pick<Person, "cppDisability">,
): number {
  if (!person.cppDisability) return 0;
  return annualIncomeAmount(
    person.cppDisability.benefitAmount,
    person.cppDisability.benefitUnit,
  );
}

export function annualProvincialSupport(
  support: Pick<
    ProvincialDisabilitySupport,
    "benefitAmount" | "benefitUnit"
  >,
): number {
  return annualIncomeAmount(support.benefitAmount, support.benefitUnit);
}

export function annualDcSalary(
  account: Extract<Account, { type: "DC" }>,
): number {
  return annualSalaryFromPeriod(
    account.pensionableEarnings ?? 0,
    account.salaryFrequency,
  );
}

export function annualPensionBenefit(pension: Pension): number {
  return annualIncomeAmount(pension.benefitAmount, pension.benefitUnit);
}

export function annualPensionBridge(pension: Pension): number {
  return annualIncomeAmount(pension.bridgeTo65, pension.benefitUnit);
}

export function annualDesiredIncome(
  assumptions: Scenario["assumptions"],
): number {
  return annualIncomeAmount(
    assumptions.desiredAfterTaxIncome,
    assumptions.desiredIncomeUnit,
  );
}

export function monthlyDebtTopUp(debts: Debts): number {
  return monthlyPaymentEquivalent(debts.topUpAmount, debts.topUpFrequency);
}
