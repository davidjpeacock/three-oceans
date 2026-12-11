import { useId } from "react";

import { columnGroupKey, type Column } from "../../model/columns";
import type { TimelineRow } from "../../model/timeline";
import {
  columnFieldLabel,
  columnGroupLabel,
  columnLabel,
  type ColumnMessages,
} from "../i18n/columns";
import { useFormatters, useMessages } from "../i18n/context";
import { ColumnCellValue } from "./ColumnCellValue";
import { buildDebtMilestones, displayColumnValue } from "./debtColumnDisplay";
import styles from "./TimelineTable.module.css";

type ColumnGroup = {
  readonly key: string;
  readonly label: string;
  readonly columns: readonly Column[];
  readonly start: number;
};

function groupColumns(
  columns: readonly Column[],
  messages: ColumnMessages,
): ColumnGroup[] {
  const groups: ColumnGroup[] = [];
  columns.forEach((column, index) => {
    const key = columnGroupKey(column.group);
    const current = groups[groups.length - 1];
    if (current && current.key === key) {
      groups[groups.length - 1] = {
        key: current.key,
        label: current.label,
        columns: [...current.columns, column],
        start: current.start,
      };
      return;
    }
    groups.push({
      key,
      label: columnGroupLabel(column.group, messages),
      columns: [column],
      start: index,
    });
  });
  return groups;
}

type TimelineTableProps = {
  readonly rows: readonly TimelineRow[];
  readonly columns: readonly Column[];
  readonly caption: string;
  readonly ariaLabel: string;
  /** After-tax target gaps keyed by calendar year, in today's dollars. */
  readonly shortfalls?: ReadonlyMap<number, number>;
  /** Drawdown years that contain a one-off retirement expense. */
  readonly oneOffExpenseYears?: ReadonlySet<number>;
};

export function TimelineTable({
  rows,
  columns,
  caption,
  ariaLabel,
  shortfalls,
  oneOffExpenseYears,
}: TimelineTableProps) {
  const messages = useMessages();
  const format = useFormatters();
  const columnMessages = messages.columns;
  const groups = groupColumns(columns, columnMessages);
  const groupStarts = new Set(groups.map((group) => group.start));
  const milestones = buildDebtMilestones(columns, rows);
  const captionId = useId();

  /**
   * A grouped column repeats its group name only in the group header. Field-only
   * text keeps the header row from setting the table width, while the full label
   * stays available to assistive technology.
   */
  const header = (column: Column) => {
    const full = columnLabel(column, columnMessages);
    if (column.group.kind !== "account") {
      return { text: full, accessible: undefined };
    }
    return { text: columnFieldLabel(column, columnMessages), accessible: full };
  };

  const cellClassName = (index: number): string | undefined => {
    if (index === 0) return styles.stickyColumn;
    // The frozen period/year column is its own group, so the first group
    // boundary is the frozen column's right border. The next column must not
    // draw a second border at the same edge.
    return index > 1 && groupStarts.has(index)
      ? styles.groupStart
      : undefined;
  };

  return (
    <div className={styles.frame}>
      <p id={captionId} className={styles.caption}>
        {caption}
      </p>
      <div
        className={styles.scroll}
        role="region"
        aria-label={ariaLabel}
        tabIndex={0}
      >
        <table className={styles.table} aria-labelledby={captionId}>
          <thead>
            <tr>
              {groups.map((group, index) => (
                <th
                  key={group.key}
                  scope="colgroup"
                  colSpan={group.columns.length}
                  className={
                    index === 0
                      ? styles.stickyGroup
                      : index > 1
                        ? styles.groupStart
                        : undefined
                  }
                  data-group-start={index > 1 ? "true" : undefined}
                >
                  {group.label}
                </th>
              ))}
            </tr>
            <tr>
              {columns.map((column, index) => {
                const label = header(column);
                return (
                  <th
                    key={column.id}
                    scope="col"
                    className={cellClassName(index)}
                    aria-label={label.accessible}
                    data-group-start={
                      index > 0 && groupStarts.has(index) ? "true" : undefined
                    }
                  >
                    {label.text}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const year = Number(row.values["timeline.year"]);
              const shortfall = shortfalls?.get(year);
              const hasOneOffExpense = oneOffExpenseYears?.has(year) ?? false;
              return (
                <tr
                  key={row.key}
                  className={
                    shortfall === undefined ? undefined : styles.shortfallRow
                  }
                  data-shortfall={
                    shortfall === undefined ? undefined : "true"
                  }
                  data-one-off-expense={
                    hasOneOffExpense ? "true" : undefined
                  }
                >
                  {columns.map((column, index) => {
                    const display = displayColumnValue(
                      column,
                      row.values[column.id],
                      format,
                      milestones,
                      row.key,
                    );
                    return (
                      <td
                        key={column.id}
                        className={cellClassName(index)}
                        data-format={column.format}
                        data-zero={display.zeroKind}
                        data-group-start={
                          index > 0 && groupStarts.has(index)
                            ? "true"
                            : undefined
                        }
                      >
                        <ColumnCellValue display={display} />
                        {index === 0 && shortfall !== undefined ? (
                          <span className={styles.rowFlag}>
                            <span aria-hidden="true"> †</span>
                            <span className="visually-hidden">
                              {" "}
                              {messages.timelineCards.belowTarget(
                                format.money(shortfall),
                              )}
                            </span>
                          </span>
                        ) : null}
                        {index === 0 && hasOneOffExpense ? (
                          <span className={styles.rowFlag}>
                            <span aria-hidden="true"> ‡</span>
                            <span className="visually-hidden">
                              {" "}
                              {messages.results.timeline.oneOffLegend}
                            </span>
                          </span>
                        ) : null}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
