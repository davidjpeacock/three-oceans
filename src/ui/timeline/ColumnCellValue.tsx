import type { ColumnCellDisplay } from "./debtColumnDisplay";

/**
 * The accessible value stays available even when the visible cell is a quiet
 * dash, so a screen reader still hears the actual zero.
 */
export function ColumnCellValue({
  display,
}: {
  readonly display: ColumnCellDisplay;
}) {
  if (display.accessibleText === undefined) {
    return <>{display.text}</>;
  }

  return (
    <>
      <span aria-hidden="true">{display.text}</span>
      <span className="visually-hidden">{display.accessibleText}</span>
    </>
  );
}
