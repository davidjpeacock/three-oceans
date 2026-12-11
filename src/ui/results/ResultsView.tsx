import { useMemo, type ReactNode } from "react";

import type { DebtStrategy } from "../../model/debt";
import { householdProvince, primaryPerson } from "../../model/household";
import type { Scenario } from "../../schema/scenario";
import { AppShell } from "../app/AppShell";
import { Notice } from "../app/Notice";
import { SectionNav } from "../app/SectionNav";
import { useMediaQuery } from "../app/useMediaQuery";
import { AssumptionsStamp } from "./AssumptionsStamp";
import { CoverStat } from "./CoverStat";
import { HomePurchasePanel } from "./HomePurchasePanel";
import { IncomeRealityCheck } from "./IncomeRealityCheck";
import { RetirementAllocationNotes } from "./RetirementAllocationNotes";
import { SummaryCards } from "./SummaryCards";
import { buildScenarioView, columnsForView, isDebtOnlyScenario } from "./buildView";
import { buildCover } from "./cover";
import { OverviewChart } from "../timeline/OverviewChart";
import { DetailCharts } from "../timeline/DetailCharts";
import { DebtPanel } from "../timeline/DebtPanel";
import { TimelineCards } from "../timeline/TimelineCards";
import { TimelinePrintGrid } from "../timeline/TimelinePrintGrid";
import { TimelineTable } from "../timeline/TimelineTable";
import { useFormatters, useMessages } from "../i18n/context";
import { problemDetail } from "../i18n/problems";
import styles from "./ResultsView.module.css";

type ResultsViewProps = {
  readonly scenario: Scenario;
  readonly today: string;
  readonly title: string;
  readonly description?: string;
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
  readonly onOpenAbout?: (() => void) | undefined;
  readonly onStrategyChange: (strategy: DebtStrategy) => void;
};

