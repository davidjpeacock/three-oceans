import { cloneElement, useMemo, type ReactElement } from "react";
import { ResponsiveContainer } from "recharts";

import { useChartHeight } from "./chartHeight";
import { PRINT_CHART_SIZE, type PrintChartSize } from "./printChart";
import { ChartTooltipActiveContext } from "./chartTooltipContext";
import { useTouchTooltip } from "./useTouchTooltip";

type ChartElementProps = {
  width?: number;
  height?: number;
};

export function ChartCanvas({
  defaultHeight,
  printSize,
  seriesKey,
  children,
}: {
  readonly defaultHeight: number;
  /** The shared paper dimensions for this chart. */
  readonly printSize: PrintChartSize;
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
  const paper = PRINT_CHART_SIZE[printSize];
  const printChart = cloneElement(
    screenChart as ReactElement<ChartElementProps>,
    { width: paper.width, height: paper.height },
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
        style={{ width: paper.width, marginInline: "auto" }}
      >
        {printChart}
      </div>
    </ChartTooltipActiveContext.Provider>
  );
}
