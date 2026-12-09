import type { LifJurisdiction } from "../../../src/schema/scenario";
import {
  LIF_ANCHORS,
  lifFamily,
  referenceCraRate,
} from "./lif";
import {
  referenceSolveGrossNeededForNet,
  referenceTax,
} from "./tax";

export type SimpleDrawdownYear = {
  readonly minimum: number;
  readonly maximum: number;
  readonly withdrawal: number;
  readonly endingBalance: number;
  readonly tax: number;
  readonly netIncome: number;
};

/**
 * Independent first-year drawdown for a single registered account with no
 * government benefits, OAS, or DB pension. With no OAS, the pre-clawback room is
 * the whole LIF/RRIF room, so the documented four-step sequence collapses to
 * `min(maximum, minimum + grossNeeded)`.
 */
export function referenceRrifYear(
  startBalance: number,
  age: number,
  targetNet: number,
  annualReturn: number,
  province: string,
): SimpleDrawdownYear {
  const minimum = Math.min(startBalance, startBalance * referenceCraRate(age));
  const maximum = startBalance;
  const grossNeeded =
    targetNet > 0
      ? referenceSolveGrossNeededForNet(
          minimum,
          0,
          targetNet,
          0,
          1,
          age,
          province,
        )
      : 0;
  const withdrawal = Math.min(maximum, minimum + grossNeeded);
  const endingBalance = Math.max(
    0,
    (startBalance - withdrawal) * (1 + annualReturn),
  );
  const tax = referenceTax(withdrawal, 0, 1, province, age);
  return {
    minimum,
    maximum,
    withdrawal,
    endingBalance,
    tax,
    netIncome: withdrawal - tax,
  };
}

export function referenceRrspYear(
  startBalance: number,
  age: number,
  targetNet: number,
  annualReturn: number,
  province: string,
  converted: boolean,
): SimpleDrawdownYear {
  if (converted) {
    return referenceRrifYear(
      startBalance,
      age,
      targetNet,
      annualReturn,
      province,
    );
  }

  const grossNeeded =
    targetNet > 0
      ? referenceSolveGrossNeededForNet(0, 0, targetNet, 0, 1, age, province)
      : 0;
  const withdrawal = Math.min(startBalance, grossNeeded);
  const endingBalance = Math.max(
    0,
    (startBalance - withdrawal) * (1 + annualReturn),
  );
  const tax = referenceTax(withdrawal, 0, 1, province, age);
  return {
    minimum: 0,
    maximum: startBalance,
    withdrawal,
    endingBalance,
    tax,
    netIncome: withdrawal - tax,
  };
}

export function referenceLifYear(
  startBalance: number,
  age: number,
  targetNet: number,
  annualReturn: number,
  province: string,
  jurisdiction: LifJurisdiction,
): SimpleDrawdownYear {
  const minimum = Math.min(startBalance, startBalance * referenceCraRate(age));
  const family = lifFamily(jurisdiction);
  const anchor = LIF_ANCHORS[family][age];
  if (anchor === undefined) {
    throw new Error(`No LIF anchor for age ${age} in family ${family}`);
  }
  const maximum = Math.min(startBalance, startBalance * anchor);
  const grossNeeded =
    targetNet > 0
      ? referenceSolveGrossNeededForNet(
          minimum,
          0,
          targetNet,
          0,
          1,
          age,
          province,
        )
      : 0;
  const withdrawal = Math.min(maximum, minimum + grossNeeded);
  const endingBalance = Math.max(
    0,
    (startBalance - withdrawal) * (1 + annualReturn),
  );
  const tax = referenceTax(withdrawal, 0, 1, province, age);
  return {
    minimum,
    maximum,
    withdrawal,
    endingBalance,
    tax,
    netIncome: withdrawal - tax,
  };
}

export function referenceTfsaYear(
  startBalance: number,
  targetNet: number,
  annualReturn: number,
): SimpleDrawdownYear {
  const withdrawal = Math.min(startBalance, Math.max(0, targetNet));
  return {
    minimum: 0,
    maximum: startBalance,
    withdrawal,
    endingBalance: Math.max(
      0,
      (startBalance - withdrawal) * (1 + annualReturn),
    ),
    tax: 0,
    netIncome: withdrawal,
  };
}
