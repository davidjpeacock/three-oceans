import { createContext, useContext } from "react";

type ChartTooltipActive = {
  readonly active: boolean | undefined;
};

export const ChartTooltipActiveContext =
  createContext<ChartTooltipActive | null>(null);

/**
 * `active` is undefined for a mouse pointer, which lets Recharts run the
 * tooltip itself. Touch and pen gestures control it so a held finger shows the
 * tooltip and lifting releases it.
 */
export function useChartTooltipActive(): boolean | undefined {
  const value = useContext(ChartTooltipActiveContext);
  if (!value) {
    throw new Error("ChartTooltip must be rendered inside ChartCanvas.");
  }
  return value.active;
}
