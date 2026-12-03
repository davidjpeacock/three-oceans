import type { Column } from "../../model/columns";
import type { MobilePeriod, ScenarioView } from "../results/buildView";
import { columnsForView, mobilePeriods } from "../results/buildView";
import { formatValue } from "../format";
import styles from "./TimelineCards.module.css";

const HEADER_COLUMNS = new Set(["timeline.period", "timeline.year", "timeline.age"]);

function valueColumns(
  view: ScenarioView,
  section: MobilePeriod["section"],
  periods: readonly MobilePeriod[],
): readonly Column[] {
  return columnsForView(view, section, "mobile").filter((column) => {
    if (HEADER_COLUMNS.has(column.id)) return false;
    return periods.some((period) => period.values[column.id] !== undefined);
  });
}

function PeriodCard({
  period,
  columns,
}: {
  readonly period: MobilePeriod;
  readonly columns: readonly Column[];
}) {
  const visible = columns.filter(
    (column) => period.values[column.id] !== undefined,
  );

  return (
    <article
      className={styles.card}
      aria-label={`${period.section === "accumulation" ? "Accumulation" : "Retirement"} ${period.year}`}
    >
      <header className={styles.cardHeader}>
        <p className={styles.year}>{period.year}</p>
        <p className={styles.age}>Age {Math.round(period.age)}</p>
      </header>
      {visible.length > 0 ? (
        <dl className={styles.metrics}>
          {visible.map((column) => (
            <div key={column.id} className={styles.metric}>
              <dt>{column.label}</dt>
              <dd data-format={column.format}>
                {formatValue(period.values[column.id], column.format)}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </article>
  );
}

export function TimelineCards({ view }: { readonly view: ScenarioView }) {
  const periods = mobilePeriods(view);
  const accumulation = periods.filter(
    (period) => period.section === "accumulation",
  );
  const drawdown = periods.filter((period) => period.section === "drawdown");
  const accumulationColumns = valueColumns(view, "accumulation", accumulation);
  const drawdownColumns = valueColumns(view, "drawdown", drawdown);

  if (periods.length === 0) return null;

  return (
    <div className={styles.surface}>
      {accumulation.length > 0 ? (
        <section className={styles.group} aria-labelledby="mobile-accumulation">
          <header className={styles.groupHeader}>
            <p className={styles.eyebrow}>Accumulation</p>
            <h3 id="mobile-accumulation">One card per year</h3>
            <p>December position, while contributions and growth are building.</p>
          </header>
          <div className={styles.cards}>
            {accumulation.map((period) => (
              <PeriodCard
                key={period.key}
                period={period}
                columns={accumulationColumns}
              />
            ))}
          </div>
        </section>
      ) : null}

      {accumulation.length > 0 && drawdown.length > 0 ? (
        <div className={styles.boundary}>
          <span className={styles.boundaryRule} aria-hidden="true" />
          <p>
            <strong>Retirement begins</strong>
            <span>
              {view.timeline.markers.retirement.year} · age{" "}
              {view.timeline.markers.retirement.age}
            </span>
          </p>
        </div>
      ) : null}

      {drawdown.length > 0 ? (
        <section className={styles.group} aria-labelledby="mobile-drawdown">
          <header className={styles.groupHeader}>
            <p className={styles.eyebrow}>Retirement</p>
            <h3 id="mobile-drawdown">The drawdown years</h3>
            <p>Annual balances and the after-tax income those assets support.</p>
          </header>
          <div className={styles.cards}>
            {drawdown.map((period) => (
              <PeriodCard
                key={period.key}
                period={period}
                columns={drawdownColumns}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
