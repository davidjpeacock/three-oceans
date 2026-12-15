import { computeGis } from "./gis";
import {
  computeCanadianTaxAndClawback,
  type WithdrawalTaxShares,
} from "./tax";

/**
 * The caller supplies eligible pension income after the age rules have been
 * applied. This keeps the household engine independent of the drawdown sources
 * that determine which pension streams qualify in a given year.
 */
export type HouseholdTaxPerson = {
  readonly id: string;
  readonly age: number;
  readonly netWorldIncome: number;
  /** Net world income for the OAS recovery tax. Defaults to `netWorldIncome`. */
  readonly oasNetWorldIncome?: number;
  /**
   * Net world income for GIS before OAS is removed. Defaults to
   * `netWorldIncome`; RDSP payments and social assistance are excluded.
   */
  readonly gisNetWorldIncome?: number;
  /** Non-taxable cash counted in after-tax income, such as provincial support. */
  readonly nonTaxableIncome?: number;
  /**
   * Non-taxable withdrawal cash already received (for example, the RDSP basis
   * portion). Counted in after-tax income but in no benefit income test.
   */
  readonly taxFreeIncome?: number;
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
  /** Include non-taxable GIS in each person's after-tax net income. */
  readonly includeGis?: boolean;
};

export type HouseholdTaxPersonResult = {
  readonly id: string;
  readonly tax: number;
  readonly netIncome: number;
  readonly gis: number;
  readonly splitReceived: number;
  readonly splitTransferred: number;
};

export type HouseholdTaxResult = {
  readonly persons: readonly HouseholdTaxPersonResult[];
  readonly totalTax: number;
  readonly totalNetIncome: number;
  readonly totalGis: number;
  readonly splitTransferred: number;
};

/**
 * Compute each person's tax return and a household total. Pension splitting is
 * an explicit election: the transferor gives up a documented share of eligible
 * pension income and the transferee reports it. The model never chooses the
 * direction or percentage.
 *
 * The drawdown supplies each person's income and eligible pension amounts;
 * survivor years pass a zero return for the deceased and no split.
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
  /**
   * Optional spousal attribution: the first `room` dollars of the withdrawal
   * are reported by the contributor instead of the owner. `eligible` applies
   * to the attributed share only.
   */
  readonly attribution?: {
    readonly contributorId: string;
    readonly room: number;
    readonly eligible: boolean;
  };
  readonly nonCashTaxableIncome?: number;
  readonly includeGis?: boolean;
  /** How each gross withdrawal dollar affects the three income measures. */
  readonly withdrawalShares?: WithdrawalTaxShares;
};

/**
 * Find the gross withdrawal from one person's account that brings the household
 * after-tax income to `targetNet`, holding every other income fixed. The
 * withdrawal is added to the owner's income, and to eligible pension income
 * when the source qualifies for pension splitting. When an attribution block is
 * supplied, the first `room` dollars go to the contributor's return instead.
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
    attribution,
    nonCashTaxableIncome = 0,
    includeGis = false,
    withdrawalShares,
  } = input;
  const taxableShare = withdrawalShares?.taxableShare ?? 1;
  const oasShare = withdrawalShares?.oasShare ?? 1;
  const gisShare = withdrawalShares?.gisShare ?? 1;
  const owner = persons.find((person) => person.id === ownerId);
  if (!owner) throw new Error("The withdrawal owner is not in the household.");
  if (availableRoom <= 0) return 0;
  const attributedTo =
    attribution && attribution.contributorId !== ownerId
      ? attribution
      : null;
  if (
    attributedTo &&
    !persons.some((person) => person.id === attributedTo.contributorId)
  ) {
    throw new Error("The withdrawal contributor is not in the household.");
  }

  const netAt = (withdrawal: number): number => {
    const attributed = attributedTo
      ? Math.min(Math.max(0, attributedTo.room), withdrawal)
      : 0;
    const own = withdrawal - attributed;
    const adjusted = persons.map((person) => {
      const ownShare = person.id === ownerId ? own : 0;
      const attributedShare =
        attributedTo && person.id === attributedTo.contributorId
          ? attributed
          : 0;
      if (ownShare === 0 && attributedShare === 0) return person;
      const share = ownShare + attributedShare;
      return {
        ...person,
        netWorldIncome: person.netWorldIncome + share * taxableShare,
        oasNetWorldIncome:
          (person.oasNetWorldIncome ??
            person.netWorldIncome + (person.nonTaxableIncome ?? 0)) +
          share * oasShare,
        gisNetWorldIncome:
          (person.gisNetWorldIncome ?? person.netWorldIncome) +
          share * gisShare,
        eligiblePensionIncome:
          person.eligiblePensionIncome +
          (eligibleWithdrawal ? ownShare : 0) +
          (attributedTo?.eligible ? attributedShare : 0),
      };
    });
    return (
      computeHouseholdTax({
        persons: adjusted,
        inflationFactor,
        provinceCode,
        ...(split ? { split } : {}),
        includeGis,
      }).totalNetIncome -
      nonCashTaxableIncome +
      taxFreeNet +
      withdrawal * (1 - taxableShare)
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
  const {
    persons,
    inflationFactor,
    provinceCode,
    split,
    includeGis = false,
  } = input;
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

  const adjustedIncomes = persons.map((person) => {
    const splitTransferred =
      split && person.id === split.fromPersonId ? transfer : 0;
    const splitReceived =
      split && person.id === split.toPersonId ? transfer : 0;
    const splitAdjustment = -splitTransferred + splitReceived;
    return {
      person,
      splitReceived,
      splitTransferred,
      adjustedIncome: Math.max(0, person.netWorldIncome + splitAdjustment),
      adjustedOasIncome: Math.max(
        0,
        (person.oasNetWorldIncome ??
          person.netWorldIncome + (person.nonTaxableIncome ?? 0)) +
          splitAdjustment,
      ),
      adjustedGisIncome: Math.max(
        0,
        (person.gisNetWorldIncome ?? person.netWorldIncome) + splitAdjustment,
      ),
      nonTaxableIncome: person.nonTaxableIncome ?? 0,
      taxFreeIncome: person.taxFreeIncome ?? 0,
    };
  });

  const gisResult = includeGis
    ? computeGis(
        adjustedIncomes.map((entry) => ({
          id: entry.person.id,
          age: entry.person.age,
          oasReceived: entry.person.oasReceived,
          netWorldIncome: entry.adjustedGisIncome,
        })),
        inflationFactor,
      )
    : null;
  const gisById = new Map(
    gisResult?.persons.map((person) => [person.id, person.gis]) ?? [],
  );

  const results = adjustedIncomes.map((entry) => {
    const tax = computeCanadianTaxAndClawback({
      netWorldIncome: entry.adjustedIncome,
      oasNetWorldIncome: entry.adjustedOasIncome,
      oasReceived: entry.person.oasReceived,
      inflationFactor,
      provinceCode,
      age: entry.person.age,
    });
    const gis = gisById.get(entry.person.id) ?? 0;
    return {
      id: entry.person.id,
      tax,
      netIncome:
        entry.adjustedIncome -
        tax +
        gis +
        entry.nonTaxableIncome +
        entry.taxFreeIncome,
      gis,
      splitReceived: entry.splitReceived,
      splitTransferred: entry.splitTransferred,
    };
  });

  return {
    persons: results,
    totalTax: results.reduce((sum, person) => sum + person.tax, 0),
    totalNetIncome: results.reduce((sum, person) => sum + person.netIncome, 0),
    totalGis: results.reduce((sum, person) => sum + person.gis, 0),
    splitTransferred: transfer,
  };
}
