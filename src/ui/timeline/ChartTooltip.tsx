import { Tooltip, usePlotArea, type TooltipContentType } from "recharts";

import { useChartTooltipActive } from "./chartTooltipContext";

/**
 * The one Recharts Tooltip in the app. ChartCanvas owns the pointer and touch
 * state, so a chart gets the shared release, offset, animation, and width rules
 * by rendering this component instead of wiring its own Tooltip.
 */
export function ChartTooltip({
  content,
}: {
  readonly content: TooltipContentType;
}) {
  const active = useChartTooltipActive();
  const plotArea = usePlotArea();
  // Recharts clamps a tooltip to the plot but does not cap its width. Use the
  // same plot width so custom content can never spill past the axis or card.
  const widthProps =
    plotArea && plotArea.width > 0
      ? { wrapperStyle: { maxWidth: plotArea.width } }
      : {};

  return (
    <Tooltip
      {...(active === undefined ? {} : { active })}
      isAnimationActive={false}
      content={content}
      offset={6}
      {...widthProps}
    />
  );
}
