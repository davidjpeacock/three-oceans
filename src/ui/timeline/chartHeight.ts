import { createContext, useContext } from "react";

export type ChartHeight = number | `${number}%`;

export const ChartHeightContext = createContext<ChartHeight | null>(null);

/**
 * Charts use their normal fixed height in the results card, but the expanded
 * dialog provides "100%" so the same chart fills the larger canvas.
 */
export function useChartHeight(defaultHeight: number): ChartHeight {
  return useContext(ChartHeightContext) ?? defaultHeight;
}
