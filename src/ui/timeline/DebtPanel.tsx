import { useId, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";

import type { DebtStrategy } from "../../model/debt";
import type { DebtLoanSummary } from "../../model/timeline";
import type { ScenarioView } from "../results/buildView";
import { useFormatters, useMessages } from "../i18n/context";
import { ChartCanvas } from "./ChartCanvas";
import { ChartFrame, type ChartLegendItem } from "./ChartFrame";
import { ChartTooltip } from "./ChartTooltip";
import { ChartTooltipContent } from "./ChartTooltipContent";
import { chartAxis, chartColors } from "./chartTheme";
import styles from "./DebtPanel.module.css";

type ChartMode = "total" | "loans";

type DebtChartRow = {
  readonly t: number;
  readonly ym: string;
  readonly remainingDebt: number;
  readonly baselineRemainingDebt: number;
  readonly cumulativeInterest: number;
  readonly [key: string]: string | number;
};

type LoanSeries = {
  readonly loanId: string;
  readonly label: string;
  readonly color: string;
  readonly dashed: boolean;
  readonly remainingKey: string;
  readonly interestKey: string;
};

/**
 * Loan colours skip the total's debt red so the aggregate line never shares a
 * colour with a component series. Alternating dashes keep the lines readable
 * when the palette wraps or the reader cannot rely on colour.
 */
const LOAN_COLORS = chartColors.series.filter(
  (color) => color !== chartColors.debt,
);

function pointTime(ym: string): number {
  const year = Number(ym.slice(0, 4));
  const month = Number(ym.slice(5, 7));
  return year + (month - 1) / 12;
}

function buildPoints(view: ScenarioView): DebtChartRow[] {
  return view.timeline.debtSeries.map((point) => {
    const row: Record<string, string | number> = {
      t: pointTime(point.ym),
      ym: point.ym,
      remainingDebt: point.remainingDebt,
      baselineRemainingDebt: point.baselineRemainingDebt,
      cumulativeInterest: point.cumulativeInterest,
    };
    point.loans.forEach((loan) => {
      row[`loanRemaining_${loan.loanId}`] = loan.remainingDebt;
      row[`loanInterest_${loan.loanId}`] = loan.cumulativeInterest;
    });
    return row as DebtChartRow;
  });
}

function loanDisplayNames(
  loans: readonly DebtLoanSummary[],
  duplicate: (name: string, index: number) => string,
): ReadonlyMap<string, string> {
  const totals = new Map<string, number>();
  loans.forEach((loan) => {
    totals.set(loan.name, (totals.get(loan.name) ?? 0) + 1);
  });

  const seen = new Map<string, number>();
  const names = new Map<string, string>();
  loans.forEach((loan) => {
    if ((totals.get(loan.name) ?? 0) <= 1) {
      names.set(loan.loanId, loan.name);
      return;
    }
    const index = (seen.get(loan.name) ?? 0) + 1;
    seen.set(loan.name, index);
    names.set(loan.loanId, duplicate(loan.name, index));
  });
  return names;
}

function buildLoanSeries(
  loans: readonly DebtLoanSummary[],
  names: ReadonlyMap<string, string>,
): LoanSeries[] {
  return loans.map((loan, index) => ({
    loanId: loan.loanId,
    label: names.get(loan.loanId) ?? loan.name,
    color: LOAN_COLORS[index % LOAN_COLORS.length] ?? chartColors.debt,
    dashed: index % 2 === 1,
    remainingKey: `loanRemaining_${loan.loanId}`,
    interestKey: `loanInterest_${loan.loanId}`,
  }));
}

function DebtTooltip({ active, payload }: TooltipContentProps) {
  const format = useFormatters();
  const point = payload?.[0]?.payload as DebtChartRow | undefined;
  if (!active || !point || !payload) return null;

  return (
    <ChartTooltipContent
      label={format.yearMonth(point.ym)}
      rows={payload.map((entry) => {
        const value =
          typeof entry.value === "number"
            ? entry.value
            : Number(entry.value) || 0;
        return {
          key: String(entry.dataKey),
          name: String(entry.name ?? entry.dataKey),
          value: format.money(value),
          color: entry.color,
        };
      })}
    />
  );
}

function loanLegend(loans: readonly LoanSeries[]): ChartLegendItem[] {
  return loans.map((loan) => ({
    label: loan.label,
    color: loan.color,
    dashed: loan.dashed,
  }));
}

/**
 * Recharts keeps each series registered once and preserves that order while
 * its data key is reused. The total line persists between modes, so without a
 * remount its tooltip row stays first while the legend lists it last. Remount
 * when the mode or loan list changes so registration follows the render order.
 */
function debtSeriesKey(
  mode: ChartMode,
  loans: readonly LoanSeries[],
): string {
  return mode === "total"
    ? "total"
    : `loans|${loans.map((loan) => loan.loanId).join("|")}`;
}

function DebtPayoffChart({
  points,
  loans,
  mode,
}: {
  readonly points: readonly DebtChartRow[];
  readonly loans: readonly LoanSeries[];
  readonly mode: ChartMode;
}) {
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.debt;
  if (points.length === 0) return null;

  const seriesKey = debtSeriesKey(mode, loans);
  const legend: ChartLegendItem[] =
    mode === "total"
      ? [
          { label: copy.withTopUp, color: chartColors.debt },
          {
            label: copy.minimumsOnly,
            color: chartColors.baseline,
            dashed: true,
          },
        ]
      : [
          // The total line renders last so it paints above the loans; keep the
          // legend and tooltip rows in that same order.
          ...loanLegend(loans),
          { label: copy.totalSeries, color: chartColors.debt },
        ];

  const columns =
    mode === "total"
      ? [
          { key: "ym", label: messages.columns.core["timeline.month"] },
          { key: "remainingDebt", label: copy.remaining, format: "money" as const },
          {
            key: "baselineRemainingDebt",
            label: copy.minimumsOnly,
            format: "money" as const,
          },
        ]
      : [
          { key: "ym", label: messages.columns.core["timeline.month"] },
          ...loans.map((loan) => ({
            key: loan.remainingKey,
            label: loan.label,
            format: "money" as const,
          })),
          {
            key: "remainingDebt",
            label: copy.totalSeries,
            format: "money" as const,
          },
        ];

  const rows = points.map((point) => {
    const row: Record<string, string | number> = {
      key: point.ym,
      ym: format.yearMonth(point.ym),
    };
    if (mode === "total") {
      row["remainingDebt"] = point.remainingDebt;
      row["baselineRemainingDebt"] = point.baselineRemainingDebt;
    } else {
      loans.forEach((loan) => {
        row[loan.remainingKey] = point[loan.remainingKey] ?? 0;
      });
      row["remainingDebt"] = point.remainingDebt;
    }
    return row;
  });

  return (
    <ChartFrame
      eyebrow={copy.eyebrow}
      title={copy.remainingTitle}
      description={
        mode === "total"
          ? copy.remainingDescription
          : copy.remainingByLoanDescription
      }
      legend={legend}
      table={{
        caption:
          mode === "total" ? copy.remainingCaption : copy.remainingByLoanCaption,
        columns,
        rows,
      }}
    >
      <ChartCanvas
        defaultHeight={280}
        printSize="debt"
        seriesKey={seriesKey}
      >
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
          <ChartTooltip content={DebtTooltip} />
          {mode === "total" ? (
            <>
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
            </>
          ) : (
            <>
              {loans.map((loan) => (
                <Line
                  key={loan.loanId}
                  type="monotone"
                  dataKey={loan.remainingKey}
                  name={loan.label}
                  stroke={loan.color}
                  strokeWidth={1.8}
                  {...(loan.dashed ? { strokeDasharray: "4 3" } : {})}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
              <Line
                type="monotone"
                dataKey="remainingDebt"
                name={copy.totalSeries}
                stroke={chartColors.debt}
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
            </>
          )}
        </LineChart>
      </ChartCanvas>
    </ChartFrame>
  );
}

function InterestChart({
  points,
  loans,
  mode,
}: {
  readonly points: readonly DebtChartRow[];
  readonly loans: readonly LoanSeries[];
  readonly mode: ChartMode;
}) {
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.debt;
  if (points.length === 0) return null;

  const seriesKey = debtSeriesKey(mode, loans);
  const legend: ChartLegendItem[] =
    mode === "total"
      ? [{ label: copy.interestLegend, color: chartColors.tax }]
      : [
          // The total line renders last so it paints above the loans; keep the
          // legend and tooltip rows in that same order.
          ...loanLegend(loans),
          { label: copy.totalSeries, color: chartColors.tax },
        ];

  const columns =
    mode === "total"
      ? [
          { key: "ym", label: messages.columns.core["timeline.month"] },
          {
            key: "cumulativeInterest",
            label: copy.interest,
            format: "money" as const,
          },
        ]
      : [
          { key: "ym", label: messages.columns.core["timeline.month"] },
          ...loans.map((loan) => ({
            key: loan.interestKey,
            label: loan.label,
            format: "money" as const,
          })),
          {
            key: "cumulativeInterest",
            label: copy.totalSeries,
            format: "money" as const,
          },
        ];

  const rows = points.map((point) => {
    const row: Record<string, string | number> = {
      key: point.ym,
      ym: format.yearMonth(point.ym),
    };
    if (mode === "total") {
      row["cumulativeInterest"] = point.cumulativeInterest;
    } else {
      loans.forEach((loan) => {
        row[loan.interestKey] = point[loan.interestKey] ?? 0;
      });
      row["cumulativeInterest"] = point.cumulativeInterest;
    }
    return row;
  });

  return (
    <ChartFrame
      eyebrow={copy.eyebrow}
      title={copy.interestTitle}
      description={
        mode === "total"
          ? copy.interestDescription
          : copy.interestByLoanDescription
      }
      legend={legend}
      table={{
        caption:
          mode === "total" ? copy.interestCaption : copy.interestByLoanCaption,
        columns,
        rows,
      }}
    >
      <ChartCanvas
        defaultHeight={280}
        printSize="debt"
        seriesKey={seriesKey}
      >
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
          <ChartTooltip content={DebtTooltip} />
          {mode === "total" ? (
            <Line
              type="monotone"
              dataKey="cumulativeInterest"
              name={copy.interestLegend}
              stroke={chartColors.tax}
              strokeWidth={2.5}
              dot={false}
              isAnimationActive={false}
            />
          ) : (
            <>
              {loans.map((loan) => (
                <Line
                  key={loan.loanId}
                  type="monotone"
                  dataKey={loan.interestKey}
                  name={loan.label}
                  stroke={loan.color}
                  strokeWidth={1.8}
                  {...(loan.dashed ? { strokeDasharray: "4 3" } : {})}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
              <Line
                type="monotone"
                dataKey="cumulativeInterest"
                name={copy.totalSeries}
                stroke={chartColors.tax}
                strokeWidth={2.5}
                dot={false}
                isAnimationActive={false}
              />
            </>
          )}
        </LineChart>
      </ChartCanvas>
    </ChartFrame>
  );
}

type SegmentOption<T extends string> = {
  readonly value: T;
  readonly label: string;
};

function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  readonly label: string;
  readonly value: T;
  readonly options: readonly SegmentOption<T>[];
  readonly onChange: (value: T) => void;
  readonly className?: string | undefined;
}) {
  const labelId = useId();

  return (
    <div className={[styles.control, className].filter(Boolean).join(" ")}>
      <span id={labelId} className={styles.controlLabel}>
        {label}
      </span>
      <div
        className={styles.segmented}
        role="group"
        aria-labelledby={labelId}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={styles.segment}
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function StrategySwitch({
  strategy,
  onStrategyChange,
}: {
  readonly strategy: DebtStrategy;
  readonly onStrategyChange: (strategy: DebtStrategy) => void;
}) {
  const copy = useMessages().debt;
  const options: readonly SegmentOption<DebtStrategy>[] = [
    { value: "Avalanche", label: copy.strategyAvalanche },
    { value: "Snowball", label: copy.strategySnowball },
  ];

  return (
    <SegmentedControl
      className="screen-only"
      label={copy.strategyLabel}
      value={strategy}
      options={options}
      onChange={onStrategyChange}
    />
  );
}

function ChartViewSwitch({
  mode,
  onModeChange,
}: {
  readonly mode: ChartMode;
  readonly onModeChange: (mode: ChartMode) => void;
}) {
  const copy = useMessages().debt;
  const options: readonly SegmentOption<ChartMode>[] = [
    { value: "total", label: copy.viewTotal },
    { value: "loans", label: copy.viewByLoan },
  ];

  return (
    <SegmentedControl
      className="screen-only"
      label={copy.viewLabel}
      value={mode}
      options={options}
      onChange={onModeChange}
    />
  );
}

function LoanTable({
  loans,
  names,
  strategy,
  onStrategyChange,
}: {
  readonly loans: readonly DebtLoanSummary[];
  readonly names: ReadonlyMap<string, string>;
  readonly strategy: DebtStrategy;
  readonly onStrategyChange: (strategy: DebtStrategy) => void;
}) {
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.debt;
  if (loans.length === 0) return null;

  const frequencyLabels: Record<
    DebtLoanSummary["paymentFrequency"],
    string
  > = {
    Monthly: copy.frequencyMonthly,
    SemiMonthly: copy.frequencySemiMonthly,
    BiWeekly: copy.frequencyBiWeekly,
    Weekly: copy.frequencyWeekly,
  };

  return (
    <div className={`${styles.loans} print-clone`}>
      <div className={styles.loansHeader}>
        <div className={styles.loansHeading}>
          <h3>{copy.loans}</h3>
          <p className={styles.loansCaption}>{copy.loanTableCaption}</p>
        </div>
        {loans.length > 1 ? (
          <StrategySwitch
            strategy={strategy}
            onStrategyChange={onStrategyChange}
          />
        ) : null}
      </div>
      <div
        className={styles.tableScroll}
        role="region"
        aria-label={copy.loanTableAria}
        tabIndex={0}
      >
        <table className={styles.loanTable}>
          <caption className="visually-hidden">
            {copy.loanTableCaption}
          </caption>
          <thead>
            <tr>
              <th scope="col">{copy.loanName}</th>
              <th scope="col">{copy.startingBalance}</th>
              <th scope="col">{copy.rate}</th>
              <th scope="col">{copy.payment}</th>
              <th scope="col">{copy.payoffDate}</th>
              <th scope="col">{copy.interestPaid}</th>
            </tr>
          </thead>
          <tbody>
            {loans.map((loan) => (
              <tr key={loan.loanId}>
                <th scope="row">{names.get(loan.loanId) ?? loan.name}</th>
                <td>{format.money(loan.startingBalance)}</td>
                <td>{format.percent(loan.rate)}</td>
                <td>
                  <span>
                    {format.moneyExact(loan.paymentAmount)}
                    {loan.paymentFrequency === "Monthly"
                      ? ""
                      : ` ${frequencyLabels[loan.paymentFrequency]}`}
                  </span>
                  {loan.paymentFrequency === "Monthly" ? null : (
                    <span className={styles.loanSub}>
                      {copy.monthlyEquivalent(
                        format.moneyExact(loan.monthlyMinimum),
                      )}
                    </span>
                  )}
                  {loan.paymentMode === "Term" &&
                  loan.amortizationTerm !== undefined ? (
                    <span className={styles.loanSub}>
                      {loan.termUnit === "Months"
                        ? copy.termMonths(
                            String(Number(loan.amortizationTerm.toFixed(2))),
                          )
                        : copy.termYears(
                            String(Number(loan.amortizationTerm.toFixed(2))),
                          )}
                    </span>
                  ) : null}
                </td>
                <td>
                  {loan.payoffYm
                    ? format.yearMonth(loan.payoffYm)
                    : copy.notReached}
                </td>
                <td>{format.money(loan.totalInterest)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function DebtPanel({
  view,
  onStrategyChange,
}: {
  readonly view: ScenarioView;
  readonly onStrategyChange: (strategy: DebtStrategy) => void;
}) {
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.debt;
  const [mode, setMode] = useState<ChartMode>("total");
  if (!view.hasDebt) return null;

  const points = buildPoints(view);
  const last = points[points.length - 1];
  const loans = view.timeline.debtLoans;
  const names = loanDisplayNames(loans, copy.duplicateLoanName);
  const loanSeries = buildLoanSeries(loans, names);
  const activeLoans = view.debt.sim.loans;
  const recyclingCount = activeLoans.filter(
    (loan) => loan.recycleFreedPayment,
  ).length;
  const recyclingState =
    recyclingCount === 0
      ? "none"
      : recyclingCount === activeLoans.length
        ? "all"
        : "some";
  const totalStartingDebt = loans.reduce(
    (sum, loan) => sum + loan.startingBalance,
    0,
  );
  const debtFree = view.timeline.summary.debtFree;
  const chartMode: ChartMode = loans.length > 1 ? mode : "total";

  return (
    <section className={styles.panel} aria-labelledby="debt-heading">
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>{copy.eyebrow}</p>
          <h2 id="debt-heading">{copy.title}</h2>
          <p className={styles.description}>
            {copy.description(
              view.scenario.debts.strategy,
              recyclingState,
              view.scenario.debts.rollover.enabled,
            )}
          </p>
        </div>
      </header>

      <div className={`${styles.metrics} print-keep`}>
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
        {view.scenario.debts.lumpSums.length > 0 ? (
          <div className={styles.metric}>
            <p className={styles.metricLabel}>{copy.lumpSums}</p>
            <p className={styles.metricValue}>
              {format.money(view.debt.totalWindfallScheduled)}
            </p>
            <p className={styles.metricSub}>
              {copy.lumpSumsApplied(
                format.money(view.debt.totalWindfallApplied),
              )}
            </p>
            {view.debt.totalWindfallUnapplied > 0.005 ? (
              <p className={styles.metricSub}>
                {copy.lumpSumsUnapplied(
                  format.money(view.debt.totalWindfallUnapplied),
                )}
              </p>
            ) : null}
          </div>
        ) : null}
      </div>

      <LoanTable
        loans={loans}
        names={names}
        strategy={view.scenario.debts.strategy}
        onStrategyChange={onStrategyChange}
      />

      <div className={styles.chartsSection}>
        {loans.length > 1 ? (
          <ChartViewSwitch mode={mode} onModeChange={setMode} />
        ) : null}
        <div className={styles.charts}>
          <DebtPayoffChart
            points={points}
            loans={loanSeries}
            mode={chartMode}
          />
          <InterestChart
            points={points}
            loans={loanSeries}
            mode={chartMode}
          />
        </div>
      </div>
    </section>
  );
}
