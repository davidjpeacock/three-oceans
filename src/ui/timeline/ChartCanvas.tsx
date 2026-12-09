import {
  cloneElement,
  useMemo,
  type ReactElement,
} from "react";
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
  children,
}: {
  readonly defaultHeight: number;
  readonly printWidth: number;
  readonly children: ReactElement;
}) {
  const height = useChartHeight(defaultHeight);
  const touch = useTouchTooltip();
  const tooltipActive = useMemo(
    () => ({ active: touch.active }),
    [touch.active],
  );
  const printHeight = typeof height === "number" ? height : defaultHeight;
  const printChart = cloneElement(
    children as ReactElement<ChartElementProps>,
    { width: printWidth, height: printHeight },
  );

  return (
    <ChartTooltipActiveContext.Provider value={tooltipActive}>
      <div className="screen-only" {...touch.interactionProps}>
        <ResponsiveContainer width="100%" height={height}>
          {children}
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
