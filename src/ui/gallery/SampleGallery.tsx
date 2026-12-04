import type { ReactNode } from "react";

import type { SampleScenario } from "../../schema/samples";
import type { Scenario } from "../../schema/scenario";
import { formatMoney, formatYearMonth } from "../format";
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
  readonly onContinue: () => void;
  readonly onDiscardSaved: () => void;
  readonly onOpenSample: (sample: SampleScenario) => void;
  readonly onStartBlank: () => void;
  readonly onImport: (file: File) => void;
  readonly onExport: () => void;
  readonly exportDisabled: boolean;
};

function sampleFacts(scenario: Scenario): string[] {
  if (isDebtOnlyScenario(scenario)) {
    const total = scenario.debts.loans.reduce(
      (sum, loan) => sum + loan.balance,
      0,
    );
    return [
      `${scenario.you.province} · debt payoff focus`,
      `${scenario.debts.loans.length} ${
        scenario.debts.loans.length === 1 ? "debt" : "debts"
      } · ${formatMoney(total)}`,
      `${scenario.debts.strategy}${
        scenario.debts.monthlyTopUp > 0
          ? ` · ${formatMoney(scenario.debts.monthlyTopUp)}/mo top-up`
          : ""
      }`,
    ];
  }

  const facts = [
    `${scenario.you.province} · retirement at ${scenario.you.planStartAge}`,
  ];

  if (scenario.accounts.length > 0) {
    const total = scenario.accounts.reduce(
      (sum, account) => sum + account.startBalance,
      0,
    );
    facts.push(
      `${scenario.accounts.length} ${
        scenario.accounts.length === 1 ? "account" : "accounts"
      } · ${formatMoney(total)}`,
    );
  } else {
    facts.push("No accounts yet");
  }

  if (scenario.debts.loans.length > 0) {
    facts.push(
      `${scenario.debts.loans.length} ${
        scenario.debts.loans.length === 1 ? "debt" : "debts"
      }`,
    );
  }

  if (scenario.pensions.length > 0) {
    facts.push(
      `${scenario.pensions.length} DB ${
        scenario.pensions.length === 1 ? "pension" : "pensions"
      }`,
    );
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
  const { scenario, errorCount } = saved;

  return (
    <section className={styles.saved} aria-labelledby="saved-heading">
      <div>
        <p className={styles.eyebrow}>Autosave</p>
        <h2 id="saved-heading">Continue your saved plan</h2>
        <p className={styles.savedCopy}>
          {scenario
            ? `${scenario.you.province} · plan to age ${scenario.you.planEndAge} · ${
                scenario.accounts.length
              } ${
                scenario.accounts.length === 1 ? "account" : "accounts"
              }`
            : `The saved draft has ${errorCount} ${
                errorCount === 1 ? "field" : "fields"
              } that still need attention.`}
        </p>
        {saved.savedAt ? (
          <p className={styles.savedMeta}>
            Saved in this browser {saved.savedAt}
          </p>
        ) : null}
      </div>
      <div className={styles.savedActions}>
        <Button variant="primary" onClick={onContinue}>
          Continue planning
        </Button>
        <Button variant="quiet" onClick={onDiscardSaved}>
          Discard saved draft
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
  return (
    <article className={styles.card}>
      <div className={styles.cardBody}>
        <p className={styles.cardEyebrow}>
          {sample.scenario.you.province} ·{" "}
          {formatYearMonth(`${sample.scenario.you.birthDate.slice(0, 7)}`)} birth
        </p>
        <h3>{sample.name}</h3>
        <p className={styles.cardDescription}>{sample.description}</p>
        <ul className={styles.facts}>
          {sampleFacts(sample.scenario).map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      </div>
      <Button variant="secondary" onClick={() => onOpen(sample)}>
        Preview this sample
      </Button>
    </article>
  );
}

export function SampleGallery({
  samples,
  saved,
  notice,
  primaryNav,
  onContinue,
  onDiscardSaved,
  onOpenSample,
  onStartBlank,
  onImport,
  onExport,
  exportDisabled,
}: SampleGalleryProps) {
  return (
    <AppShell
      skipHref="#start"
      skipLabel="Skip to the start options"
      primaryNav={primaryNav}
      actions={
        <FileActions
          onExport={onExport}
          onImport={onImport}
          exportDisabled={exportDisabled}
          exportHint={
            exportDisabled
              ? "Start or continue a plan before downloading a file."
              : undefined
          }
        />
      }
    >
      <section className={styles.hero} aria-labelledby="page-title">
        <p className={styles.eyebrow}>Three Oceans</p>
        <h1 id="page-title" className={styles.title}>
          Start with a plan, not a blank spreadsheet.
        </h1>
        <p className={styles.lede}>
          Build a Canadian retirement and debt-payoff plan in your browser.
          Choose a sample to explore, continue a saved draft, or start from
          scratch. Nothing is uploaded.
        </p>
        <div className={styles.heroActions}>
          <Button variant="primary" onClick={onStartBlank}>
            Start from scratch
          </Button>
          <Button onClick={() => document.getElementById("samples")?.scrollIntoView()}>
            Browse samples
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
          <p className={styles.eyebrow}>Sample scenarios</p>
          <h2 id="samples-heading">Try a starting point</h2>
          <p>
            These are synthetic, single-person examples. They show different
            mixes of registered savings, debt, pensions, and locked-in plans.
          </p>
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

      <section className={styles.start} id="start" aria-labelledby="start-heading">
        <header className={styles.sectionHeader}>
          <p className={styles.eyebrow}>From scratch</p>
          <h2 id="start-heading">Build your own plan</h2>
          <p>
            Start with an empty plan and add only the modules that apply to
            you. The form will ask for your birthdate and province before it can
            project anything.
          </p>
        </header>
        <div className={styles.startActions}>
          <Button variant="primary" onClick={onStartBlank}>
            Start an empty plan
          </Button>
          <Button onClick={() => document.getElementById("samples")?.scrollIntoView()}>
            Back to samples
          </Button>
        </div>
      </section>

      <footer className={styles.footer}>
        <p>Educational modelling only. Not financial, tax, or legal advice.</p>
        <p>
          Every sample is synthetic. Local autosave is a convenience cache; the
          JSON file is the durable save.
        </p>
      </footer>
    </AppShell>
  );
}
