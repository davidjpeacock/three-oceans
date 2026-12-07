import { useId } from "react";

import { columnGroupKey, type Column } from "../../model/columns";
import type { TimelineRow } from "../../model/timeline";
import { formatMoney, formatValue } from "../format";
import {
  columnGroupLabel,
  columnLabel,
  type ColumnMessages,
} from "../i18n/columns";
import { useMessages } from "../i18n/context";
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
};

export function TimelineTable({
  rows,
  columns,
  caption,
  ariaLabel,
  shortfalls,
}: TimelineTableProps) {
  const columnMessages = useMessages().columns;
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
              return (
                <tr
                  key={row.key}
                  className={
                    shortfall === undefined ? undefined : styles.shortfallRow
                  }
                  data-shortfall={
                    shortfall === undefined ? undefined : "true"
                  }
                >
                  {columns.map((column, index) => (
                    <td
                      key={column.id}
                      className={index === 0 ? styles.stickyColumn : undefined}
                      data-format={column.format}
                    >
                      {formatValue(row.values[column.id], column.format)}
                      {index === 0 && shortfall !== undefined ? (
                        <span className={styles.rowFlag}>
                          <span aria-hidden="true"> †</span>
                          <span className="visually-hidden">
                            {" "}
                            Below target by {formatMoney(shortfall)} in
                            today&apos;s dollars
                          </span>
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
    </div>
  );
}
