import { cloneElement, useMemo, type ReactElement } from "react";
import { ResponsiveContainer } from "recharts";

import { useChartHeight } from "./chartHeight";
import { ChartTooltipActiveContext } from "./chartTooltipContext";
import { useTouchTooltip } from "./useTouchTooltip";

type ChartElementProps = {
  width?: number;
  height?: number;
};

export function ChartCanvas({
  defaultHeight,
  printWidth,
  printHeight,
  seriesKey,
  children,
}: {
  readonly defaultHeight: number;
  readonly printWidth: number;
  /**
   * Overrides the printed chart height when the card must fit a paper page.
   * The screen chart still uses `defaultHeight`.
   */
  readonly printHeight?: number;
  /**
   * Set when a chart reuses stable series keys but their order can change
   * while the component stays mounted. Recharts keeps a series registered in
   * its first order, so the chart must remount for the stack and tooltip rows
   * to follow the current order.
   */
  readonly seriesKey?: string;
  readonly children: ReactElement;
}) {
  const height = useChartHeight(defaultHeight);
  const touch = useTouchTooltip();
  const tooltipActive = useMemo(
    () => ({ active: touch.active }),
    [touch.active],
  );
  const screenChart =
    seriesKey === undefined
      ? children
      : cloneElement(children, { key: seriesKey });
  const paperHeight =
    printHeight ?? (typeof height === "number" ? height : defaultHeight);
  const printChart = cloneElement(
    screenChart as ReactElement<ChartElementProps>,
    { width: printWidth, height: paperHeight },
  );

  return (
    <ChartTooltipActiveContext.Provider value={tooltipActive}>
      <div className="screen-only" {...touch.interactionProps}>
        <ResponsiveContainer width="100%" height={height}>
          {screenChart}
        </ResponsiveContainer>
      </div>
      <div
        className="print-only"
        style={{ width: printWidth, marginInline: "auto" }}
      >
        {printChart}
      </div>
    </ChartTooltipActiveContext.Provider>
  );
}
