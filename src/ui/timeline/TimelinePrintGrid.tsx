import type { Column } from "../../model/columns";
import type { MobilePeriod, ScenarioView } from "../results/buildView";
import { columnsForView, mobilePeriods } from "../results/buildView";
import { columnLabel } from "../i18n/columns";
import { useFormatters, useMessages } from "../i18n/context";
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
  const messages = useMessages();
  const format = useFormatters();
  const columnMessages = messages.columns;
  if (periods.length === 0 || columns.length === 0) return null;
  const hasShortfall = periods.some(
    (period) => period.shortfall !== undefined,
  );
  const oneOffPeriods = periods.filter(
    (period) => (period.oneOffExpenses?.length ?? 0) > 0,
  );

  return (
    <section className={styles.block}>
      <h3>{title}</h3>
      <table className={styles.table}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.id} scope="col">
                {columnLabel(column, columnMessages)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {periods.map((period) => (
            <tr
              key={period.key}
              data-shortfall={
                period.shortfall === undefined ? undefined : "true"
              }
              data-one-off-expense={
                (period.oneOffExpenses?.length ?? 0) > 0 ? "true" : undefined
              }
            >
              {columns.map((column, index) => (
                <td key={column.id}>
                  {format.value(period.values[column.id], column.format)}
                  {period.shortfall !== undefined && index === 0 ? (
                    <span className={styles.rowFlag}>
                      <span aria-hidden="true"> †</span>
                      <span className="visually-hidden">
                        {" "}
                        {messages.timelineCards.belowTarget(
                          format.money(period.shortfall),
                        )}
                      </span>
                    </span>
                  ) : null}
                  {(period.oneOffExpenses?.length ?? 0) > 0 && index === 0 ? (
                    <span className={styles.rowFlag}>
                      <span aria-hidden="true"> ‡</span>
                    </span>
                  ) : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {hasShortfall ? (
        <p className={styles.legend}>{messages.printGrid.shortfall}</p>
      ) : null}
      {oneOffPeriods.length > 0 ? (
        <>
          <p className={styles.legend}>{messages.printGrid.oneOffExpense}</p>
          <ul className={styles.notes}>
            {oneOffPeriods.flatMap((period) =>
              (period.oneOffExpenses ?? []).map((expense) => (
                <li key={`${period.key}-${expense.id}`}>
                  {period.year}:{" "}
                  {messages.timelineCards.oneOffExpense(
                    expense.label ?? messages.timelineCards.oneOffExpenseFallback,
                    format.money(expense.amount),
                  )}
                </li>
              )),
            )}
          </ul>
        </>
      ) : null}
    </section>
  );
}

/**
 * The compact print surface. The full print stylesheet is separate; this grid
 * proves the registry can drive a print projection without the interactive
 * table chrome.
 */
export function TimelinePrintGrid({ view }: { readonly view: ScenarioView }) {
  const messages = useMessages();
  const copy = messages.printGrid;
  const periods = mobilePeriods(view);
  const accumulation = periods.filter(
    (period) => period.section === "accumulation",
  );
  const drawdown = periods.filter((period) => period.section === "drawdown");

  if (periods.length === 0) return null;

  return (
    <div className={`print-only ${styles.print}`}>
      <h2>{copy.timeline}</h2>
      <PrintTable
        title={copy.accumulation}
        columns={columnsForView(view, "accumulation", "print")}
        periods={accumulation}
      />
      <PrintTable
        title={copy.drawdown}
        columns={columnsForView(view, "drawdown", "print")}
        periods={drawdown}
      />
    </div>
  );
}
