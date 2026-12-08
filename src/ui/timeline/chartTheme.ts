/**
 * One chart palette for every surface. Colours are chosen for contrast on the
 * warm paper background and remain distinguishable in greyscale print.
 */
export const chartColors = {
  netWorth: "#0f5132",
  debt: "#a8431f",
  baseline: "#9a9388",
  gross: "#7b7469",
  tax: "#a8431f",
  net: "#0f5132",
  target: "#1d4ed8",
  grid: "#ded8cc",
  axis: "#6f6a60",
  series: [
    "#0f5132",
    "#4d7c5f",
    "#8bb29a",
    "#a8431f",
    "#cf8a58",
    "#5b6b8c",
    "#8c6d9e",
    "#6b8c8a",
  ],
} as const;

export const chartAxis = {
  stroke: chartColors.axis,
  tick: { fill: chartColors.axis, fontSize: 12 },
  tickLine: false,
  axisLine: false,
} as const;

export const chartTooltipStyle = {
  background: "#fffdf8",
  border: "1px solid #d8d1c4",
  borderRadius: 12,
  boxShadow: "0 8px 24px rgba(22, 22, 22, 0.08)",
  color: "#161616",
  fontSize: 13,
  padding: "10px 12px",
} as const;

/**
 * Recharts clamps the tooltip to the chart plot. The chart margins are 4px
 * left and 12px right, so reserve the Y-axis width plus 16px.
 */
export function chartTooltipWrapperStyle(yAxisWidth: number) {
  return { maxWidth: `calc(100% - ${yAxisWidth + 16}px)` };
}
