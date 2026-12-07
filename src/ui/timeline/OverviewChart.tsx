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
import { formatCompactMoney, formatMoney, formatYear } from "../format";
import { ChartCanvas } from "./ChartCanvas";
import { ChartFrame } from "./ChartFrame";
import {
  chartAxis,
  chartColors,
  chartTooltipStyle,
} from "./chartTheme";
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
  const point = payload?.[0]?.payload as OverviewPoint | undefined;
  if (!active || !point) return null;

  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>
        {point.year} · age {point.age}
      </p>
      <p className={styles.tooltipValue}>{formatMoney(point.netWorth)}</p>
    </div>
  );
}

export function OverviewChart({ view }: { readonly view: ScenarioView }) {
  const gradientId = `netWorthFill-${useId().replace(/:/g, "")}`;
  const points = buildPoints(view);
  const debtFree = view.timeline.markers.debtFree;
  const debtFreeMarker = debtFree
    ? {
        label: "Debt-free",
        color: chartColors.debt,
        dashed: true,
        t: debtFree.year + (Number(debtFree.ym?.slice(5, 7) ?? 1) - 1) / 12,
      }
    : null;

  const legend = [
    { label: "Net worth", color: chartColors.netWorth },
    ...(view.hasDrawdown
      ? [
          {
            label: view.timeline.retired ? "Drawdown start" : "Retirement",
            color: chartColors.target,
            dashed: true,
          },
          {
            label: "Plan end",
            color: chartColors.axis,
            dashed: true,
          },
        ]
      : []),
    ...(debtFreeMarker
      ? [
          {
            label: "Debt-free",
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
      title="Net worth over time"
      description={
        view.hasDrawdown
          ? view.timeline.retired
            ? "Drawdown from today's balances, with debt freedom in the same view."
            : "Pre-retirement, retirement drawdown, and debt freedom in one continuous line."
          : view.timeline.retired
            ? "A projection-only timeline; no account or pension enters drawdown."
            : "The pre-retirement projection, before any retirement drawdown begins."
      }
      legend={legend}
      table={{
        caption: view.timeline.retired
          ? view.hasDrawdown
            ? "Net worth by period, annual through the drawdown years."
            : "Net worth by month for a projection-only plan."
          : "Net worth by period. Monthly before retirement, annual in retirement.",
        columns: [
          { key: "year", label: "Year" },
          { key: "age", label: "Age", format: "age" },
          { key: "netWorth", label: "Net worth", format: "money" },
        ],
        rows: tableRows,
      }}
    >
      <ChartCanvas defaultHeight={340} printWidth={640}>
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
            tickFormatter={(value: number) => formatYear(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            minTickGap={36}
          />
          <YAxis
            tickFormatter={(value: number) => formatCompactMoney(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            width={68}
          />
          <Tooltip
            content={NetWorthTooltip}
            contentStyle={chartTooltipStyle}
          />
          <Area
            type="monotone"
            dataKey="netWorth"
            name="Net worth"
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
