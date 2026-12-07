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
import { useFormatters, useMessages } from "../i18n/context";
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
  const messages = useMessages();
  const format = useFormatters();
  const point = payload?.[0]?.payload as DebtPoint | undefined;
  if (!active || !point) return null;

  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{format.yearMonth(point.ym)}</p>
      <p className={styles.tooltipValue}>{format.money(point.remainingDebt)}</p>
      <p className={styles.tooltipSub}>
        {messages.debt.minimumsOnlyValue(
          format.money(point.baselineRemainingDebt),
        )}
      </p>
    </div>
  );
}

function InterestTooltip({
  active,
  payload,
}: TooltipContentProps) {
  const messages = useMessages();
  const format = useFormatters();
  const point = payload?.[0]?.payload as DebtPoint | undefined;
  if (!active || !point) return null;

  return (
    <div className={styles.tooltip}>
      <p className={styles.tooltipLabel}>{format.yearMonth(point.ym)}</p>
      <p className={styles.tooltipValue}>
        {format.money(point.cumulativeInterest)}
      </p>
      <p className={styles.tooltipSub}>{messages.debt.cumulativeInterest}</p>
    </div>
  );
}

function DebtPayoffChart({ points }: { readonly points: readonly DebtPoint[] }) {
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.debt;
  if (points.length === 0) return null;

  return (
    <ChartFrame
      eyebrow={copy.eyebrow}
      title={copy.remainingTitle}
      description={copy.remainingDescription}
      legend={[
        { label: copy.withTopUp, color: chartColors.debt },
        {
          label: copy.minimumsOnly,
          color: chartColors.baseline,
          dashed: true,
        },
      ]}
      table={{
        caption: copy.remainingCaption,
        columns: [
          { key: "ym", label: messages.columns.core["timeline.month"] },
          { key: "remainingDebt", label: copy.remaining, format: "money" },
          {
            key: "baselineRemainingDebt",
            label: copy.minimumsOnly,
            format: "money",
          },
        ],
        rows: points.map((point) => ({
          key: point.ym,
          ym: format.yearMonth(point.ym),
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
            tickFormatter={(value: number) => format.year(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            tickCount={4}
            minTickGap={30}
          />
          <YAxis
            tickFormatter={(value: number) => format.compactMoney(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            width={64}
          />
          <Tooltip content={DebtTooltip} contentStyle={chartTooltipStyle} />
          <Line
            type="monotone"
            dataKey="remainingDebt"
            name={copy.withTopUp}
            stroke={chartColors.debt}
            strokeWidth={2.5}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="baselineRemainingDebt"
            name={copy.minimumsOnly}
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
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.debt;
  if (points.length === 0) return null;

  return (
    <ChartFrame
      eyebrow={copy.eyebrow}
      title={copy.interestTitle}
      description={copy.interestDescription}
      legend={[{ label: copy.interestLegend, color: chartColors.tax }]}
      table={{
        caption: copy.interestCaption,
        columns: [
          { key: "ym", label: messages.columns.core["timeline.month"] },
          { key: "cumulativeInterest", label: copy.interest, format: "money" },
        ],
        rows: points.map((point) => ({
          key: point.ym,
          ym: format.yearMonth(point.ym),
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
            tickFormatter={(value: number) => format.year(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            tickCount={4}
            minTickGap={30}
          />
          <YAxis
            tickFormatter={(value: number) => format.compactMoney(value)}
            tick={chartAxis.tick}
            tickLine={chartAxis.tickLine}
            axisLine={chartAxis.axisLine}
            width={64}
          />
          <Tooltip content={InterestTooltip} contentStyle={chartTooltipStyle} />
          <Line
            type="monotone"
            dataKey="cumulativeInterest"
            name={copy.interestLegend}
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
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.debt;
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
          <p className={styles.eyebrow}>{copy.eyebrow}</p>
          <h2 id="debt-heading">{copy.title}</h2>
          <p className={styles.description}>
            {view.scenario.debts.rollover.enabled
              ? copy.descriptionRollover(view.scenario.debts.strategy)
              : copy.description(view.scenario.debts.strategy)}
          </p>
        </div>
      </header>

      <div className={styles.metrics}>
        <div className={styles.metric}>
          <p className={styles.metricLabel}>{copy.startingDebt}</p>
          <p className={styles.metricValue}>{format.money(totalStartingDebt)}</p>
        </div>
        <div className={styles.metric}>
          <p className={styles.metricLabel}>{copy.debtFree}</p>
          <p className={styles.metricValue}>
            {debtFree ? format.yearMonth(debtFree.period) : copy.notReached}
          </p>
          {debtFree ? (
            <p className={styles.metricSub}>{messages.common.age(debtFree.age)}</p>
          ) : null}
        </div>
        <div className={styles.metric}>
          <p className={styles.metricLabel}>{copy.interestPaid}</p>
          <p className={styles.metricValue}>
            {format.money(last?.cumulativeInterest ?? 0)}
          </p>
        </div>
        <div className={styles.metric}>
          <p className={styles.metricLabel}>{copy.minimumsBalance}</p>
          <p className={styles.metricValue}>
            {format.money(last?.baselineRemainingDebt ?? 0)}
          </p>
          <p className={styles.metricSub}>{copy.atPayoff}</p>
        </div>
      </div>

      <div className={styles.loans}>
        <h3>{copy.loans}</h3>
        <ul>
          {view.scenario.debts.loans.map((loan) => (
            <li key={loan.id}>
              <span className={styles.loanName}>{loan.name}</span>
              <span className={styles.loanMeta}>
                {copy.loanMeta(
                  format.money(loan.balance),
                  format.percent(loan.rate),
                )}
              </span>
              <span className={styles.loanMeta}>
                {copy.minimum(format.money(loan.minPayment))}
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
