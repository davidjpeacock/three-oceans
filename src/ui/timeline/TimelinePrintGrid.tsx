import type { Column } from "../../model/columns";
import type { MobilePeriod, ScenarioView } from "../results/buildView";
import { columnsForView, mobilePeriods } from "../results/buildView";
import { formatValue } from "../format";
import styles from "./TimelinePrintGrid.module.css";

function PrintTable({
  title,
  columns,
  periods,
}: {
  readonly title: string;
  readonly columns: readonly Column[];
  readonly periods: readonly MobilePeriod[];
}) {
  if (periods.length === 0 || columns.length === 0) return null;

  return (
    <section className={styles.block}>
      <h3>{title}</h3>
      <table className={styles.table}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.id} scope="col">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {periods.map((period) => (
            <tr key={period.key}>
              {columns.map((column) => (
                <td key={column.id}>
                  {formatValue(period.values[column.id], column.format)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/**
 * The compact print surface. The full print stylesheet is separate; this grid
 * proves the registry can drive a print projection without the interactive
 * table chrome.
 */
export function TimelinePrintGrid({ view }: { readonly view: ScenarioView }) {
  const periods = mobilePeriods(view);
  const accumulation = periods.filter(
    (period) => period.section === "accumulation",
  );
  const drawdown = periods.filter((period) => period.section === "drawdown");

  if (periods.length === 0) return null;

  return (
    <div className={`print-only ${styles.print}`}>
      <h2>Timeline</h2>
      <PrintTable
        title="Pre-retirement — December position"
        columns={columnsForView(view, "accumulation", "print")}
        periods={accumulation}
      />
      <PrintTable
        title="Retirement drawdown"
        columns={columnsForView(view, "drawdown", "print")}
        periods={drawdown}
      />
    </div>
  );
}
