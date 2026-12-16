import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceLine,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";

import type { TimelineRow } from "../../model/timeline";
import { useFormatters, useMessages } from "../i18n/context";
import type { ScenarioView } from "../results/buildView";
import { drawdownAccountLabel } from "./accountLabel";
import { ChartCanvas } from "./ChartCanvas";
import { ChartFrame, type ChartLegendItem } from "./ChartFrame";
import { ChartTooltip } from "./ChartTooltip";
import { ChartTooltipContent } from "./ChartTooltipContent";
import { chartAxis, chartColors } from "./chartTheme";
import styles from "./DetailCharts.module.css";

type DataRow = Record<string, string | number> & {
  oneOff?: number;
};

const INCOME_SOURCES = [
  { source: "series.government", key: "government", color: chartColors.series[0] },
  { source: "series.dbPension", key: "dbPension", color: chartColors.series[1] },
  { source: "series.lifDraw", key: "lif", color: chartColors.series[2] },
  { source: "series.rrifDraw", key: "rrif", color: chartColors.series[3] },
  { source: "series.rrspDraw", key: "rrsp", color: chartColors.series[4] },
  { source: "series.rdspDraw", key: "rdsp", color: chartColors.series[7] },
  {
    source: "series.unlockedLiraDraw",
    key: "unlockedLira",
    color: chartColors.series[6],
  },
  { source: "series.tfsaDraw", key: "tfsa", color: chartColors.series[5] },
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

function DetailTooltip({
  active,
  payload,
  showEmpty = false,
}: TooltipContentProps & { readonly showEmpty?: boolean }) {
  const messages = useMessages();
  const format = useFormatters();
  if (!active || !payload || payload.length === 0) return null;

  const point = payload[0]?.payload as DataRow | undefined;
  const year = Number(point?.year);
  const age = Number(point?.age);
  const ageLabel = messages.columns.core["timeline.age"];
  const header = [
    Number.isFinite(year) ? format.year(year) : "",
    Number.isFinite(age) ? `${ageLabel} ${format.value(age, "age")}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const rows = payload
    .filter((entry) => {
      const value = Number(entry.value);
      return Number.isFinite(value) && Math.abs(value) > 0.005;
    })
    .map((entry) => ({
      key: String(entry.dataKey ?? entry.name),
      name: String(entry.name ?? entry.dataKey ?? ""),
      value: format.money(Number(entry.value)),
      color: entry.color,
    }));

  const oneOff = Number(point?.oneOff);
  if (Number.isFinite(oneOff) && oneOff > 0.005) {
    rows.push({
      key: "oneOffExpense",
      name: messages.detailCharts.oneOffExpense,
      value: format.money(oneOff),
      color: chartColors.target,
    });
  }

  if (rows.length === 0 && !showEmpty) return null;

  return <ChartTooltipContent label={header} rows={rows} />;
}

/**
 * Composition keeps the year header even when every balance is zero, so a
 * finger that reaches the end of the plotted range still has a stable target.
 */
function CompositionTooltip(props: TooltipContentProps) {
  return <DetailTooltip {...props} showEmpty />;
}

/**
 * Recharts reads a string dataKey as a path, so account keys are sanitized and
 * deduplicated before they become row fields. The label is never identity.
 */
function seriesDataKey(accountKey: string, used: Set<string>): string {
  const base = `account_${accountKey.replace(/[^a-zA-Z0-9_]/g, "_")}`;
  let candidate = base;
  let suffix = 1;
  while (used.has(candidate)) {
    candidate = `${base}_${suffix}`;
    suffix += 1;
  }
  used.add(candidate);
  return candidate;
}

function IncomeChart({ view }: { readonly view: ScenarioView }) {
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.detailCharts;
  const rows = view.annualRows;
  const sources = INCOME_SOURCES.filter((source) =>
    hasValue(rows, source.source),
  ).map((source, index) => ({
    ...source,
    label: copy[source.key],
    dataKey: `income_${index}`,
  }));
  const hasTarget = hasValue(rows, "series.targetNet");
  const hasNet = hasValue(rows, "series.netIncome");

  if (sources.length === 0) return null;

  const data: DataRow[] = rows.map((row) => {
    const year = yearOf(row);
    const oneOff = (view.oneOffExpensesByYear.get(year) ?? []).reduce(
      (sum, expense) => sum + expense.amount,
      0,
    );
    const entry: DataRow = {
      key: String(year),
      year,
      age: ageOf(row),
      net: rowNumber(row, "series.netIncome"),
      target: rowNumber(row, "series.targetNet"),
      oneOff,
    };
    sources.forEach((source) => {
      entry[source.dataKey] = rowNumber(row, source.source);
    });
    return entry;
  });

  const firstYear = Number(data[0]?.year ?? 0);
  const lastYear = Number(data[data.length - 1]?.year ?? 0);
  const debtFreeYear = view.timeline.markers.debtFree?.year;
  const showDebtFree =
    debtFreeYear !== undefined &&
    debtFreeYear >= firstYear &&
    debtFreeYear <= lastYear;

  const legend: ChartLegendItem[] = [
    ...sources.map((source) => ({
      label: source.label,
      color: source.color,
    })),
    ...(hasNet ? [{ label: copy.netIncome, color: chartColors.net }] : []),
    ...(hasTarget
      ? [{ label: copy.target, color: chartColors.target, dashed: true }]
      : []),
    ...(showDebtFree
      ? [{ label: copy.debtFree, color: chartColors.debt, dashed: true }]
      : []),
  ];

  const tableColumns = [
    { key: "year", label: messages.columns.core["timeline.year"] },
    {
      key: "age",
      label: messages.columns.core["timeline.age"],
      format: "age" as const,
    },
    ...sources.map((source) => ({
      key: source.dataKey,
      label: source.label,
      format: "money" as const,
    })),
    ...(hasNet
      ? [
          {
            key: "net",
            label: copy.netIncome,
            format: "money" as const,
          },
        ]
      : []),
    ...(hasTarget
      ? [{ key: "target", label: copy.target, format: "money" as const }]
      : []),
  ];

  return (
    <ChartFrame
      eyebrow={copy.incomeEyebrow}
      title={copy.incomeTitle}
      description={copy.incomeDescription}
      legend={legend}
      table={{
        caption: copy.incomeCaption,
        columns: tableColumns,
        rows: data,
      }}
    >
      <ChartCanvas defaultHeight={310} printSize="full">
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
            tickFormatter={(value: number) => format.year(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            minTickGap={28}
          />
          <YAxis
            tickFormatter={(value: number) => format.compactMoney(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            width={64}
          />
          <ChartTooltip content={DetailTooltip} />
          {showDebtFree ? (
            <ReferenceLine
              x={debtFreeYear}
              stroke={chartColors.debt}
              strokeDasharray="3 3"
              strokeWidth={1.5}
            />
          ) : null}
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
              name={copy.netIncome}
              stroke={chartColors.net}
              strokeWidth={2.5}
              dot={false}
              isAnimationActive={false}
            />
          ) : null}
          {hasTarget ? (
            <Line
              type="stepAfter"
              dataKey="target"
              name={copy.target}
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
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.detailCharts;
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
      eyebrow={copy.taxEyebrow}
      title={copy.taxTitle}
      description={copy.taxDescription}
      legend={[
        { label: copy.grossIncome, color: chartColors.gross },
        { label: copy.estimatedTax, color: chartColors.tax },
        { label: copy.netIncome, color: chartColors.net },
      ]}
      table={{
        caption: copy.taxCaption,
        columns: [
          { key: "year", label: messages.columns.core["timeline.year"] },
          {
            key: "age",
            label: messages.columns.core["timeline.age"],
            format: "age",
          },
          { key: "gross", label: copy.gross, format: "money" },
          { key: "tax", label: copy.tax, format: "money" },
          { key: "net", label: copy.net, format: "money" },
        ],
        rows: data,
      }}
    >
      <ChartCanvas defaultHeight={310} printSize="half">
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
            tickFormatter={(value: number) => format.year(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            minTickGap={28}
          />
          <YAxis
            tickFormatter={(value: number) => format.compactMoney(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            width={64}
          />
          <ChartTooltip content={DetailTooltip} />
          <Line
            type="monotone"
            dataKey="gross"
            name={copy.grossIncome}
            stroke={chartColors.gross}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="tax"
            name={copy.estimatedTax}
            stroke={chartColors.tax}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="net"
            name={copy.netIncome}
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
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.detailCharts;
  const rows = view.annualRows;
  const usedDataKeys = new Set<string>();
  const accounts = view.drawdownAccounts
    .map((account, index) => {
      const columnId = `account.${account.key}.endBalance`;
      return {
        id: account.key,
        columnId,
        dataKey: seriesDataKey(account.key, usedDataKeys),
        label: drawdownAccountLabel(account),
        color:
          chartColors.series[index % chartColors.series.length] ??
          chartColors.netWorth,
      };
    })
    .filter((account) => hasValue(rows, account.columnId));

  if (accounts.length === 0) return null;

  // Recharts registers each series once and keeps that order while stable data
  // keys are reused. Remount when the ordered series change so the stack and
  // tooltip follow the current accounts after a sample or plan switch.
  const seriesKey = accounts.map((account) => account.dataKey).join("|");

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
      eyebrow={copy.portfolioEyebrow}
      title={copy.portfolioTitle}
      description={copy.portfolioDescription}
      legend={accounts.map((account) => ({
        id: account.id,
        label: account.label,
        color: account.color,
      }))}
      table={{
        caption: copy.portfolioCaption,
        columns: [
          { key: "year", label: messages.columns.core["timeline.year"] },
          {
            key: "age",
            label: messages.columns.core["timeline.age"],
            format: "age",
          },
          ...accounts.map((account) => ({
            key: account.dataKey,
            label: account.label,
            format: "money" as const,
          })),
          { key: "total", label: copy.total, format: "money" },
        ],
        rows: data,
      }}
    >
      <ChartCanvas
        defaultHeight={310}
        printSize="half"
        seriesKey={seriesKey}
      >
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
            tickFormatter={(value: number) => format.year(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            minTickGap={28}
          />
          <YAxis
            tickFormatter={(value: number) => format.compactMoney(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            width={64}
          />
          <ChartTooltip content={CompositionTooltip} />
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
