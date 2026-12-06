import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { TimelineRow } from "../../model/timeline";
import type { ScenarioView } from "../results/buildView";
import { formatCompactMoney, formatMoney, formatYear } from "../format";
import { ChartCanvas } from "./ChartCanvas";
import { ChartFrame, type ChartLegendItem } from "./ChartFrame";
import {
  chartAxis,
  chartColors,
  chartTooltipStyle,
} from "./chartTheme";
import styles from "./DetailCharts.module.css";

type DataRow = Record<string, string | number>;

const INCOME_SOURCES = [
  { source: "series.government", label: "Government", color: chartColors.series[0] },
  { source: "series.dbPension", label: "DB pension", color: chartColors.series[1] },
  { source: "series.lifDraw", label: "LIF", color: chartColors.series[2] },
  { source: "series.rrifDraw", label: "RRIF", color: chartColors.series[3] },
  { source: "series.rrspDraw", label: "RRSP", color: chartColors.series[4] },
  { source: "series.tfsaDraw", label: "TFSA", color: chartColors.series[5] },
] as const;

function numberValue(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function rowNumber(row: TimelineRow, key: string): number {
  return numberValue(row.values[key]);
}

function hasValue(rows: readonly TimelineRow[], key: string): boolean {
  return rows.some((row) => Math.abs(rowNumber(row, key)) > 0.005);
}

function yearOf(row: TimelineRow): number {
  return rowNumber(row, "timeline.year");
}

function ageOf(row: TimelineRow): number {
  return rowNumber(row, "timeline.age");
}

function moneyTooltip(value: unknown): string {
  return formatMoney(Number(value));
}

function IncomeChart({ view }: { readonly view: ScenarioView }) {
  const rows = view.annualRows;
  const sources = INCOME_SOURCES.filter((source) =>
    hasValue(rows, source.source),
  ).map((source, index) => ({
    ...source,
    dataKey: `income_${index}`,
  }));
  const hasTarget = hasValue(rows, "series.targetNet");
  const hasNet = hasValue(rows, "series.netIncome");

  if (sources.length === 0) return null;

  const data: DataRow[] = rows.map((row) => {
    const entry: DataRow = {
      key: String(yearOf(row)),
      year: yearOf(row),
      age: ageOf(row),
      net: rowNumber(row, "series.netIncome"),
      target: rowNumber(row, "series.targetNet"),
    };
    sources.forEach((source) => {
      entry[source.dataKey] = rowNumber(row, source.source);
    });
    return entry;
  });

  const legend: ChartLegendItem[] = [
    ...sources.map((source) => ({
      label: source.label,
      color: source.color,
    })),
    ...(hasNet ? [{ label: "Net income", color: chartColors.net }] : []),
    ...(hasTarget
      ? [{ label: "Target", color: chartColors.target, dashed: true }]
      : []),
  ];

  const tableColumns = [
    { key: "year", label: "Year" },
    { key: "age", label: "Age", format: "age" as const },
    ...sources.map((source) => ({
      key: source.dataKey,
      label: source.label,
      format: "money" as const,
    })),
    ...(hasNet
      ? [{ key: "net", label: "Net income", format: "money" as const }]
      : []),
    ...(hasTarget
      ? [{ key: "target", label: "Target", format: "money" as const }]
      : []),
  ];

  return (
    <ChartFrame
      eyebrow="Retirement income"
      title="Income by source"
      description="Where each retirement dollar comes from, against the after-tax target."
      legend={legend}
      table={{
        caption: "Annual retirement income by source.",
        columns: tableColumns,
        rows: data,
      }}
    >
      <ChartCanvas defaultHeight={310} printWidth={640}>
        <ComposedChart
          data={data}
          accessibilityLayer={false}
          margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
        >
          <CartesianGrid
            stroke={chartColors.grid}
            strokeDasharray="2 6"
            vertical={false}
          />
          <XAxis
            dataKey="year"
            tickFormatter={(value: number) => formatYear(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            minTickGap={28}
          />
          <YAxis
            tickFormatter={(value: number) => formatCompactMoney(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            width={64}
          />
          <Tooltip
            formatter={moneyTooltip}
            contentStyle={chartTooltipStyle}
          />
          {sources.map((source) => (
            <Bar
              key={source.dataKey}
              dataKey={source.dataKey}
              name={source.label}
              stackId="income"
              fill={source.color}
              isAnimationActive={false}
            />
          ))}
          {hasNet ? (
            <Line
              type="monotone"
              dataKey="net"
              name="Net income"
              stroke={chartColors.net}
              strokeWidth={2.5}
              dot={false}
              isAnimationActive={false}
            />
          ) : null}
          {hasTarget ? (
            <Line
              type="monotone"
              dataKey="target"
              name="Target"
              stroke={chartColors.target}
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
              isAnimationActive={false}
            />
          ) : null}
        </ComposedChart>
      </ChartCanvas>
    </ChartFrame>
  );
}

function TaxChart({ view }: { readonly view: ScenarioView }) {
  const rows = view.annualRows;
  if (
    !hasValue(rows, "series.totalGross") &&
    !hasValue(rows, "series.tax") &&
    !hasValue(rows, "series.netIncome")
  ) {
    return null;
  }

  const data: DataRow[] = rows.map((row) => ({
    key: String(yearOf(row)),
    year: yearOf(row),
    age: ageOf(row),
    gross: rowNumber(row, "series.totalGross"),
    tax: rowNumber(row, "series.tax"),
    net: rowNumber(row, "series.netIncome"),
  }));

  return (
    <ChartFrame
      eyebrow="Tax"
      title="Gross, tax, and net"
      description="The gap between portfolio and benefit income and what actually lands after Canadian income tax."
      legend={[
        { label: "Gross income", color: chartColors.gross },
        { label: "Estimated tax", color: chartColors.tax },
        { label: "Net income", color: chartColors.net },
      ]}
      table={{
        caption: "Annual gross income, estimated tax, and net income.",
        columns: [
          { key: "year", label: "Year" },
          { key: "age", label: "Age", format: "age" },
          { key: "gross", label: "Gross", format: "money" },
          { key: "tax", label: "Tax", format: "money" },
          { key: "net", label: "Net", format: "money" },
        ],
        rows: data,
      }}
    >
      <ChartCanvas defaultHeight={310} printWidth={300}>
        <LineChart
          data={data}
          accessibilityLayer={false}
          margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
        >
          <CartesianGrid
            stroke={chartColors.grid}
            strokeDasharray="2 6"
            vertical={false}
          />
          <XAxis
            dataKey="year"
            tickFormatter={(value: number) => formatYear(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            minTickGap={28}
          />
          <YAxis
            tickFormatter={(value: number) => formatCompactMoney(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            width={64}
          />
          <Tooltip
            formatter={moneyTooltip}
            contentStyle={chartTooltipStyle}
          />
          <Line
            type="monotone"
            dataKey="gross"
            name="Gross income"
            stroke={chartColors.gross}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="tax"
            name="Estimated tax"
            stroke={chartColors.tax}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="net"
            name="Net income"
            stroke={chartColors.net}
            strokeWidth={2.5}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ChartCanvas>
    </ChartFrame>
  );
}

function CompositionChart({ view }: { readonly view: ScenarioView }) {
  const rows = view.annualRows;
  const accounts = view.drawdownAccounts
    .map((account, index) => {
      const columnId = `account.${account.key}.endBalance`;
      return {
        columnId,
        dataKey: `account_${index}`,
        label: account.name,
        color: chartColors.series[index % chartColors.series.length] ?? chartColors.netWorth,
      };
    })
    .filter((account) => hasValue(rows, account.columnId));

  if (accounts.length === 0) return null;

  const data: DataRow[] = rows.map((row) => {
    const entry: DataRow = {
      key: String(yearOf(row)),
      year: yearOf(row),
      age: ageOf(row),
      total: 0,
    };
    let total = 0;
    accounts.forEach((account) => {
      const value = rowNumber(row, account.columnId);
      entry[account.dataKey] = value;
      total += value;
    });
    entry.total = total;
    return entry;
  });

  return (
    <ChartFrame
      eyebrow="Portfolio"
      title="Portfolio composition"
      description="How the registered accounts and the TFSA are drawn down over retirement."
      legend={accounts.map((account) => ({
        label: account.label,
        color: account.color,
      }))}
      table={{
        caption: "Account balances at the end of each retirement year.",
        columns: [
          { key: "year", label: "Year" },
          { key: "age", label: "Age", format: "age" },
          ...accounts.map((account) => ({
            key: account.dataKey,
            label: account.label,
            format: "money" as const,
          })),
          { key: "total", label: "Total", format: "money" },
        ],
        rows: data,
      }}
    >
      <ChartCanvas defaultHeight={310} printWidth={300}>
        <AreaChart
          data={data}
          accessibilityLayer={false}
          margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
        >
          <CartesianGrid
            stroke={chartColors.grid}
            strokeDasharray="2 6"
            vertical={false}
          />
          <XAxis
            dataKey="year"
            tickFormatter={(value: number) => formatYear(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            minTickGap={28}
          />
          <YAxis
            tickFormatter={(value: number) => formatCompactMoney(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            width={64}
          />
          <Tooltip
            formatter={moneyTooltip}
            contentStyle={chartTooltipStyle}
          />
          {accounts.map((account) => (
            <Area
              key={account.dataKey}
              type="monotone"
              dataKey={account.dataKey}
              name={account.label}
              stackId="portfolio"
              stroke={account.color}
              fill={account.color}
              fillOpacity={0.72}
              isAnimationActive={false}
            />
          ))}
        </AreaChart>
      </ChartCanvas>
    </ChartFrame>
  );
}

export function DetailCharts({ view }: { readonly view: ScenarioView }) {
  if (!view.hasDrawdown) return null;

  const charts = [
    <IncomeChart key="income" view={view} />,
    <TaxChart key="tax" view={view} />,
    <CompositionChart key="composition" view={view} />,
  ].filter(Boolean);

  if (charts.length === 0) return null;

  return <div className={styles.grid}>{charts}</div>;
}
