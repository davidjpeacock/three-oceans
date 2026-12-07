import type { CapacityReport } from "../../model/capacity";
import { formatMoney, formatPercent } from "../format";
import type { ScenarioView } from "./buildView";
import styles from "./IncomeRealityCheck.module.css";

function yearCount(count: number): string {
  return `${count} ${count === 1 ? "year" : "years"}`;
}

function contributionCopy(report: CapacityReport): string {
  if (report.meetsTarget) {
    return "No additional monthly contributions are needed.";
  }
  const solve = report.contributions;
  if (!solve.hasContributions) {
    return "Contributions alone cannot close the gap: the plan has no monthly contributions to scale.";
  }
  if (!solve.reachable) {
    return "Scaling current contributions within the modelled cap does not close the gap.";
  }
  return `Add ${formatMoney(solve.extraMonthly)} a month, bringing total monthly contributions to ${formatMoney(solve.requiredMonthly)}.`;
}

function returnCopy(report: CapacityReport): string {
  if (report.meetsTarget) {
    return "No return change is needed.";
  }
  const solve = report.returns;
  if (!solve.hasReturns) {
    return "The plan has no investment accounts whose return could change.";
  }
  if (!solve.reachable) {
    return "The target is not reachable within modelled returns at current contributions.";
  }
  return `Add ${formatPercent(solve.requiredDelta)}/yr on every account's current return.`;
}

function incomeCopy(report: CapacityReport): string {
  if (report.meetsTarget) {
    const surplus = Math.abs(report.targetGap);
    if (surplus < 1) {
      return `Sustainable income matches the ${formatMoney(report.targetIncome)} target.`;
    }
    return `Sustainable income is ${formatMoney(surplus)} a year above the ${formatMoney(report.targetIncome)} target.`;
  }
  return `Target ${formatMoney(report.targetIncome)} · sustainable ${formatMoney(report.sustainableIncome)} · gap ${formatMoney(Math.abs(report.targetGap))} a year, in today's dollars.`;
}

function DetailBody({
  report,
  taxYear,
}: {
  readonly report: CapacityReport;
  readonly taxYear: number;
}) {
  return (
    <>
      <dl className={styles.list}>
        <div className={styles.row}>
          <dt>Contributions</dt>
          <dd>{contributionCopy(report)}</dd>
        </div>
        <div className={styles.row}>
          <dt>Return</dt>
          <dd>{returnCopy(report)}</dd>
        </div>
        <div className={styles.row}>
          <dt>Income</dt>
          <dd>{incomeCopy(report)}</dd>
        </div>
      </dl>
      <p className={styles.assumptions}>
        Assumes nominal returns, {taxYear} tax rules, the target indexed to
        inflation, and the plan to age {report.planEndAge}. Mechanics only; not
        financial, tax, or legal advice.
      </p>
    </>
  );
}

function Status({ report }: { readonly report: CapacityReport }) {
  if (!report.hasTarget) {
    return (
      <p className={styles.note}>
        Set a desired after-tax income in the plan editor to compare it with
        what the plan can sustain.
      </p>
    );
  }

  if (report.meetsTarget) {
    return (
      <p className={`${styles.status} ${styles.met}`}>
        The {formatMoney(report.targetIncome)} target is met in every drawdown
        year, through age {report.planEndAge}.
      </p>
    );
  }

  const first = report.firstShortfall;
  return (
    <p className={`${styles.status} ${styles.short}`}>
      The {formatMoney(report.targetIncome)} target is not met in{" "}
      {yearCount(report.shortfalls.length)}
      {first ? `; the first shortfall is at age ${Math.round(first.age)}` : ""}.
      The portfolio ends at {formatMoney(report.endingBalance)} in today&apos;s
      dollars.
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
  const report = view.capacity;
  if (!report) return null;

  return (
    <section className={styles.block} aria-labelledby="income-reality-heading">
      <header>
        <p className={styles.eyebrow}>Income reality check</p>
        <h2 id="income-reality-heading" className={styles.heading}>
          What the plan can sustain
        </h2>
      </header>

      <p className={styles.lead}>
        At the current inputs, this plan can pay about{" "}
        <strong>{formatMoney(report.sustainableIncome)}</strong> a year after
        tax, in today&apos;s dollars, through age {report.planEndAge}.
      </p>

      <Status report={report} />

      {report.hasTarget ? (
        <>
          <details className={`${styles.detail} screen-only`}>
            <summary className={styles.summary}>
              What would it take?
              <span>Assumption-driven</span>
            </summary>
            <DetailBody
              report={report}
              taxYear={view.timeline.assumptions.taxYear}
            />
          </details>
          <div className={`${styles.detail} ${styles.printDetail} print-only`}>
            <p className={styles.printSummary}>What would it take?</p>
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
