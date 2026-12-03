import type { ScenarioView } from "./buildView";
import { formatMoney } from "../format";
import styles from "./AssumptionsStamp.module.css";

export function AssumptionsStamp({ view }: { readonly view: ScenarioView }) {
  const { assumptions } = view.timeline;

  const items = [
    { label: "Province", value: assumptions.province },
    { label: "Tax year", value: String(assumptions.taxYear) },
    {
      label: "CRA minimums",
      value: assumptions.craMinimumTableVersion,
    },
    {
      label: "OAS clawback",
      value: `${assumptions.oasClawbackThresholdYear} · ${formatMoney(
        assumptions.oasClawbackThreshold,
      )}`,
    },
    { label: "Engine", value: assumptions.engineVersion },
    { label: "Schema", value: `v${assumptions.schemaVersion}` },
    { label: "Today", value: view.today },
    { label: "Scenario updated", value: view.scenario.updatedAt.slice(0, 10) },
  ];

  return (
    <section className={styles.stamp} aria-labelledby="assumptions-heading">
      <header>
        <p className={styles.eyebrow}>Assumptions</p>
        <h2 id="assumptions-heading">What this projection is built on</h2>
        <p className={styles.description}>
          The tax year, table versions, and engine that produced these numbers.
          A tax-year update is a data release, not a model change.
        </p>
      </header>
      <dl className={styles.grid}>
        {items.map((item) => (
          <div key={item.label} className={styles.item}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
