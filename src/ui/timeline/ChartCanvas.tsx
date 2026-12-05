import { cloneElement, type ReactElement } from "react";
import { ResponsiveContainer } from "recharts";

import { useChartHeight } from "./chartHeight";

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
  readonly printWidth?: number;
  readonly children: ReactElement;
}) {
  const height = useChartHeight(defaultHeight);
  const screenChart = (
    <ResponsiveContainer width="100%" height={height}>
      {children}
    </ResponsiveContainer>
  );

  if (printWidth === undefined) {
    return screenChart;
  }

  const printHeight = typeof height === "number" ? height : defaultHeight;
  const printChart = cloneElement(
    children as ReactElement<ChartElementProps>,
    { width: printWidth, height: printHeight },
  );

  return (
    <>
      <div className="screen-only">{screenChart}</div>
      <div
        className="print-only"
        style={{ width: printWidth, marginInline: "auto" }}
      >
        {printChart}
      </div>
    </>
  );
}
