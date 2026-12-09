import { computeCanadianTaxAndClawback } from "./tax";

/**
 * The caller supplies eligible pension income after the age rules have been
 * applied. This keeps the household engine independent of the drawdown sources
 * that determine which pension streams qualify in a given year.
 */
export type HouseholdTaxPerson = {
  readonly id: string;
  readonly age: number;
  readonly netWorldIncome: number;
  readonly oasReceived: number;
  readonly eligiblePensionIncome: number;
};

export type PensionSplit = {
  readonly fromPersonId: string;
  readonly toPersonId: string;
  /** Share of the transferor's eligible pension income, from 0 to 0.5. */
  readonly percent: number;
};

export type HouseholdTaxInput = {
  readonly persons: readonly HouseholdTaxPerson[];
  readonly inflationFactor: number;
  readonly provinceCode: string;
  readonly split?: PensionSplit | null;
};

export type HouseholdTaxPersonResult = {
  readonly id: string;
  readonly tax: number;
  readonly netIncome: number;
  readonly splitReceived: number;
  readonly splitTransferred: number;
};

export type HouseholdTaxResult = {
  readonly persons: readonly HouseholdTaxPersonResult[];
  readonly totalTax: number;
  readonly totalNetIncome: number;
  readonly splitTransferred: number;
};

/**
 * Compute each person's tax return and a household total. Pension splitting is
 * an explicit election: the transferor gives up a documented share of eligible
 * pension income and the transferee reports it. The model never chooses the
 * direction or percentage.
 *
 * This is the stage-2 tax foundation. It is not yet wired into drawdown or the
 * form; stage 2b supplies the per-person incomes and eligible pension amounts.
 */
export type HouseholdGrossUpInput = {
  readonly persons: readonly HouseholdTaxPerson[];
  readonly targetNet: number;
  readonly taxFreeNet: number;
  readonly ownerId: string;
  readonly availableRoom: number;
  readonly inflationFactor: number;
  readonly provinceCode: string;
  readonly split?: PensionSplit | null;
  readonly eligibleWithdrawal: boolean;
  readonly nonCashTaxableIncome?: number;
};

/**
 * Find the gross withdrawal from one person's account that brings the household
 * after-tax income to `targetNet`, holding every other income fixed. The
 * withdrawal is added to the owner's income, and to eligible pension income
 * when the source qualifies for pension splitting.
 */
export function solveHouseholdGrossNeededForNet(
  input: HouseholdGrossUpInput,
): number {
  const {
    persons,
    targetNet,
    taxFreeNet,
    ownerId,
    availableRoom,
    inflationFactor,
    provinceCode,
    split,
    eligibleWithdrawal,
    nonCashTaxableIncome = 0,
  } = input;
  const owner = persons.find((person) => person.id === ownerId);
  if (!owner) throw new Error("The withdrawal owner is not in the household.");
  if (availableRoom <= 0) return 0;

  const netAt = (withdrawal: number): number => {
    const adjusted = persons.map((person) =>
      person.id === ownerId
        ? {
            ...person,
            netWorldIncome: person.netWorldIncome + withdrawal,
            eligiblePensionIncome:
              person.eligiblePensionIncome +
              (eligibleWithdrawal ? withdrawal : 0),
          }
        : person,
    );
    return (
      computeHouseholdTax({
        persons: adjusted,
        inflationFactor,
        provinceCode,
        ...(split ? { split } : {}),
      }).totalNetIncome -
      nonCashTaxableIncome +
      taxFreeNet
    );
  };

  if (netAt(0) >= targetNet - 0.005) return 0;
  let low = 0;
  let high = availableRoom;
  if (netAt(high) < targetNet) return high;
  for (let iteration = 0; iteration < 40; iteration += 1) {
    const mid = 0.5 * (low + high);
    if (netAt(mid) < targetNet) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return 0.5 * (low + high);
}

export function computeHouseholdTax(
  input: HouseholdTaxInput,
): HouseholdTaxResult {
  const { persons, inflationFactor, provinceCode, split } = input;
  if (persons.length === 0) {
    throw new Error("A household must contain at least one person.");
  }

  let transfer = 0;
  if (split) {
    if (split.fromPersonId === split.toPersonId) {
      throw new RangeError("Pension splitting needs two different people.");
    }
    if (!Number.isFinite(split.percent) || split.percent < 0 || split.percent > 0.5) {
      throw new RangeError("Pension splitting must be between 0 and 50%.");
    }
    const from = persons.find((person) => person.id === split.fromPersonId);
    const to = persons.find((person) => person.id === split.toPersonId);
    if (!from || !to) {
      throw new Error("Pension splitting references an unknown person.");
    }
    transfer = Math.max(0, from.eligiblePensionIncome) * split.percent;
  }

  const results = persons.map((person) => {
    const splitTransferred =
      split && person.id === split.fromPersonId ? transfer : 0;
    const splitReceived =
      split && person.id === split.toPersonId ? transfer : 0;
    const adjustedIncome = Math.max(
      0,
      person.netWorldIncome - splitTransferred + splitReceived,
    );
    const tax = computeCanadianTaxAndClawback({
      netWorldIncome: adjustedIncome,
      oasReceived: person.oasReceived,
      inflationFactor,
      provinceCode,
      age: person.age,
    });
    return {
      id: person.id,
      tax,
      netIncome: adjustedIncome - tax,
      splitReceived,
      splitTransferred,
    };
  });

  return {
    persons: results,
    totalTax: results.reduce((sum, person) => sum + person.tax, 0),
    totalNetIncome: results.reduce((sum, person) => sum + person.netIncome, 0),
    splitTransferred: transfer,
  };
}
