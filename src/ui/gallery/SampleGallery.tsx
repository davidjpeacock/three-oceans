import type { ReactNode } from "react";

import { householdProvince, primaryPerson } from "../../model/household";
import { monthlyDebtTopUp } from "../../model/income";
import { entersDrawdown } from "../../model/inclusion";
import type { SampleScenario } from "../../schema/samples";
import type { Scenario } from "../../schema/scenario";
import type { Formatters } from "../format";
import { useFormatters, useMessages } from "../i18n/context";
import { sampleText } from "../i18n/samples";
import type { Messages } from "../i18n/messages";
import { isDebtOnlyScenario } from "../results/buildView";
import { AppShell } from "../app/AppShell";
import { Button } from "../app/Button";
import { FileActions } from "../app/FileActions";
import styles from "./SampleGallery.module.css";

export type SavedPlanSummary = {
  readonly savedAt: string | null;
  readonly scenario: Scenario | null;
  readonly errorCount: number;
};

type SampleGalleryProps = {
  readonly samples: readonly SampleScenario[];
  readonly saved: SavedPlanSummary | null;
  readonly notice?: ReactNode;
  readonly primaryNav?: ReactNode;
  readonly onOpenAbout?: (() => void) | undefined;
  readonly onContinue: () => void;
  readonly onDiscardSaved: () => void;
  readonly onOpenSample: (sample: SampleScenario) => void;
  readonly onStartBlank: () => void;
  readonly onImport: (file: File) => void;
  readonly onExport: () => void;
  readonly exportDisabled: boolean;
};

function isProjectionOnlyScenario(scenario: Scenario): boolean {
  return (
    scenario.accounts.length > 0 &&
    !scenario.accounts.some(entersDrawdown) &&
    scenario.pensions.length === 0
  );
}

function sampleFacts(
  scenario: Scenario,
  messages: Messages,
  format: Formatters,
): string[] {
  const copy = messages.gallery;
  if (isDebtOnlyScenario(scenario)) {
    const total = scenario.debts.loans.reduce(
      (sum, loan) => sum + loan.balance,
      0,
    );
    return [
      `${householdProvince(scenario)} · ${copy.debtPayoffFocus}`,
      `${copy.debts(scenario.debts.loans.length)} · ${format.money(total)}`,
      `${scenario.debts.strategy}${
        monthlyDebtTopUp(scenario.debts) > 0
          ? ` · ${copy.topUp(
              format.money(monthlyDebtTopUp(scenario.debts)),
            )}`
          : ""
      }`,
    ];
  }

  if (isProjectionOnlyScenario(scenario)) {
    const total = scenario.accounts.reduce(
      (sum, account) => sum + account.startBalance,
      0,
    );
    return [
      `${householdProvince(scenario)} · ${copy.projectionOnly}`,
      `${copy.accounts(scenario.accounts.length)} · ${format.money(total)}`,
    ];
  }

  const facts = [
    `${householdProvince(scenario)} · ${copy.retirementAt(
      primaryPerson(scenario).planStartAge,
    )}`,
  ];

  if (scenario.accounts.length > 0) {
    const total = scenario.accounts.reduce(
      (sum, account) => sum + account.startBalance,
      0,
    );
    facts.push(
      `${copy.accounts(scenario.accounts.length)} · ${format.money(total)}`,
    );
  } else {
    facts.push(copy.noAccounts);
  }

  if (scenario.debts.loans.length > 0) {
    facts.push(copy.debts(scenario.debts.loans.length));
  }

  if (scenario.pensions.length > 0) {
    facts.push(copy.pensions(scenario.pensions.length));
  }

  if (scenario.homePurchases.length > 0) {
    facts.push(copy.homePurchases(scenario.homePurchases.length));
  }

  return facts;
}

