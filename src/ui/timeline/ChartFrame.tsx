import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { ColumnFormat } from "../../model/columns";
import { useFormatters, useMessages } from "../i18n/context";
import { ChartHeightContext } from "./chartHeight";
import styles from "./ChartFrame.module.css";

export type ChartTableColumn = {
  readonly key: string;
  readonly label: string;
  readonly format?: ColumnFormat;
};

export type ChartTableRow = Record<string, string | number | boolean | undefined>;

export type ChartLegendItem = {
  readonly id?: string | undefined;
  readonly label: string;
  readonly color: string;
  readonly dashed?: boolean;
};

function Legend({
  title,
  items,
}: {
  readonly title: string;
  readonly items: readonly ChartLegendItem[];
}) {
  const messages = useMessages();
  return (
    <ul
      className={styles.legend}
      aria-label={messages.charts.legendAria(title)}
    >
      {items.map((item) => (
        <li key={item.id ?? item.label}>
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
  );
}

function prefersPointerExpansion(): boolean {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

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
 * A chart, its legend, its accessible table fallback, and an expanded dialog.
 * The visual chart is aria-hidden; the table remains the accessible data view.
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
  const dialogTitleId = useId();
  const dialogNoteId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const expandButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [canFullscreen] = useState(
    () =>
      typeof document !== "undefined" &&
      document.fullscreenEnabled &&
      typeof HTMLElement !== "undefined" &&
      "requestFullscreen" in HTMLElement.prototype,
  );
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      window.setTimeout(() => closeButtonRef.current?.focus(), 0);
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (open) return;
    const dialog = dialogRef.current;
    if (dialog && document.fullscreenElement === dialog) {
      void document.exitFullscreen().catch(() => {});
    }
  }, [open]);

  useEffect(() => {
    const handleChange = () => {
      setIsFullscreen(
        Boolean(dialogRef.current && document.fullscreenElement === dialogRef.current),
      );
    };
    document.addEventListener("fullscreenchange", handleChange);
    return () => document.removeEventListener("fullscreenchange", handleChange);
  }, []);

  function handleClose(): void {
    setOpen(false);
    expandButtonRef.current?.focus();
  }

  function handleCardChartClick(): void {
    if (prefersPointerExpansion()) setOpen(true);
  }

  function handleDialogChartClick(): void {
    if (prefersPointerExpansion()) setOpen(false);
  }

  async function handleFullscreen(): Promise<void> {
    const dialog = dialogRef.current;
    if (!dialog) return;

    try {
      if (document.fullscreenElement === dialog) {
        await document.exitFullscreen();
        return;
      }

      await dialog.requestFullscreen();
      const orientation =
        typeof screen === "undefined"
          ? undefined
          : (screen.orientation as ScreenOrientation & {
              lock?: (orientation: string) => Promise<void>;
            });
      await orientation?.lock?.("landscape");
    } catch {
      // Fullscreen or orientation lock can be denied by the browser.
    }
  }

  const legendNode =
    legend && legend.length > 0 ? (
      <Legend title={title} items={legend} />
    ) : null;
  const describedBy = [description ? `${dialogTitleId}-description` : "", dialogNoteId]
    .filter(Boolean)
    .join(" ");

  const messages = useMessages();
  const format = useFormatters();

  return (
    <>
      <figure
        className={[styles.frame, "print-keep", className]
          .filter(Boolean)
          .join(" ")}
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
          <div className={styles.aside}>
            {legendNode}
            <button
              ref={expandButtonRef}
              type="button"
              className={`${styles.expand} screen-only`}
              aria-haspopup="dialog"
              aria-label={messages.charts.expandAria(title)}
              onClick={() => setOpen(true)}
            >
              <span aria-hidden="true">⤢</span>
              {messages.charts.expand}
            </button>
          </div>
        </header>

        <div
          className={styles.canvas}
          aria-hidden="true"
          onClick={handleCardChartClick}
        >
          {children}
        </div>

        <details className={styles.data}>
          <summary>{messages.charts.viewDataTable}</summary>
          <div
            className={styles.tableScroll}
            role="region"
            aria-label={messages.charts.tableAria(table.caption)}
            tabIndex={0}
          >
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
                        {format.value(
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

      <dialog
        ref={dialogRef}
        className={`${styles.dialog} screen-only`}
        aria-labelledby={dialogTitleId}
        aria-describedby={describedBy}
        onClose={handleClose}
        onClick={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
      >
        <div className={styles.dialogInner}>
          <header className={styles.dialogHeader}>
            <div className={styles.headingGroup}>
              {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
              <h2 id={dialogTitleId} className={styles.title}>
                {title}
              </h2>
              {description ? (
                <p
                  id={`${dialogTitleId}-description`}
                  className={styles.description}
                >
                  {description}
                </p>
              ) : null}
            </div>
            <div className={styles.dialogActions}>
              {canFullscreen ? (
                <button
                  type="button"
                  className={styles.fullscreen}
                  onClick={handleFullscreen}
                >
                  {isFullscreen
                    ? messages.charts.exitFullscreen
                    : messages.charts.fullscreen}
                </button>
              ) : null}
              <button
                ref={closeButtonRef}
                type="button"
                className={styles.close}
                aria-label={messages.charts.closeAria}
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </div>
          </header>

          {legendNode}

          {open ? (
            <p className={styles.rotateHint}>{messages.charts.rotateHint}</p>
          ) : null}

          {open ? (
            <div
              className={styles.dialogCanvas}
              aria-hidden="true"
              onClick={handleDialogChartClick}
            >
              <ChartHeightContext.Provider value="100%">
                {children}
              </ChartHeightContext.Provider>
            </div>
          ) : null}

          <p id={dialogNoteId} className="visually-hidden">
            {messages.charts.dialogNote}
          </p>
        </div>
      </dialog>
    </>
  );
}