function SectionHeader({
  eyebrow,
  title,
  description,
  id,
  screenOnly = false,
}: {
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  readonly id: string;
  readonly screenOnly?: boolean;
}) {
  return (
    <header
      className={[
        styles.sectionHeader,
        "print-with-next",
        screenOnly ? "screen-only" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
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
  onOpenAbout,
  onStrategyChange,
}: ResultsViewProps) {
  const messages = useMessages();
  const format = useFormatters();
  const view = useMemo(
    () => buildScenarioView(scenario, today),
    [scenario, today],
  );
  const oneOffExpenseYears = new Set(view.oneOffExpensesByYear.keys());
  const mobile = useMediaQuery("(max-width: 760px)");
  const wideFacts = useMediaQuery("(min-width: 600px)");
  const ageFacts = useMediaQuery("(min-width: 380px)");
  const cover = mobile ? buildCover(view, messages, format) : null;

  const hasTimeline = view.timeline.rows.length > 0;
  const navItems = [
    {
      href: "#overview",
      label: messages.results.nav.overview,
      show: hasTimeline,
    },
    {
      href: "#timeline",
      label: messages.results.nav.timeline,
      show: hasTimeline,
    },
    {
      href: "#retirement",
      label: messages.results.nav.retirement,
      show: view.hasDrawdown,
    },
    {
      href: "#debt",
      label: messages.results.nav.debt,
      show: view.hasDebt,
    },
    {
      href: "#home",
      label: messages.results.nav.home,
      show: view.hasHome,
    },
    {
      href: "#assumptions",
      label: messages.results.nav.assumptions,
      show: true,
    },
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

  const planState = isDebtOnlyScenario(view.scenario)
    ? messages.results.debtPayoff
    : view.timeline.retired
      ? [
          messages.results.retiredAt(primaryPerson(view.scenario).planStartAge),
          messages.results.modeledFromAge(
            view.timeline.markers.retirement.age,
          ),
          messages.results.planToAge(view.timeline.markers.planEnd.age),
        ].join(" · ")
      : [
          messages.results.retirementAt(primaryPerson(view.scenario).planStartAge),
          messages.results.planToAge(view.timeline.markers.planEnd.age),
        ].join(" · ");

  const eyebrowParts: string[] = [householdProvince(view.scenario)];
  if (isDebtOnlyScenario(view.scenario)) {
    if (wideFacts) {
      eyebrowParts.push(
        messages.app.description.loans(view.scenario.debts.loans.length),
      );
    }
    eyebrowParts.push(messages.results.debtPayoff);
  } else {
    if (ageFacts) {
      eyebrowParts.push(
        messages.results.retirementAt(primaryPerson(view.scenario).planStartAge),
      );
    }
    eyebrowParts.push(
      messages.results.planToAge(view.timeline.markers.planEnd.age),
    );
    if (wideFacts) {
      eyebrowParts.push(
        messages.app.description.accounts(view.scenario.accounts.length),
      );
      if (view.scenario.debts.loans.length > 0) {
        eyebrowParts.push(
          messages.app.description.loans(view.scenario.debts.loans.length),
        );
      }
    }
  }
  const eyebrow = eyebrowParts.join(" · ");

  return (
    <AppShell
      skipHref="#summary"
      skipLabel={messages.results.skipToSummary}
      actions={actions}
      primaryNav={primaryNav}
      onHome={onHome}
      onOpenAbout={onOpenAbout}
    >
      <header
        className={`print-only print-with-next ${styles.printMasthead}`}
      >
        <p className={styles.printBrand}>{messages.results.printBrand}</p>
        <p className={styles.printTitle}>{title}</p>
        {description ? (
          <p className={styles.printDescription}>{description}</p>
        ) : null}
        {isSample ? (
          <p className={styles.printSample}>
            {messages.results.printSample}
          </p>
        ) : null}
        <p className={styles.printMeta}>
          {messages.results.printMeta([
            householdProvince(view.scenario),
            view.scenario.settings.currency,
            planState,
            messages.results.prepared(view.today),
          ])}
        </p>
        <p className={styles.printDisclaimer}>
          {messages.footer.disclaimer}
        </p>
      </header>

      <section className={`${styles.hero} screen-only`} aria-labelledby="page-title">
          <div className={styles.heroHeading}>
            <p className={styles.eyebrow}>{eyebrow}</p>
            {badge ? <div className={styles.heroBadge}>{badge}</div> : null}
            <h1 id="page-title" className={styles.title}>
              {title}
            </h1>
          </div>
          {description ? <p className={styles.lede}>{description}</p> : null}
          {cover ? <CoverStat cover={cover} /> : null}
          {isSample ? (
            <p className={styles.sampleNote}>{messages.results.sampleNote}</p>
          ) : null}
          {mobile && firstRunNote ? firstRunNote : null}
          {heroActions ? (
            <div className={styles.heroActions}>{heroActions}</div>
          ) : null}
          <div className={styles.heroFooter}>
            <ul className={styles.meta}>
              {isDebtOnlyScenario(view.scenario) ? (
                <li>{messages.results.debtPayoffOnly}</li>
              ) : view.timeline.retired ? (
                <li>
                  {messages.results.retiredAt(
                    primaryPerson(view.scenario).planStartAge,
                  )}{" "}
                  ·{" "}
                  {messages.results.modeledFromAge(
                    view.timeline.markers.retirement.age,
                  )}
                </li>
              ) : (
                <li>
                  {messages.results.retirementAt(
                    primaryPerson(view.scenario).planStartAge,
                  )}
                </li>
              )}
              <li>
                {messages.results.today(
                  format.yearMonth(`${view.today.slice(0, 7)}`),
                )}
              </li>
              <li>{view.scenario.settings.currency}</li>
            </ul>
            <p className={styles.privacy}>{messages.results.privacy}</p>
          </div>
        </section>

        <SectionNav
          items={navItems.map(({ href, label }) => ({ href, label }))}
          label={messages.results.resultSections}
          screenOnly
        />

        {notice ? <div className="screen-only">{notice}</div> : null}

        {view.datedFlowProblems.length > 0 ? (
          <div className="screen-only">
            <Notice
              tone="warning"
              title={messages.results.datedFlowWarningsTitle}
            >
              <p>{messages.results.datedFlowWarningsIntro}</p>
              <ul>
                {view.datedFlowProblems.map((problem) => (
                  <li key={`${problem.path}:${problem.code ?? problem.message}`}>
                    {problemDetail(problem, messages)}
                  </li>
                ))}
              </ul>
            </Notice>
          </div>
        ) : null}

        <div id="summary" tabIndex={-1}>
          <SummaryCards
            view={view}
            hiddenCardIds={cover?.duplicateCardIds ?? []}
          />
        </div>

        {!hasTimeline && !view.hasDebt ? (
          <section className={styles.empty} aria-labelledby="empty-heading">
            <h2 id="empty-heading">{messages.results.emptyTitle}</h2>
            <p>{messages.results.emptyBody}</p>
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
                eyebrow={messages.results.overview.eyebrow}
                title={messages.results.overview.title}
                description={messages.results.overview.description}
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
                eyebrow={messages.results.timeline.eyebrow}
                title={messages.results.timeline.title}
                description={messages.results.timeline.description}
                screenOnly
              />
              <div className="screen-only">
                {view.hasAccumulation ? (
                  <>
                    <TimelineTable
                      rows={view.accumulationYearRows}
                      columns={accumulationColumns}
                      caption={
                        messages.results.timeline.accumulationCaption
                      }
                      ariaLabel={messages.results.timeline.accumulationAria}
                    />
                    <details className={styles.monthlyDetail}>
                      <summary>
                        {messages.results.timeline.monthlySummary}
                        <span>
                          {messages.results.timeline.months(
                            view.monthlyRows.length,
                          )}
                        </span>
                      </summary>
                      <div className={styles.monthlyTable}>
                        <TimelineTable
                          rows={view.monthlyRows}
                          columns={accumulationColumns}
                          caption={messages.results.timeline.monthlyCaption}
                          ariaLabel={messages.results.timeline.monthlyAria}
                        />
                      </div>
                    </details>
                  </>
                ) : null}

                {view.hasAccumulation && view.hasDrawdown ? (
                  <div className={styles.boundary}>
                    <span className={styles.boundaryRule} aria-hidden="true" />
                    <p>
                      <strong>
                        {messages.results.timeline.retirementBegins}
                      </strong>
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
                        {messages.results.timeline.shortfallLegend}{" "}
                        <span aria-hidden="true">†</span>
                      </p>
                    ) : null}
                    {oneOffExpenseYears.size > 0 ? (
                      <p className={styles.shortfallLegend}>
                        {messages.results.timeline.oneOffLegend}{" "}
                        <span aria-hidden="true">‡</span>
                      </p>
                    ) : null}
                    <TimelineTable
                      rows={view.annualRows}
                      columns={drawdownColumns}
                      caption={messages.results.timeline.drawdownCaption}
                      ariaLabel={messages.results.timeline.drawdownAria}
                      shortfalls={shortfalls}
                      oneOffExpenseYears={oneOffExpenseYears}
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
                  eyebrow={messages.results.retirement.eyebrow}
                  title={messages.results.retirement.title}
                  description={messages.results.retirement.description}
                />
                <RetirementAllocationNotes view={view} />
                <DetailCharts view={view} />
              </section>
            ) : null}
          </>
        ) : null}

        {view.hasDebt ? (
          <div className={styles.section} id="debt" tabIndex={-1}>
            <DebtPanel view={view} onStrategyChange={onStrategyChange} />
          </div>
        ) : null}

        {view.hasHome ? (
          <section
            className={styles.section}
            id="home"
            aria-labelledby="home-heading"
            tabIndex={-1}
          >
            <SectionHeader
              id="home-heading"
              eyebrow={messages.results.home.eyebrow}
              title={messages.results.home.title}
              description={messages.results.home.description}
            />
            <HomePurchasePanel view={view} />
          </section>
        ) : null}

        <div id="assumptions" className={styles.section} tabIndex={-1}>
          <AssumptionsStamp view={view} />
        </div>
    </AppShell>
  );
}
