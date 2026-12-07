import { useMemo, type ReactNode } from "react";

import type { Scenario } from "../../schema/scenario";
import { AppShell } from "../app/AppShell";
import { SectionNav } from "../app/SectionNav";
import { useMediaQuery } from "../app/useMediaQuery";
import { AssumptionsStamp } from "./AssumptionsStamp";
import { CoverStat } from "./CoverStat";
import { IncomeRealityCheck } from "./IncomeRealityCheck";
import { SummaryCards } from "./SummaryCards";
import { buildScenarioView, columnsForView, isDebtOnlyScenario } from "./buildView";
import { buildCover } from "./cover";
import { OverviewChart } from "../timeline/OverviewChart";
import { DetailCharts } from "../timeline/DetailCharts";
import { DebtPanel } from "../timeline/DebtPanel";
import { TimelineCards } from "../timeline/TimelineCards";
import { TimelinePrintGrid } from "../timeline/TimelinePrintGrid";
import { TimelineTable } from "../timeline/TimelineTable";
import { formatYearMonth } from "../format";
import styles from "./ResultsView.module.css";

type ResultsViewProps = {
  readonly scenario: Scenario;
  readonly today: string;
  readonly title: string;
  readonly description: string;
  readonly badge?: ReactNode;
  readonly actions?: ReactNode;
  /** Sample statement shown in the hero and print masthead. */
  readonly isSample?: boolean;
  /** Primary actions rendered in the mobile hero. */
  readonly heroActions?: ReactNode;
  /** First-visit caption rendered in the mobile hero. */
  readonly firstRunNote?: ReactNode;
  readonly notice?: ReactNode;
  readonly primaryNav?: ReactNode;
  readonly onHome?: () => void;
};

function SectionHeader({
  eyebrow,
  title,
  description,
  id,
}: {
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  readonly id: string;
}) {
  return (
    <header className={styles.sectionHeader}>
      <p className={styles.eyebrow}>{eyebrow}</p>
      <h2 id={id}>{title}</h2>
      <p className={styles.sectionDescription}>{description}</p>
    </header>
  );
}

