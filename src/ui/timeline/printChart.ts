/**
 * The paper sizes for every chart. The screen sizes stay with each chart, but
 * print uses these shared dimensions so a new chart cannot invent another
 * paper width or height.
 */
export const PRINT_CHART_SIZE = {
  overview: { width: 640, height: 290 },
  full: { width: 640, height: 280 },
  half: { width: 320, height: 160 },
  debt: { width: 320, height: 130 },
} as const;

export type PrintChartSize = keyof typeof PRINT_CHART_SIZE;
