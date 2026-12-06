import {
  CartesianGrid,
  Line,
  LineChart,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";

import type { DebtChartPoint } from "../../model/timeline";
import type { ScenarioView } from "../results/buildView";
import {
  formatCompactMoney,
  formatMoney,
  formatPercent,
  formatYear,
  formatYearMonth,
} from "../format";
import { ChartCanvas } from "./ChartCanvas";
import { ChartFrame } from "./ChartFrame";
import {
  chartAxis,
  chartColors,
  chartTooltipStyle,
} from "./chartTheme";
import styles from "./DebtPanel.module.css";

type DebtPoint = DebtChartPoint & { readonly t: number };

function pointTime(ym: string): number {
  const year = Number(ym.slice(0, 4));
  const month = Number(ym.slice(5, 7));
  return year + (month - 1) / 12;
}

function buildPoints(view: ScenarioView): DebtPoint[] {
  return view.timeline.debtSeries.map((point) => ({
    ...point,
    t: pointTime(point.ym),
  }));
}

function DebtTooltip({
  active,
  payload,
}: TooltipContentProps) {
  const point = payload?.[0]?.payload as DebtPoint | undefined;
  if (!active || !point) return null;

  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{formatYearMonth(point.ym)}</p>
      <p className={styles.tooltipValue}>{formatMoney(point.remainingDebt)}</p>
      <p className={styles.tooltipSub}>
        Minimums only: {formatMoney(point.baselineRemainingDebt)}
      </p>
    </div>
  );
}

function InterestTooltip({
  active,
  payload,
}: TooltipContentProps) {
  const point = payload?.[0]?.payload as DebtPoint | undefined;
  if (!active || !point) return null;

  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{formatYearMonth(point.ym)}</p>
      <p className={styles.tooltipValue}>
        {formatMoney(point.cumulativeInterest)}
      </p>
      <p className={styles.tooltipSub}>Cumulative interest</p>
    </div>
  );
}

function DebtPayoffChart({ points }: { readonly points: readonly DebtPoint[] }) {
  if (points.length === 0) return null;

  return (
    <ChartFrame
      eyebrow="Debt"
      title="Remaining debt"
      description="The payoff path against a minimums-only baseline."
      legend={[
        { label: "With top-up", color: chartColors.debt },
        { label: "Minimums only", color: chartColors.baseline, dashed: true },
      ]}
      table={{
        caption: "Remaining debt by month, with and without the top-up.",
        columns: [
          { key: "ym", label: "Month" },
          { key: "remainingDebt", label: "Remaining", format: "money" },
          {
            key: "baselineRemainingDebt",
            label: "Minimums only",
            format: "money",
          },
        ],
        rows: points.map((point) => ({
          key: point.ym,
          ym: formatYearMonth(point.ym),
          remainingDebt: point.remainingDebt,
          baselineRemainingDebt: point.baselineRemainingDebt,
        })),
      }}
    >
      <ChartCanvas defaultHeight={280} printWidth={300}>
        <LineChart
          data={points}
          accessibilityLayer={false}
          margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
        >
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
            tickCount={4}
            minTickGap={30}
          />
          <YAxis
            tickFormatter={(value: number) => formatCompactMoney(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            width={64}
          />
          <Tooltip content={DebtTooltip} contentStyle={chartTooltipStyle} />
          <Line
            type="monotone"
            dataKey="remainingDebt"
            name="With top-up"
            stroke={chartColors.debt}
            strokeWidth={2.5}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="baselineRemainingDebt"
            name="Minimums only"
            stroke={chartColors.baseline}
            strokeWidth={2}
            strokeDasharray="5 4"
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ChartCanvas>
    </ChartFrame>
  );
}

function InterestChart({ points }: { readonly points: readonly DebtPoint[] }) {
  if (points.length === 0) return null;

  return (
    <ChartFrame
      eyebrow="Debt"
      title="Cumulative interest"
      description="The cost of carrying the balances until they reach zero."
      legend={[{ label: "Interest paid", color: chartColors.tax }]}
      table={{
        caption: "Cumulative interest by month.",
        columns: [
          { key: "ym", label: "Month" },
          { key: "cumulativeInterest", label: "Interest", format: "money" },
        ],
        rows: points.map((point) => ({
          key: point.ym,
          ym: formatYearMonth(point.ym),
          cumulativeInterest: point.cumulativeInterest,
        })),
      }}
    >
      <ChartCanvas defaultHeight={280} printWidth={300}>
        <LineChart
          data={points}
          accessibilityLayer={false}
          margin={{ top: 8, right: 12, bottom: 4, left: 4 }}
        >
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
            tickCount={4}
            minTickGap={30}
          />
          <YAxis
            tickFormatter={(value: number) => formatCompactMoney(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            width={64}
          />
          <Tooltip content={InterestTooltip} contentStyle={chartTooltipStyle} />
          <Line
            type="monotone"
            dataKey="cumulativeInterest"
            name="Interest paid"
            stroke={chartColors.tax}
            strokeWidth={2.5}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ChartCanvas>
    </ChartFrame>
  );
}

export function DebtPanel({ view }: { readonly view: ScenarioView }) {
  if (!view.hasDebt) return null;

  const points = buildPoints(view);
  const last = points[points.length - 1];
  const totalStartingDebt = view.scenario.debts.loans.reduce(
    (sum, loan) => sum + loan.balance,
    0,
  );
  const debtFree = view.timeline.summary.debtFree;

  return (
    <section className={styles.panel} aria-labelledby="debt-heading">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Debt</p>
          <h2 id="debt-heading">The payoff path</h2>
          <p className={styles.description}>
            {view.scenario.debts.rollover.enabled
              ? `${view.scenario.debts.strategy} ordering, with freed payments rolled back into the plan once the balances are gone.`
              : `${view.scenario.debts.strategy} ordering with the configured payment pool; freed payments are not rolled into investments.`}
          </p>
        </div>
      </header>

      <div className={styles.metrics}>
        <div className={styles.metric}>
          <p className={styles.metricLabel}>Starting debt</p>
          <p className={styles.metricValue}>{formatMoney(totalStartingDebt)}</p>
        </div>
        <div className={styles.metric}>
          <p className={styles.metricLabel}>Debt-free</p>
          <p className={styles.metricValue}>
            {debtFree ? formatYearMonth(debtFree.period) : "Not reached"}
          </p>
          {debtFree ? (
            <p className={styles.metricSub}>Age {debtFree.age}</p>
          ) : null}
        </div>
        <div className={styles.metric}>
          <p className={styles.metricLabel}>Interest paid</p>
          <p className={styles.metricValue}>
            {formatMoney(last?.cumulativeInterest ?? 0)}
          </p>
        </div>
        <div className={styles.metric}>
          <p className={styles.metricLabel}>Minimums-only balance</p>
          <p className={styles.metricValue}>
            {formatMoney(last?.baselineRemainingDebt ?? 0)}
          </p>
          <p className={styles.metricSub}>At the payoff date</p>
        </div>
      </div>

      <div className={styles.loans}>
        <h3>Loans</h3>
        <ul>
          {view.scenario.debts.loans.map((loan) => (
            <li key={loan.id}>
              <span className={styles.loanName}>{loan.name}</span>
              <span className={styles.loanMeta}>
                {formatMoney(loan.balance)} at {formatPercent(loan.rate)}
              </span>
              <span className={styles.loanMeta}>
                {formatMoney(loan.minPayment)} minimum
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className={styles.charts}>
        <DebtPayoffChart points={points} />
        <InterestChart points={points} />
      </div>
    </section>
  );
}