function SavedCard({
  saved,
  onContinue,
  onDiscardSaved,
}: {
  readonly saved: SavedPlanSummary;
  readonly onContinue: () => void;
  readonly onDiscardSaved: () => void;
}) {
  const messages = useMessages();
  const { scenario, errorCount } = saved;
  const copy = messages.gallery;
  const name = scenario?.name?.trim();
  const tagline = scenario?.tagline?.trim();

  return (
    <section className={styles.saved} aria-labelledby="saved-heading">
      <div>
        <p className={styles.eyebrow}>{copy.autosave}</p>
        <h2 id="saved-heading">{name || copy.continueSaved}</h2>
        <p className={styles.savedCopy}>
          {scenario
            ? tagline ||
              copy.savedPlan(
                householdProvince(scenario),
                primaryPerson(scenario).planEndAge,
                copy.accounts(scenario.accounts.length),
              )
            : copy.draftErrors(errorCount)}
        </p>
        {saved.savedAt ? (
          <p className={styles.savedMeta}>
            {copy.savedInBrowser(saved.savedAt)}
          </p>
        ) : null}
      </div>
      <div className={styles.savedActions}>
        <Button variant="primary" onClick={onContinue}>
          {copy.continuePlanning}
        </Button>
        <Button variant="quiet" onClick={onDiscardSaved}>
          {copy.discardSaved}
        </Button>
      </div>
    </section>
  );
}

function SampleCard({
  sample,
  onOpen,
}: {
  readonly sample: SampleScenario;
  readonly onOpen: (sample: SampleScenario) => void;
}) {
  const messages = useMessages();
  const format = useFormatters();
  const text = sampleText(sample, messages);

  return (
    <article className={styles.card}>
      <div className={styles.cardBody}>
        <p className={styles.cardEyebrow}>
          {householdProvince(sample.scenario)} ·{" "}
          {messages.gallery.birth(
            format.yearMonth(`${primaryPerson(sample.scenario).birthDate.slice(0, 7)}`),
          )}
        </p>
        <h3>{text.name}</h3>
        <p className={styles.cardDescription}>{text.description}</p>
        <ul className={styles.facts}>
          {sampleFacts(sample.scenario, messages, format).map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      </div>
      <Button variant="secondary" onClick={() => onOpen(sample)}>
        {messages.gallery.preview}
      </Button>
    </article>
  );
}

export function SampleGallery({
  samples,
  saved,
  notice,
  primaryNav,
  onOpenAbout,
  onContinue,
  onDiscardSaved,
  onOpenSample,
  onStartBlank,
  onImport,
  onExport,
  exportDisabled,
}: SampleGalleryProps) {
  const messages = useMessages();
  const copy = messages.gallery;

  return (
    <AppShell
      skipHref="#start"
      skipLabel={copy.skipStart}
      primaryNav={primaryNav}
      onOpenAbout={onOpenAbout}
      actions={
        <FileActions
          onExport={onExport}
          onImport={onImport}
          exportDisabled={exportDisabled}
          exportHint={exportDisabled ? copy.exportHint : undefined}
        />
      }
    >
      <section className={styles.hero} aria-labelledby="page-title">
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h1 id="page-title" className={styles.title}>
          {copy.title}
        </h1>
        <p className={styles.lede}>{copy.lede}</p>
        <div className={styles.heroActions}>
          <Button variant="primary" onClick={onStartBlank}>
            {copy.startFromScratch}
          </Button>
          <Button onClick={() => document.getElementById("samples")?.scrollIntoView()}>
            {copy.browseSamples}
          </Button>
        </div>
      </section>

      {notice}

      {saved ? (
        <SavedCard
          saved={saved}
          onContinue={onContinue}
          onDiscardSaved={onDiscardSaved}
        />
      ) : null}

      <section
        className={styles.samples}
        id="samples"
        aria-labelledby="samples-heading"
      >
        <header className={styles.sectionHeader}>
          <p className={styles.eyebrow}>{copy.sampleScenarios}</p>
          <h2 id="samples-heading">{copy.tryStartingPoint}</h2>
          <p>{copy.samplesIntro}</p>
        </header>
        <div className={styles.grid}>
          {samples.map((sample) => (
            <SampleCard
              key={sample.id}
              sample={sample}
              onOpen={onOpenSample}
            />
          ))}
        </div>
      </section>

      <section
        className={styles.start}
        id="start"
        aria-labelledby="start-heading"
        tabIndex={-1}
      >
        <header className={styles.sectionHeader}>
          <p className={styles.eyebrow}>{copy.fromScratch}</p>
          <h2 id="start-heading">{copy.buildYourOwn}</h2>
          <p>{copy.emptyIntro}</p>
        </header>
        <div className={styles.startActions}>
          <Button variant="primary" onClick={onStartBlank}>
            {copy.startEmpty}
          </Button>
          <Button onClick={() => document.getElementById("samples")?.scrollIntoView()}>
            {copy.backToSamples}
          </Button>
        </div>
      </section>
    </AppShell>
  );
}
