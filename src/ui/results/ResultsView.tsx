import { useMemo } from "react";

import type { Scenario } from "../../schema/scenario";
import { AssumptionsStamp } from "./AssumptionsStamp";
import { SummaryCards } from "./SummaryCards";
import { buildScenarioView, columnsForView } from "./buildView";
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
};

function Wordmark() {
  return (
    <svg
      className={styles.mark}
      viewBox="0 0 36 36"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M4 22c4.2-5.4 8.4-5.4 12.6 0s8.4 5.4 12.6 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M4 15c4.2-5.4 8.4-5.4 12.6 0s8.4 5.4 12.6 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.62"
      />
      <path
        d="M4 8c4.2-5.4 8.4-5.4 12.6 0s8.4 5.4 12.6 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.3"
      />
    </svg>
  );
}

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
}: ResultsViewProps) {
  const view = useMemo(
    () => buildScenarioView(scenario, today),
    [scenario, today],
  );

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

  return (
    <div className={styles.app} id="top">
      <a className={styles.skip} href="#summary">
        Skip to plan summary
      </a>

      <header className={styles.topbar}>
        <a className={styles.brand} href="#top">
          <Wordmark />
          <span>Three Oceans</span>
        </a>
        <nav className={`${styles.nav} screen-only`} aria-label="Result sections">
          <ul>
            {navItems.map((item) => (
              <li key={item.href}>
                <a href={item.href}>{item.label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <span className={`${styles.badge} screen-only`}>Sample scenario</span>
      </header>

      <main className={styles.main}>
        <section className={styles.hero} aria-labelledby="page-title">
          <p className={styles.eyebrow}>
            {view.scenario.you.province} · Plan to age{" "}
            {view.scenario.you.planEndAge}
          </p>
          <h1 id="page-title" className={styles.title}>
            {title}
          </h1>
          <p className={styles.lede}>{description}</p>
          <div className={styles.heroFooter}>
            <ul className={styles.meta}>
              <li>Retirement at {view.scenario.you.planStartAge}</li>
              <li>{formatYearMonth(`${view.today.slice(0, 7)}`)} today</li>
              <li>{view.scenario.settings.currency}</li>
            </ul>
            <p className={styles.privacy}>
              Everything is calculated in your browser; nothing is uploaded.
            </p>
          </div>
        </section>

        <div id="summary">
          <SummaryCards view={view} />
        </div>

        {!hasTimeline ? (
          <section className={styles.empty} aria-labelledby="empty-heading">
            <h2 id="empty-heading">Nothing to project yet</h2>
            <p>
              Add an account or a defined-benefit pension to see a timeline.
              The input form arrives in the next phase.
            </p>
          </section>
        ) : (
          <>
            <section
              className={`${styles.section} screen-only`}
              id="overview"
              aria-labelledby="overview-heading"
            >
              <SectionHeader
                id="overview-heading"
                eyebrow="Overview"
                title="The whole plan, in one line"
                description="Net worth from today through the retirement drawdown, with the moments that change the shape of the plan marked."
              />
              <OverviewChart view={view} />
            </section>

            <section
              className={styles.section}
              id="timeline"
              aria-labelledby="timeline-heading"
            >
              <SectionHeader
                id="timeline-heading"
                eyebrow="Timeline"
                title="Every period, end to end"
                description="Monthly while contributions and growth are building; annual once the drawdown begins. Only the modules that exist in this plan are shown."
              />

              <div className="screen-only">
                {view.hasAccumulation ? (
                  <>
                    <TimelineTable
                      rows={view.accumulationYearRows}
                      columns={accumulationColumns}
                      caption="Annual accumulation — December position"
                      ariaLabel="Annual accumulation timeline"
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
                          caption="Monthly accumulation detail"
                          ariaLabel="Monthly accumulation detail timeline"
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
                  <TimelineTable
                    rows={view.annualRows}
                    columns={drawdownColumns}
                    caption="Annual retirement drawdown"
                    ariaLabel="Annual retirement drawdown timeline"
                  />
                ) : null}

                <TimelineCards view={view} />
              </div>

              <TimelinePrintGrid view={view} />
            </section>

            {view.hasDrawdown ? (
              <section
                className={`${styles.section} screen-only`}
                id="retirement"
                aria-labelledby="retirement-heading"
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

            {view.hasDebt ? (
              <div className={`${styles.section} screen-only`} id="debt">
                <DebtPanel view={view} />
              </div>
            ) : null}
          </>
        )}

        <div id="assumptions">
          <AssumptionsStamp view={view} />
        </div>

        <footer className={styles.footer}>
          <p>
            Educational modelling only. Not financial, tax, or legal advice.
          </p>
          <p>
            Three Oceans · engine {view.timeline.assumptions.engineVersion} ·
            schema v{view.timeline.assumptions.schemaVersion}
          </p>
        </footer>
      </main>
    </div>
  );
}
