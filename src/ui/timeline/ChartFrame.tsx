import { useId, type ReactNode } from "react";

import type { ColumnFormat } from "../../model/columns";
import { formatValue } from "../format";
import styles from "./ChartFrame.module.css";

export type ChartTableColumn = {
  readonly key: string;
  readonly label: string;
  readonly format?: ColumnFormat;
};

export type ChartTableRow = Record<string, string | number | boolean | undefined>;

export type ChartLegendItem = {
  readonly label: string;
  readonly color: string;
  readonly dashed?: boolean;
};

type ChartFrameProps = {
  readonly eyebrow?: string;
  readonly title: string;
  readonly description?: string;
  readonly legend?: readonly ChartLegendItem[];
  readonly table: {
    readonly columns: readonly ChartTableColumn[];
    readonly rows: readonly ChartTableRow[];
    readonly caption: string;
  };
  readonly children: ReactNode;
  readonly className?: string;
};

/**
 * A chart, its legend, and an accessible table fallback. Every visual chart in
 * Phase 2 goes through this frame so the table alternative cannot be forgotten.
 */
export function ChartFrame({
  eyebrow,
  title,
  description,
  legend,
  table,
  children,
  className,
}: ChartFrameProps) {
  const titleId = useId();

  return (
    <figure
      className={[styles.frame, className].filter(Boolean).join(" ")}
      aria-labelledby={titleId}
    >
      <header className={styles.header}>
        <div className={styles.headingGroup}>
          {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
          <h3 id={titleId} className={styles.title}>
            {title}
          </h3>
          {description ? (
            <p className={styles.description}>{description}</p>
          ) : null}
        </div>
        {legend && legend.length > 0 ? (
          <ul className={styles.legend} aria-label={`${title} legend`}>
            {legend.map((item) => (
              <li key={item.label}>
                <span
                  className={item.dashed ? styles.dashed : styles.swatch}
                  style={{
                    backgroundColor: item.dashed ? "transparent" : item.color,
                    borderTopColor: item.color,
                  }}
                  aria-hidden="true"
                />
                {item.label}
              </li>
            ))}
          </ul>
        ) : null}
      </header>

      <div className={styles.canvas} aria-hidden="true">
        {children}
      </div>

      <details className={styles.data}>
        <summary>View data table</summary>
        <div className={styles.tableScroll}>
          <table>
            <caption>{table.caption}</caption>
            <thead>
              <tr>
                {table.columns.map((column) => (
                  <th key={column.key} scope="col">
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row, index) => (
                <tr key={String(row["key"] ?? index)}>
                  {table.columns.map((column) => (
                    <td key={column.key}>
                      {formatValue(
                        row[column.key],
                        column.format ?? "text",
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
