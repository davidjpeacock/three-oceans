import type { ReactNode } from "react";

import styles from "./ChartTooltipContent.module.css";

export type ChartTooltipRow = {
  readonly key: string;
  readonly name: string;
  readonly value: string;
  readonly color?: string | undefined;
};

/**
 * Shared tooltip presentation. Charts keep their own payload interpretation
 * and formatting; this shell owns the container, label, row, swatch, name, and
 * value so the six charts cannot drift apart again.
 */
export function ChartTooltipContent({
  label,
  rows = [],
  value,
}: {
  readonly label?: ReactNode;
  readonly rows?: readonly ChartTooltipRow[];
  readonly value?: ReactNode;
}) {
  return (
    <div className={styles.tooltip}>
      {label ? <p className={styles.tooltipLabel}>{label}</p> : null}
      {rows.map((row) => (
        <p key={row.key} className={styles.tooltipRow}>
          <span className={styles.tooltipName}>
            <span
              className={styles.tooltipSwatch}
              style={
                row.color ? { backgroundColor: row.color } : undefined
              }
              aria-hidden="true"
            />
            <span>{row.name}</span>
          </span>
          <span className={styles.tooltipValue}>{row.value}</span>
        </p>
      ))}
      {value !== undefined ? (
        <p className={styles.tooltipMetric}>{value}</p>
      ) : null}
    </div>
  );
}
