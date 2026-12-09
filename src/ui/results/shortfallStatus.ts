import type { CapacityReport } from "../../model/capacity";
import type { Formatters } from "../format";
import type { Messages } from "../i18n/messages";

/**
 * The shortfall sentence. The denominator is the number of drawdown years, not
 * a lead time, so "not met in 2 of 27 drawdown years" cannot read as
 * "in two years".
 */
export function shortfallStatus(
  report: CapacityReport,
  drawdownYears: number,
  messages: Messages,
  format: Formatters,
): string {
  const target = format.money(report.targetIncome);
  const count = report.shortfalls.length;
  const age = report.firstShortfall
    ? Math.round(report.firstShortfall.age)
    : null;
  const copy = messages.capacity.shortfall;
  let sentence: string;

  if (report.hasDebtTarget) {
    if (drawdownYears <= 1) {
      sentence = copy.steppedOneYear(age);
    } else if (count >= drawdownYears) {
      sentence = copy.steppedAnyYear(drawdownYears);
    } else if (count === 1) {
      sentence = copy.steppedOneOf(age);
    } else {
      sentence = copy.steppedCountOf(count, drawdownYears, age);
    }
  } else if (drawdownYears <= 1) {
    sentence = copy.oneYear(target, age);
  } else if (count >= drawdownYears) {
    sentence = copy.anyYear(target, drawdownYears);
  } else if (count === 1) {
    sentence = copy.oneOf(target, age);
  } else {
    sentence = copy.countOf(target, count, drawdownYears, age);
  }

  const oneOff = report.firstShortfall?.oneOffExpense ?? 0;
  const cause =
    oneOff > 0.005
      ? ` ${copy.oneOffCause(format.money(oneOff))}`
      : "";

  return `${sentence}${cause} ${copy.endsAt(format.money(report.endingBalance))}`;
}
