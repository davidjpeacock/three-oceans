import {
  cloneElement,
  type HTMLAttributes,
  type ReactElement,
} from "react";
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
  interactionProps,
}: {
  readonly defaultHeight: number;
  readonly printWidth: number;
  readonly children: ReactElement;
  readonly interactionProps?: HTMLAttributes<HTMLDivElement>;
}) {
  const height = useChartHeight(defaultHeight);
  const printHeight = typeof height === "number" ? height : defaultHeight;
  const printChart = cloneElement(
    children as ReactElement<ChartElementProps>,
    { width: printWidth, height: printHeight },
  );

  return (
    <>
      <div className="screen-only" {...interactionProps}>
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
    </>
  );
}
