import type { CapacityReport } from "../../model/capacity";
import { formatMoney } from "../format";

/**
 * The shortfall sentence. The denominator is the number of drawdown years, not
 * a lead time, so "not met in 2 of 27 drawdown years" cannot read as
 * "in two years".
 */
export function shortfallStatus(
  report: CapacityReport,
  drawdownYears: number,
): string {
  const target = formatMoney(report.targetIncome);
  const count = report.shortfalls.length;
  const age = report.firstShortfall
    ? Math.round(report.firstShortfall.age)
    : null;
  let sentence: string;

  if (drawdownYears <= 1) {
    sentence = `The ${target} target is not met in the drawdown year${
      age === null ? "" : `, at age ${age}`
    }.`;
  } else if (count >= drawdownYears) {
    sentence = `The ${target} target is not met in any of the ${drawdownYears} drawdown years.`;
  } else if (count === 1) {
    sentence = `The ${target} target is not met in 1 of the drawdown years${
      age === null ? "" : `, at age ${age}`
    }.`;
  } else {
    sentence = `The ${target} target is not met in ${count} of ${drawdownYears} drawdown years${
      age === null ? "" : `; the first is at age ${age}`
    }.`;
  }

  return `${sentence} The portfolio ends at ${formatMoney(
    report.endingBalance,
  )} in today's dollars.`;
}
