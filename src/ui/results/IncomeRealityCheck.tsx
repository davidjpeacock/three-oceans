import type { CapacityReport } from "../../model/capacity";
import type { Formatters } from "../format";
import { useFormatters, useMessages } from "../i18n/context";
import type { Messages } from "../i18n/messages";
import type { ScenarioView } from "./buildView";
import { shortfallStatus } from "./shortfallStatus";
import styles from "./IncomeRealityCheck.module.css";

function contributionCopy(
  report: CapacityReport,
  copy: Messages["capacity"],
  format: Formatters,
): string {
  if (report.meetsTarget) {
    return copy.noExtraContributions;
  }
  const solve = report.contributions;
  if (!solve.hasContributions) {
    return copy.noContributions;
  }
  if (!solve.reachable) {
    return copy.contributionsCapped;
  }
  return copy.addMonthly(
    format.money(solve.extraMonthly),
    format.money(solve.requiredMonthly),
  );
}

function returnCopy(
  report: CapacityReport,
  copy: Messages["capacity"],
  format: Formatters,
): string {
  if (report.meetsTarget) {
    return copy.noReturnChange;
  }
  const solve = report.returns;
  if (!solve.hasReturns) {
    return copy.noReturns;
  }
  if (!solve.reachable) {
    return copy.returnsUnreachable;
  }
  return copy.addReturn(format.percent(solve.requiredDelta));
}

function incomeCopy(
  report: CapacityReport,
  copy: Messages["capacity"],
  format: Formatters,
): string {
  if (report.meetsTarget) {
    const surplus = Math.abs(report.targetGap);
    if (surplus < 1) {
      return copy.incomeMatches(format.money(report.targetIncome));
    }
    return copy.incomeAbove(
      format.money(surplus),
      format.money(report.targetIncome),
    );
  }
  return copy.incomeGap(
    format.money(report.targetIncome),
    format.money(report.sustainableIncome),
    format.money(Math.abs(report.targetGap)),
  );
}

function DetailBody({
  report,
  taxYear,
}: {
  readonly report: CapacityReport;
  readonly taxYear: number;
}) {
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.capacity;

  return (
    <>
      <dl className={styles.list}>
        <div className={styles.row}>
          <dt>{copy.contributions}</dt>
          <dd>{contributionCopy(report, copy, format)}</dd>
        </div>
        <div className={styles.row}>
          <dt>{copy.return}</dt>
          <dd>{returnCopy(report, copy, format)}</dd>
        </div>
        <div className={styles.row}>
          <dt>{copy.income}</dt>
          <dd>{incomeCopy(report, copy, format)}</dd>
        </div>
      </dl>
      <p className={styles.assumptions}>
        {copy.assumptions(taxYear, report.planEndAge)}
      </p>
    </>
  );
}

function Status({
  report,
  drawdownYears,
}: {
  readonly report: CapacityReport;
  readonly drawdownYears: number;
}) {
  const messages = useMessages();
  const format = useFormatters();

  if (!report.hasTarget) {
    return <p className={styles.note}>{messages.capacity.noTarget}</p>;
  }

  if (report.meetsTarget) {
    return (
      <p className={`${styles.status} ${styles.met}`}>
        {report.hasDebtTarget
          ? messages.capacity.targetMetWithDebt(
              format.money(report.targetIncome),
              report.planEndAge,
            )
          : messages.capacity.targetMet(
              format.money(report.targetIncome),
              report.planEndAge,
            )}
      </p>
    );
  }

  return (
    <p className={`${styles.status} ${styles.short}`}>
      {shortfallStatus(report, drawdownYears, messages, format)}
    </p>
  );
}

/**
 * Derived output under the summary cards: the sustainable after-tax income and,
 * when a target is set, what changing contributions, returns, or the target
 * would do. It describes mechanics only and never advises a product or vehicle.
 */
export function IncomeRealityCheck({
  view,
}: {
  readonly view: ScenarioView;
}) {
  const messages = useMessages();
  const format = useFormatters();
  const report = view.capacity;
  if (!report) return null;

  const copy = messages.capacity;

  return (
    <section className={styles.block} aria-labelledby="income-reality-heading">
      <header>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h3 id="income-reality-heading" className={styles.heading}>
          {copy.title}
        </h3>
      </header>

      <p className={styles.lead}>
        {copy.leadBefore}
        <strong>{format.money(report.sustainableIncome)}</strong>
        {report.hasDebtTarget
          ? copy.leadAfterWithDebt(report.planEndAge)
          : copy.leadAfter(report.planEndAge)}
      </p>

      <Status report={report} drawdownYears={view.annualRows.length} />

      {report.hasDebtTarget && report.debtTargetEndYear !== null ? (
        <p className={styles.note}>
          {report.debtTargetEndsAtPlanEnd
            ? copy.debtPhaseToPlanEnd
            : copy.debtPhaseThrough(
                format.year(report.debtTargetEndYear),
                format.year(report.debtTargetEndYear + 1),
                format.money(report.targetIncome),
              )}
        </p>
      ) : null}

      {report.hasTarget ? (
        <>
          <details className={`${styles.detail} screen-only`}>
            <summary className={styles.summary}>
              {copy.whatWouldItTake}
              <span>{copy.assumptionDriven}</span>
            </summary>
            <DetailBody
              report={report}
              taxYear={view.timeline.assumptions.taxYear}
            />
          </details>
          <div className={`${styles.detail} ${styles.printDetail} print-only`}>
            <p className={styles.printSummary}>{copy.whatWouldItTake}</p>
            <DetailBody
              report={report}
              taxYear={view.timeline.assumptions.taxYear}
            />
          </div>
        </>
      ) : null}
    </section>
  );
}
