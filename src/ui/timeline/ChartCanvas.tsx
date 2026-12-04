import type { ReactElement } from "react";
import { ResponsiveContainer } from "recharts";

import { useChartHeight } from "./chartHeight";

export function ChartCanvas({
  defaultHeight,
  children,
}: {
  readonly defaultHeight: number;
  readonly children: ReactElement;
}) {
  const height = useChartHeight(defaultHeight);
  return (
    <ResponsiveContainer width="100%" height={height}>
      {children}
    </ResponsiveContainer>
  );
}