export function ResultsView({
  scenario,
  today,
  title,
  description,
  badge,
  actions,
  isSample = false,
  heroActions,
  firstRunNote,
  notice,
  primaryNav,
  onHome,
}: ResultsViewProps) {
  const view = useMemo(
    () => buildScenarioView(scenario, today),
    [scenario, today],
  );
  const mobile = useMediaQuery("(max-width: 760px)");
  const cover = mobile ? buildCover(view) : null;

  const hasTimeline = view.timeline.rows.length > 0;
  const navItems = [
    { href: "#overview", label: "Overview", show: hasTimeline },
    { href: "#timeline", label: "Timeline", show: hasTimeline },
    { href: "#retirement", label: "Retirement", show: view.hasDrawdown },
    { href: "#debt", label: "Debt", show: view.hasDebt },
    { href: "#assumptions", label: "Assumptions", show: true },
  ].filter((item) => item.show);

  const accumulationColumns = columnsForView(
    view,
    "accumulation",
    "desktop",
  );
  const drawdownColumns = columnsForView(view, "drawdown", "desktop");
  const shortfalls = new Map(
    (view.capacity?.shortfalls ?? []).map((entry) => [
      entry.year,
      entry.shortfall,
    ]),
  );

  return (
    <AppShell
      skipHref="#summary"
      skipLabel="Skip to plan summary"
      actions={actions}
      primaryNav={primaryNav}
      onHome={onHome}
    >
      <header className={`print-only ${styles.printMasthead}`}>
        <p className={styles.printBrand}>
          Three Oceans · Canadian Retirement &amp; Debt Wayfinder
        </p>
        <p className={styles.printTitle}>{title}</p>
        <p className={styles.printDescription}>{description}</p>
        {isSample ? (
          <p className={styles.printSample}>
            Sample plan — synthetic figures, not your plan.
          </p>
        ) : null}
        <p className={styles.printMeta}>
          {view.scenario.you.province} · {view.scenario.settings.currency} ·{" "}
          {isDebtOnlyScenario(view.scenario)
            ? "Debt payoff"
            : view.timeline.retired
              ? `Retired at ${view.scenario.you.planStartAge} · modeled from age ${view.timeline.markers.retirement.age} · Plan to age ${view.scenario.you.planEndAge}`
              : `Retirement at ${view.scenario.you.planStartAge} · Plan to age ${view.scenario.you.planEndAge}`}{" "}
          · Prepared {view.today}
        </p>
        <p className={styles.printDisclaimer}>
          Educational modelling only. Not financial, tax, or legal advice.
        </p>
      </header>

      <section className={`${styles.hero} screen-only`} aria-labelledby="page-title">
          <div className={styles.heroHeading}>
            <p className={styles.eyebrow}>
              <span className={styles.eyebrowKind}>
                Canadian retirement &amp; debt model ·{" "}
              </span>
              {view.scenario.you.province} ·{" "}
              {isDebtOnlyScenario(view.scenario)
                ? "Debt payoff"
                : `Plan to age ${view.scenario.you.planEndAge}`}
            </p>
            {badge ? <div className={styles.heroBadge}>{badge}</div> : null}
            <h1 id="page-title" className={styles.title}>
              {title}
            </h1>
          </div>
          <p className={styles.lede}>{description}</p>
          {cover ? <CoverStat cover={cover} /> : null}
          {isSample ? (
            <p className={styles.sampleNote}>
              Sample plan — synthetic figures, not your plan.
            </p>
          ) : null}
          {mobile && firstRunNote ? firstRunNote : null}
          {heroActions ? (
            <div className={styles.heroActions}>{heroActions}</div>
          ) : null}
          <div className={styles.heroFooter}>
            <ul className={styles.meta}>
              {isDebtOnlyScenario(view.scenario) ? (
                <li>Debt payoff only</li>
              ) : view.timeline.retired ? (
                <li>
                  Retired at {view.scenario.you.planStartAge} · modeled from age{" "}
                  {view.timeline.markers.retirement.age}
                </li>
              ) : (
                <li>Retirement at {view.scenario.you.planStartAge}</li>
              )}
              <li>{formatYearMonth(`${view.today.slice(0, 7)}`)} today</li>
              <li>{view.scenario.settings.currency}</li>
            </ul>
            <p className={styles.privacy}>
              Everything is calculated in your browser; nothing is uploaded.
            </p>
          </div>
        </section>

        <SectionNav
          items={navItems.map(({ href, label }) => ({ href, label }))}
          label="Result sections"
          screenOnly
        />

        {notice ? <div className="screen-only">{notice}</div> : null}

        <div id="summary" tabIndex={-1}>
          <SummaryCards
            view={view}
            hiddenCardIds={cover?.duplicateCardIds ?? []}
          />
        </div>

        {!hasTimeline && !view.hasDebt ? (
          <section className={styles.empty} aria-labelledby="empty-heading">
            <h2 id="empty-heading">Nothing to project yet</h2>
            <p>
              Add an account or a defined-benefit pension to see a timeline.
              Return to the plan editor to add the missing parts.
            </p>
          </section>
        ) : null}

        {hasTimeline ? (
          <>
            <section
              className={styles.section}
              id="overview"
              aria-labelledby="overview-heading"
              tabIndex={-1}
            >
              <SectionHeader
                id="overview-heading"
                eyebrow="Overview"
                title="The whole plan, in one line"
                description="Net worth from today through the retirement drawdown, with the moments that change the shape of the plan marked."
              />
              <OverviewChart view={view} />
              <IncomeRealityCheck view={view} />
            </section>

            <section
              className={styles.section}
              id="timeline"
              aria-labelledby="timeline-heading"
              tabIndex={-1}
            >
              <SectionHeader
                id="timeline-heading"
                eyebrow="Timeline"
                title="Every period, end to end"
                description="Monthly before retirement, annual during drawdown. Remaining balances keep growing during drawdown. Only the parts of the plan that apply are shown."
              />
              <div className="screen-only">
                {view.hasAccumulation ? (
                  <>
                    <TimelineTable
                      rows={view.accumulationYearRows}
                      columns={accumulationColumns}
                      caption="Annual pre-retirement — December position"
                      ariaLabel="Annual pre-retirement timeline"
                    />
                    <details className={styles.monthlyDetail}>
                      <summary>
                        Monthly detail
                        <span>{view.monthlyRows.length} months</span>
                      </summary>
                      <div className={styles.monthlyTable}>
                        <TimelineTable
                          rows={view.monthlyRows}
                          columns={accumulationColumns}
                          caption="Monthly pre-retirement detail"
                          ariaLabel="Monthly pre-retirement detail timeline"
                        />
                      </div>
                    </details>
                  </>
                ) : null}

                {view.hasAccumulation && view.hasDrawdown ? (
                  <div className={styles.boundary}>
                    <span className={styles.boundaryRule} aria-hidden="true" />
                    <p>
                      <strong>Retirement begins</strong>
                      <span>
                        {view.timeline.markers.retirement.year} · age{" "}
                        {view.timeline.markers.retirement.age}
                      </span>
                    </p>
                  </div>
                ) : null}

                {view.hasDrawdown ? (
                  <>
                    {shortfalls.size > 0 ? (
                      <p className={styles.shortfallLegend}>
                        Highlighted years fall below the after-tax target.{" "}
                        <span aria-hidden="true">†</span>
                      </p>
                    ) : null}
                    <TimelineTable
                      rows={view.annualRows}
                      columns={drawdownColumns}
                      caption="Annual retirement drawdown"
                      ariaLabel="Annual retirement drawdown timeline"
                      shortfalls={shortfalls}
                    />
                  </>
                ) : null}

                <TimelineCards view={view} />
              </div>

              <TimelinePrintGrid view={view} />
            </section>

            {view.hasDrawdown ? (
              <section
                className={styles.section}
                id="retirement"
                aria-labelledby="retirement-heading"
                tabIndex={-1}
              >
                <SectionHeader
                  id="retirement-heading"
                  eyebrow="Retirement"
                  title="Inside the drawdown"
                  description="Where the income comes from, what tax takes, and how the portfolio is spent down."
                />
                <DetailCharts view={view} />
              </section>
            ) : null}
          </>
        ) : null}

        {view.hasDebt ? (
          <div className={styles.section} id="debt" tabIndex={-1}>
            <DebtPanel view={view} />
          </div>
        ) : null}

        <div id="assumptions" tabIndex={-1}>
          <AssumptionsStamp view={view} />
        </div>
    </AppShell>
  );
}
