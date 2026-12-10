import type { ScenarioView } from "./buildView";
import { useFormatters, useMessages } from "../i18n/context";
import styles from "./AssumptionsStamp.module.css";

export function AssumptionsStamp({ view }: { readonly view: ScenarioView }) {
  const messages = useMessages();
  const format = useFormatters();
  const { assumptions } = view.timeline;
  const copy = messages.results.assumptions;

  const items = [
    { label: copy.province, value: assumptions.province },
    { label: copy.taxYear, value: String(assumptions.taxYear) },
    { label: copy.taxRules, value: assumptions.taxRuleVersion },
    {
      label: copy.craMinimums,
      value: assumptions.craMinimumTableVersion,
    },
    {
      label: copy.oasClawback,
      value: `${assumptions.oasClawbackThresholdYear} · ${format.money(
        assumptions.oasClawbackThreshold,
      )}`,
    },
    {
      label: copy.gis,
      value: `${assumptions.gisYear} · ${assumptions.gisVersion}`,
    },
    { label: copy.engine, value: assumptions.engineVersion },
    { label: copy.schema, value: `v${assumptions.schemaVersion}` },
    { label: copy.today, value: view.today },
    { label: copy.updated, value: view.scenario.updatedAt.slice(0, 10) },
  ];

  return (
    <section
      className={`${styles.stamp} print-keep`}
      aria-labelledby="assumptions-heading"
    >
      <header>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h2 id="assumptions-heading">{copy.title}</h2>
        <p className={styles.description}>{copy.description}</p>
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
