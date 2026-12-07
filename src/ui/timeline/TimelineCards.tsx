import { useState } from "react";

import { columnGroupKey, type Column } from "../../model/columns";
import type { MobilePeriod, ScenarioView } from "../results/buildView";
import { columnsForView, mobilePeriods } from "../results/buildView";
import { formatMoney, formatValue } from "../format";
import {
  columnGroupLabel,
  columnLabel,
  type ColumnMessages,
} from "../i18n/columns";
import { useMessages } from "../i18n/context";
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

function detailColumns(
  view: ScenarioView,
  section: MobilePeriod["section"],
  periods: readonly MobilePeriod[],
  shown: ReadonlySet<string>,
): readonly Column[] {
  return columnsForView(view, section, "desktop").filter((column) => {
    if (HEADER_COLUMNS.has(column.id)) return false;
    if (shown.has(column.id)) return false;
    if (column.group.kind === "core" && column.group.key === "chartSeries") {
      return false;
    }
    return periods.some((period) => period.values[column.id] !== undefined);
  });
}

type DetailGroup = {
  readonly key: string;
  readonly label: string;
  readonly columns: readonly Column[];
};

function groupsForPeriod(
  period: MobilePeriod,
  columns: readonly Column[],
  messages: ColumnMessages,
): DetailGroup[] {
  const groups = new Map<string, DetailGroup>();

  columns.forEach((column) => {
    const value = period.values[column.id];
    if (value === undefined || value === "") return;
    const key = columnGroupKey(column.group);
    const existing = groups.get(key);
    if (existing) {
      groups.set(key, {
        ...existing,
        columns: [...existing.columns, column],
      });
    } else {
      groups.set(key, {
        key,
        label: columnGroupLabel(column.group, messages),
        columns: [column],
      });
    }
  });

  return [...groups.values()];
}

function PeriodCard({
  period,
  columns,
  detailPool,
}: {
  readonly period: MobilePeriod;
  readonly columns: readonly Column[];
  readonly detailPool: readonly Column[];
}) {
  const [open, setOpen] = useState(false);
  const columnMessages = useMessages().columns;
  const visible = columns.filter(
    (column) => period.values[column.id] !== undefined,
  );
  const groups = groupsForPeriod(period, detailPool, columnMessages);
  const detailId = `${period.key}-detail`;

  return (
    <article
      className={styles.card}
      data-shortfall={period.shortfall === undefined ? undefined : "true"}
      aria-label={`${period.section === "accumulation" ? "Pre-retirement" : "Retirement"} ${period.year}`}
    >
      <header className={styles.cardHeader}>
        <p className={styles.year}>{period.year}</p>
        <p className={styles.age}>Age {Math.round(period.age)}</p>
      </header>
      {period.shortfall !== undefined ? (
        <p className={styles.shortfall}>
          Below target by {formatMoney(period.shortfall)} in today&apos;s
          dollars
        </p>
      ) : null}
      {visible.length > 0 ? (
        <dl className={styles.metrics}>
          {visible.map((column) => (
            <div key={column.id} className={styles.metric}>
              <dt>{columnLabel(column, columnMessages)}</dt>
              <dd data-format={column.format}>
                {formatValue(period.values[column.id], column.format)}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {groups.length > 0 ? (
        <>
          <button
            type="button"
            className={styles.toggle}
            aria-expanded={open}
            aria-controls={detailId}
            aria-label={`${
              open ? "Hide" : "View"
            } accounts and debts for ${period.year}`}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "Hide details" : "View accounts and debts"}
            <span className={styles.chevron} aria-hidden="true">
              {open ? "−" : "+"}
            </span>
          </button>

          {open ? (
            <div
              id={detailId}
              className={styles.detail}
              role="region"
              aria-label={`Accounts and debts for ${period.year}`}
            >
              <p className={styles.detailIntro}>
                Accounts, flows, tax, and debt for {period.year}.
              </p>
              {groups.map((group) => (
                <section key={group.key} className={styles.detailGroup}>
                  <h4 className={styles.detailHeading}>{group.label}</h4>
                  <dl className={styles.detailList}>
                    {group.columns.map((column) => (
                      <div key={column.id} className={styles.detailRow}>
                        <dt>{columnLabel(column, columnMessages)}</dt>
                        <dd data-format={column.format}>
                          {formatValue(period.values[column.id], column.format)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          ) : null}
        </>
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
  const accumulationDetail = detailColumns(
    view,
    "accumulation",
    accumulation,
    new Set(accumulationColumns.map((column) => column.id)),
  );
  const drawdownDetail = detailColumns(
    view,
    "drawdown",
    drawdown,
    new Set(drawdownColumns.map((column) => column.id)),
  );

  if (periods.length === 0) return null;

  return (
    <div className={styles.surface}>
      {accumulation.length > 0 ? (
        <section className={styles.group} aria-labelledby="mobile-accumulation">
          <header className={styles.groupHeader}>
            <p className={styles.eyebrow}>Pre-retirement</p>
            <h3 id="mobile-accumulation">One card per year</h3>
            <p>December position before retirement.</p>
          </header>
          <div className={styles.cards}>
            {accumulation.map((period) => (
              <PeriodCard
                key={period.key}
                period={period}
                columns={accumulationColumns}
                detailPool={accumulationDetail}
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
                detailPool={drawdownDetail}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
