import { useState } from "react";

import { columnGroupKey, type Column } from "../../model/columns";
import type { MobilePeriod, ScenarioView } from "../results/buildView";
import { columnsForView, mobilePeriods } from "../results/buildView";
import {
  columnGroupLabel,
  columnLabel,
  type ColumnMessages,
} from "../i18n/columns";
import { useFormatters, useMessages } from "../i18n/context";
import { ColumnCellValue } from "./ColumnCellValue";
import { buildDebtMilestones, displayColumnValue } from "./debtColumnDisplay";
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
  milestones,
}: {
  readonly period: MobilePeriod;
  readonly columns: readonly Column[];
  readonly detailPool: readonly Column[];
  readonly milestones: ReadonlySet<string>;
}) {
  const [open, setOpen] = useState(false);
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.timelineCards;
  const columnMessages = messages.columns;
  const visible = columns.filter(
    (column) => period.values[column.id] !== undefined,
  );
  const groups = groupsForPeriod(period, detailPool, columnMessages);
  const detailId = `${period.key}-detail`;

  return (
    <article
      className={styles.card}
      data-shortfall={period.shortfall === undefined ? undefined : "true"}
      data-one-off-expense={
        (period.oneOffExpenses?.length ?? 0) > 0 ? "true" : undefined
      }
      aria-label={copy.cardAria(
        period.section === "accumulation"
          ? copy.preRetirement
          : copy.retirement,
        period.year,
      )}
    >
      <header className={styles.cardHeader}>
        <p className={styles.year}>{period.year}</p>
        <p className={styles.age}>{messages.common.age(period.age)}</p>
      </header>
      {period.shortfall !== undefined ? (
        <p className={styles.shortfall}>
          {copy.belowTarget(format.money(period.shortfall))}
        </p>
      ) : null}
      {period.oneOffExpenses && period.oneOffExpenses.length > 0 ? (
        <p className={styles.oneOffExpense}>
          {copy.oneOffExpense(
            format.money(
              period.oneOffExpenses.reduce(
                (sum, expense) => sum + expense.amount,
                0,
              ),
            ),
          )}
        </p>
      ) : null}
      {visible.length > 0 ? (
        <dl className={styles.metrics}>
          {visible.map((column) => {
            const display = displayColumnValue(
              column,
              period.values[column.id],
              format,
              milestones,
              period.key,
            );
            return (
              <div key={column.id} className={styles.metric}>
                <dt>{columnLabel(column, columnMessages)}</dt>
                <dd data-format={column.format} data-zero={display.zeroKind}>
                  <ColumnCellValue display={display} />
                </dd>
              </div>
            );
          })}
        </dl>
      ) : null}

      {groups.length > 0 ? (
        <>
          <button
            type="button"
            className={styles.toggle}
            aria-expanded={open}
            aria-controls={detailId}
            aria-label={copy.detailToggleAria(open, period.year)}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? copy.hideDetails : copy.showDetails}
            <span className={styles.chevron} aria-hidden="true">
              {open ? "−" : "+"}
            </span>
          </button>

          {open ? (
            <div
              id={detailId}
              className={styles.detail}
              role="region"
              aria-label={copy.detailAria(period.year)}
            >
              <p className={styles.detailIntro}>
                {copy.detailIntro(period.year)}
              </p>
              {groups.map((group) => (
                <section key={group.key} className={styles.detailGroup}>
                  <h4 className={styles.detailHeading}>{group.label}</h4>
                  <dl className={styles.detailList}>
                    {group.columns.map((column) => {
                      const display = displayColumnValue(
                        column,
                        period.values[column.id],
                        format,
                        milestones,
                        period.key,
                      );
                      return (
                        <div key={column.id} className={styles.detailRow}>
                          <dt>{columnLabel(column, columnMessages)}</dt>
                          <dd
                            data-format={column.format}
                            data-zero={display.zeroKind}
                          >
                            <ColumnCellValue display={display} />
                          </dd>
                        </div>
                      );
                    })}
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
  const messages = useMessages();
  const copy = messages.timelineCards;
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
  const accumulationMilestones = buildDebtMilestones(
    [...accumulationColumns, ...accumulationDetail],
    accumulation,
  );
  const drawdownMilestones = buildDebtMilestones(
    [...drawdownColumns, ...drawdownDetail],
    drawdown,
  );

  if (periods.length === 0) return null;

  return (
    <div className={styles.surface}>
      {accumulation.length > 0 ? (
        <section className={styles.group} aria-labelledby="mobile-accumulation">
          <header className={styles.groupHeader}>
            <p className={styles.eyebrow}>{copy.preRetirement}</p>
            <h3 id="mobile-accumulation">{copy.onePerYear}</h3>
            <p>{copy.december}</p>
          </header>
          <div className={styles.cards}>
            {accumulation.map((period) => (
              <PeriodCard
                key={period.key}
                period={period}
                columns={accumulationColumns}
                detailPool={accumulationDetail}
                milestones={accumulationMilestones}
              />
            ))}
          </div>
        </section>
      ) : null}

      {accumulation.length > 0 && drawdown.length > 0 ? (
        <div className={styles.boundary}>
          <span className={styles.boundaryRule} aria-hidden="true" />
          <p>
            <strong>{copy.retirementBegins}</strong>
            <span>
              {view.timeline.markers.retirement.year} ·{" "}
              {messages.common.age(view.timeline.markers.retirement.age)}
            </span>
          </p>
        </div>
      ) : null}

      {drawdown.length > 0 ? (
        <section className={styles.group} aria-labelledby="mobile-drawdown">
          <header className={styles.groupHeader}>
            <p className={styles.eyebrow}>{copy.retirement}</p>
            <h3 id="mobile-drawdown">{copy.drawdownYears}</h3>
            <p>{copy.drawdownIntro}</p>
          </header>
          <div className={styles.cards}>
            {drawdown.map((period) => (
              <PeriodCard
                key={period.key}
                period={period}
                columns={drawdownColumns}
                detailPool={drawdownDetail}
                milestones={drawdownMilestones}
              />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
