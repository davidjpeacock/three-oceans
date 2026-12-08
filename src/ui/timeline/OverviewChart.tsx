import { useId } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";

import type { ScenarioView } from "../results/buildView";
import { useFormatters, useMessages } from "../i18n/context";
import { ChartCanvas } from "./ChartCanvas";
import { ChartFrame } from "./ChartFrame";
import {
  chartAxis,
  chartColors,
  chartTooltipStyle,
  chartTooltipWrapperStyle,
} from "./chartTheme";
import { useTouchTooltip } from "./useTouchTooltip";
import styles from "./OverviewChart.module.css";

type OverviewPoint = {
  readonly t: number;
  readonly year: number;
  readonly age: number;
  readonly netWorth: number;
  readonly resolution: "monthly" | "annual" | "retirement";
};

function numberValue(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function buildPoints(view: ScenarioView): OverviewPoint[] {
  const points: OverviewPoint[] = view.timeline.rows.map((row) => {
    const year = numberValue(row.values["timeline.year"]);
    const month = numberValue(row.values["timeline.month"]);
    const age = numberValue(row.values["timeline.age"]);
    const netWorth = numberValue(row.values["portfolio.balance"]);
    const t =
      row.resolution === "monthly" ? year + (month - 1) / 12 : year + 0.5;

    return {
      t,
      year,
      age,
      netWorth,
      resolution: row.resolution,
    };
  });

  if (view.hasDrawdown) {
    const retirement = view.timeline.markers.retirement;
    points.push({
      t: retirement.year,
      year: retirement.year,
      age: retirement.age,
      netWorth: view.timeline.summary.retirementBalance,
      resolution: "retirement",
    });
  }

  return points.sort((a, b) => a.t - b.t);
}

function NetWorthTooltip({
  active,
  payload,
}: TooltipContentProps) {
  const messages = useMessages();
  const format = useFormatters();
  const point = payload?.[0]?.payload as OverviewPoint | undefined;
  if (!active || !point) return null;

  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>
        {messages.charts.overview.tooltip(point.year, point.age)}
      </p>
      <p className={styles.tooltipValue}>{format.money(point.netWorth)}</p>
    </div>
  );
}

export function OverviewChart({ view }: { readonly view: ScenarioView }) {
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.charts.overview;
  const touch = useTouchTooltip();
  const gradientId = `netWorthFill-${useId().replace(/:/g, "")}`;
  const points = buildPoints(view);
  const debtFree = view.timeline.markers.debtFree;
  const debtFreeMarker = debtFree
    ? {
        label: copy.debtFree,
        color: chartColors.debt,
        dashed: true,
        t: debtFree.year + (Number(debtFree.ym?.slice(5, 7) ?? 1) - 1) / 12,
      }
    : null;

  const legend = [
    { label: copy.netWorth, color: chartColors.netWorth },
    ...(view.hasDrawdown
      ? [
          {
            label: view.timeline.retired ? copy.drawdownStart : copy.retirement,
            color: chartColors.target,
            dashed: true,
          },
          {
            label: copy.planEnd,
            color: chartColors.axis,
            dashed: true,
          },
        ]
      : []),
    ...(debtFreeMarker
      ? [
          {
            label: copy.debtFree,
            color: chartColors.debt,
            dashed: true,
          },
        ]
      : []),
  ];

  const tableRows = points.map((point) => ({
    key: point.t,
    year: point.year,
    age: point.age,
    netWorth: point.netWorth,
  }));

  return (
    <ChartFrame
      title={copy.title}
      description={
        view.hasDrawdown
          ? view.timeline.retired
            ? copy.descriptionRetiredDrawdown
            : copy.descriptionDrawdown
          : view.timeline.retired
            ? copy.descriptionRetiredOnly
            : copy.descriptionAccumulation
      }
      legend={legend}
      table={{
        caption: view.timeline.retired
          ? view.hasDrawdown
            ? copy.captionRetiredDrawdown
            : copy.captionRetiredOnly
          : copy.captionDefault,
        columns: [
          {
            key: "year",
            label: messages.columns.core["timeline.year"],
          },
          {
            key: "age",
            label: messages.columns.core["timeline.age"],
            format: "age",
          },
          {
            key: "netWorth",
            label: messages.columns.core["portfolio.balance"],
            format: "money",
          },
        ],
        rows: tableRows,
      }}
    >
      <ChartCanvas
        defaultHeight={340}
        printWidth={640}
        interactionProps={touch.interactionProps}
      >
        <AreaChart
          data={points}
          accessibilityLayer={false}
          margin={{ top: 12, right: 12, bottom: 4, left: 4 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor={chartColors.netWorth}
                stopOpacity={0.18}
              />
              <stop
                offset="100%"
                stopColor={chartColors.netWorth}
                stopOpacity={0}
              />
            </linearGradient>
          </defs>
          <CartesianGrid
            stroke={chartColors.grid}
            strokeDasharray="2 6"
            vertical={false}
          />
          <XAxis
            dataKey="t"
            type="number"
            domain={["dataMin", "dataMax"]}
            tickFormatter={(value: number) => format.year(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            minTickGap={36}
          />
          <YAxis
            tickFormatter={(value: number) => format.compactMoney(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            width={68}
          />
          <Tooltip
            {...touch.activeProps}
            isAnimationActive={false}
            content={NetWorthTooltip}
            contentStyle={chartTooltipStyle}
            wrapperStyle={chartTooltipWrapperStyle(68)}
          />
          <Area
            type="monotone"
            dataKey="netWorth"
            name={copy.netWorth}
            stroke={chartColors.netWorth}
            strokeWidth={2.5}
            fill={`url(#${gradientId})`}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2 }}
            isAnimationActive={false}
          />
          {view.hasDrawdown ? (
            <>
              <ReferenceLine
                x={view.timeline.markers.retirement.year}
                stroke={chartColors.target}
                strokeDasharray="4 4"
              />
              <ReferenceLine
                x={view.timeline.markers.planEnd.year + 0.5}
                stroke={chartColors.axis}
                strokeDasharray="4 4"
              />
            </>
          ) : null}
          {debtFreeMarker ? (
            <ReferenceLine
              x={debtFreeMarker.t}
              stroke={chartColors.debt}
              strokeDasharray="4 4"
            />
          ) : null}
        </AreaChart>
      </ChartCanvas>
    </ChartFrame>
  );
}
