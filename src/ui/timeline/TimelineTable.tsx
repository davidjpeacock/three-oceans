import { useId } from "react";

import { columnGroupKey, type Column } from "../../model/columns";
import type { TimelineRow } from "../../model/timeline";
import {
  columnGroupLabel,
  columnLabel,
  type ColumnMessages,
} from "../i18n/columns";
import { useFormatters, useMessages } from "../i18n/context";
import styles from "./TimelineTable.module.css";

type ColumnGroup = {
  readonly key: string;
  readonly label: string;
  readonly columns: readonly Column[];
};

function groupColumns(
  columns: readonly Column[],
  messages: ColumnMessages,
): ColumnGroup[] {
  const groups: ColumnGroup[] = [];
  columns.forEach((column) => {
    const key = columnGroupKey(column.group);
    const current = groups[groups.length - 1];
    if (current && current.key === key) {
      groups[groups.length - 1] = {
        key: current.key,
        label: current.label,
        columns: [...current.columns, column],
      };
      return;
    }
    groups.push({
      key,
      label: columnGroupLabel(column.group, messages),
      columns: [column],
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
  /** Short notes keyed by calendar year, such as one-off expenses. */
  readonly notes?: ReadonlyMap<number, string>;
};

export function TimelineTable({
  rows,
  columns,
  caption,
  ariaLabel,
  shortfalls,
  notes,
}: TimelineTableProps) {
  const messages = useMessages();
  const format = useFormatters();
  const columnMessages = messages.columns;
  const groups = groupColumns(columns, columnMessages);
  const captionId = useId();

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
            <tr className={styles.groupRow}>
              {groups.map((group, index) => (
                <th
                  key={group.key}
                  scope="colgroup"
                  colSpan={group.columns.length}
                  className={index === 0 ? styles.stickyGroup : undefined}
                >
                  {group.label}
                </th>
              ))}
            </tr>
            <tr>
              {columns.map((column, index) => (
                <th
                  key={column.id}
                  scope="col"
                  className={index === 0 ? styles.stickyColumn : undefined}
                >
                  {columnLabel(column, columnMessages)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const year = Number(row.values["timeline.year"]);
              const shortfall = shortfalls?.get(year);
              const note = notes?.get(year);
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
                    note === undefined ? undefined : "true"
                  }
                >
                  {columns.map((column, index) => (
                    <td
                      key={column.id}
                      className={index === 0 ? styles.stickyColumn : undefined}
                      data-format={column.format}
                    >
                      {format.value(row.values[column.id], column.format)}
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
                      {index === 0 && note !== undefined ? (
                        <span className={styles.rowFlag}>
                          <span aria-hidden="true"> ‡</span>
                          <span className="visually-hidden"> {note}</span>
                        </span>
                      ) : null}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {notes && notes.size > 0 ? (
        <ul className={styles.notes}>
          {[...notes.entries()].map(([year, note]) => (
            <li key={year}>
              <span aria-hidden="true">‡ </span>
              {note}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
