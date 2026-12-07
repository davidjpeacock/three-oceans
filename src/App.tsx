import { useEffect, useMemo, useRef, useState } from "react";

import { downloadScenarioFile, parseScenarioText } from "./io/json";
import { printReport } from "./io/print";
import {
  clearStoredPlan,
  readOrientationDismissed,
  readStoredPlan,
  writeOrientationDismissed,
  writeStoredPlan,
} from "./io/storage";
import { formatLocalDate } from "./model/dates";
import {
  DEFAULT_SAMPLE_ID,
  SAMPLE_SCENARIOS,
  sampleById,
  type SampleScenario,
} from "./schema/samples";
import type { Scenario, ValidationProblem } from "./schema/scenario";
import { Badge } from "./ui/app/Badge";
import { Button } from "./ui/app/Button";
import { FileActions } from "./ui/app/FileActions";
import { Notice } from "./ui/app/Notice";
import type {
  AutosaveState,
  LastFileState,
} from "./ui/app/planStatus";
import { ViewNav } from "./ui/app/ViewNav";
import type { AppView, ViewHistoryState } from "./ui/app/view";
import { SampleGallery } from "./ui/gallery/SampleGallery";
import { FirstRunNote } from "./ui/results/FirstRunNote";
import { ResultsView } from "./ui/results/ResultsView";
import {
  createBlankDraft,
  draftFromScenario,
  evaluateDraft,
  fieldLabel,
  parsePlanDraft,
  type PlanDraft,
} from "./ui/form/draft";
import { ScenarioForm } from "./ui/form/ScenarioForm";
import { formatMoney, formatTimestamp } from "./ui/format";
import { I18nProvider } from "./ui/i18n/provider";
import { DEFAULT_LOCALE, type Locale } from "./ui/i18n/locale";
import { isDebtOnlyScenario } from "./ui/results/buildView";

type StorageIssue =
  | { readonly kind: "corrupt"; readonly message: string }
  | { readonly kind: "unavailable"; readonly message: string };

type WorkspaceNotice = {
  readonly tone: "info" | "success" | "warning" | "error";
  readonly title: string;
  readonly message?: string;
  readonly problems?: readonly ValidationProblem[];
} | null;

type InitialWorkspace = {
  readonly draft: PlanDraft | null;
  readonly lastFile: LastFileState;
  readonly autosave: AutosaveState;
  readonly storageIssue: StorageIssue | null;
  readonly view: AppView;
  readonly activeSampleId: string | null;
  readonly orientationDismissed: boolean;
};

function localToday(): string {
  const now = new Date();
  return formatLocalDate(
    now.getFullYear(),
    now.getMonth() + 1,
    now.getDate(),
  );
}

function systemNow(): string {
  return new Date().toISOString();
}

function aboutPageHref(): string {
  const base = import.meta.env.BASE_URL.endsWith("/")
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;
  return `${base}about.html`;
}

async function readFileText(file: File): Promise<string> {
  if (typeof file.text === "function") {
    try {
      return await file.text();
    } catch {
      // Older jsdom builds expose text() but do not implement it.
    }
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () =>
      reject(reader.error ?? new Error("The file could not be read."));
    reader.readAsText(file);
  });
}

function loadInitialWorkspace(): InitialWorkspace {
  const read = readStoredPlan();
  const orientationDismissed = readOrientationDismissed();

  if (read.status === "empty") {
    return {
      draft: null,
      lastFile: null,
      autosave: { status: "idle" },
      storageIssue: null,
      view: "results",
      activeSampleId: DEFAULT_SAMPLE_ID,
      orientationDismissed,
    };
  }

  if (read.status === "unavailable") {
    return {
      draft: null,
      lastFile: null,
      autosave: { status: "idle" },
      storageIssue: { kind: "unavailable", message: read.message },
      view: "results",
      activeSampleId: DEFAULT_SAMPLE_ID,
      orientationDismissed,
    };
  }

  if (read.status === "error") {
    return {
      draft: null,
      lastFile: null,
      autosave: { status: "idle" },
      storageIssue: { kind: "corrupt", message: read.message },
      view: "results",
      activeSampleId: DEFAULT_SAMPLE_ID,
      orientationDismissed,
    };
  }

  const parsed = parsePlanDraft(read.plan.draft);
  if (!parsed.ok) {
    return {
      draft: null,
      lastFile: null,
      autosave: { status: "idle" },
      storageIssue: {
        kind: "corrupt",
        message: parsed.message,
      },
      view: "results",
      activeSampleId: DEFAULT_SAMPLE_ID,
      orientationDismissed,
    };
  }

  const evaluation = evaluateDraft(parsed.draft);
  const lastFile =
    read.plan.lastFileAt && read.plan.lastFileAction
      ? {
          at: read.plan.lastFileAt,
          action: read.plan.lastFileAction,
        }
      : null;

  return {
    draft: parsed.draft,
    lastFile,
    autosave: { status: "saved", at: read.plan.savedAt },
    storageIssue: null,
    view: evaluation.scenario ? "results" : "editor",
    activeSampleId: null,
    orientationDismissed,
  };
}

function planDescription(scenario: Scenario): string {
  if (isDebtOnlyScenario(scenario)) {
    const total = scenario.debts.loans.reduce(
      (sum, loan) => sum + loan.balance,
      0,
    );
    return `${scenario.you.province} · ${scenario.debts.loans.length} ${
      scenario.debts.loans.length === 1 ? "loan" : "loans"
    } · ${formatMoney(total)} · ${scenario.debts.strategy}.`;
  }

  const parts = [
    scenario.you.province,
    `retirement at ${scenario.you.planStartAge}`,
    `plan to age ${scenario.you.planEndAge}`,
    `${scenario.accounts.length} ${
      scenario.accounts.length === 1 ? "account" : "accounts"
    }`,
  ];

  if (scenario.debts.loans.length > 0) {
    parts.push(
      `${scenario.debts.loans.length} ${
        scenario.debts.loans.length === 1 ? "loan" : "loans"
      }`,
    );
  }

  if (scenario.pensions.length > 0) {
    parts.push(
      `${scenario.pensions.length} DB ${
        scenario.pensions.length === 1 ? "pension" : "pensions"
      }`,
    );
  }

  return `${parts.join(" · ")}.`;
}

type AppProps = {
  readonly today?: string | undefined;
  readonly now?: (() => string) | undefined;
  readonly locale?: Locale | undefined;
};

function AppWorkspace({ today, now = systemNow }: AppProps = {}) {
  const currentToday = today ?? localToday();
  const [initial] = useState<InitialWorkspace>(loadInitialWorkspace);
  const [view, setView] = useState<AppView>(initial.view);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(
    initial.activeSampleId,
  );
  const [draft, setDraft] = useState<PlanDraft | null>(initial.draft);
  const [lastFile, setLastFile] = useState<LastFileState>(initial.lastFile);
  const [autosave, setAutosave] = useState<AutosaveState>(initial.autosave);
  const [storageIssue, setStorageIssue] = useState<StorageIssue | null>(
    initial.storageIssue,
  );
  const [orientationDismissed, setOrientationDismissed] = useState(
    initial.orientationDismissed,
  );
  const [focusIdentity, setFocusIdentity] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [notice, setNotice] = useState<WorkspaceNotice>(null);

  const draftRef = useRef<PlanDraft | null>(draft);
  const lastFileRef = useRef<LastFileState>(lastFile);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  useEffect(() => {
    lastFileRef.current = lastFile;
  }, [lastFile]);

  useEffect(() => {
    if (!draft) return;

    const timeout = window.setTimeout(() => {
      const savedAt = now();
      const result = writeStoredPlan({
        draft,
        lastFileAt: lastFile?.at ?? null,
        lastFileAction: lastFile?.action ?? null,
        savedAt,
      });

      if (result.ok) {
        setAutosave({ status: "saved", at: savedAt });
        setStorageIssue((current) => (current ? null : current));
      } else {
        setAutosave({ status: "error", message: result.message });
        setStorageIssue({ kind: "unavailable", message: result.message });
      }
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [draft, lastFile, now]);

  useEffect(() => {
    const flush = (event?: BeforeUnloadEvent) => {
      const currentDraft = draftRef.current;
      if (!currentDraft) return;

      const result = writeStoredPlan({
        draft: currentDraft,
        lastFileAt: lastFileRef.current?.at ?? null,
        lastFileAction: lastFileRef.current?.action ?? null,
        savedAt: now(),
      });

      if (!result.ok && event) {
        event.preventDefault();
        event.returnValue = "";
      }
    };

    const onBeforeUnload = (event: BeforeUnloadEvent) => flush(event);
    const onPageHide = () => flush();

    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [now]);

  useEffect(() => {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [view]);

  useEffect(() => {
    const state: ViewHistoryState = {
      view: initial.view,
      sampleId: initial.activeSampleId,
    };
    window.history.replaceState(
      state,
      "",
      window.location.pathname + window.location.search,
    );
  }, [initial]);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const state = event.state as Partial<ViewHistoryState> | null;
      if (
        !state ||
        (state.view !== "gallery" &&
          state.view !== "editor" &&
          state.view !== "results")
      ) {
        return;
      }
      setView(state.view);
      setActiveSampleId(state.sampleId ?? null);
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const evaluation = useMemo(
    () => (draft ? evaluateDraft(draft) : null),
    [draft],
  );

  const savedScenario = evaluation?.scenario ?? null;
  const defaultSample =
    sampleById(DEFAULT_SAMPLE_ID) ?? SAMPLE_SCENARIOS[0]!;
  const activeSample = sampleById(activeSampleId);
  const fallbackSample = draft ? null : defaultSample;
  const resultSample = activeSample ?? (savedScenario ? null : fallbackSample);
  const resultScenario =
    resultSample?.scenario ?? savedScenario ?? defaultSample.scenario;
  const canShowResults = resultSample !== null || savedScenario !== null;
  const renderedView: AppView =
    view === "results" && !canShowResults
      ? draft
        ? "editor"
        : "gallery"
      : view;

  function navigate(
    nextView: AppView,
    nextSampleId: string | null = activeSampleId,
  ): void {
    if (nextView === view && nextSampleId === activeSampleId) return;

    setView(nextView);
    setActiveSampleId(nextSampleId);

    const state: ViewHistoryState = {
      view: nextView,
      sampleId: nextSampleId,
    };
    window.history.pushState(
      state,
      "",
      window.location.pathname + window.location.search,
    );
  }

  function changeDraft(next: PlanDraft): void {
    setDraft({ ...next, updatedAt: now() });
    setAutosave({ status: "pending" });
    setStorageIssue(null);
  }

  function confirmReplace(): boolean {
    if (!draft) return true;
    return window.confirm(
      "Replace the current plan with this starting point? Download a copy first if you need it.",
    );
  }

  function showSample(sample: SampleScenario): void {
    setActiveSampleId(sample.id);
    navigate("results", sample.id);
  }

  function customizeSample(sample: SampleScenario): void {
    if (!confirmReplace()) return;
    setDraft(draftFromScenario(sample.scenario));
    setFocusIdentity(false);
    setFormKey((key) => key + 1);
    setAutosave({ status: "pending" });
    setStorageIssue(null);
    setActiveSampleId(null);
    setNotice({
      tone: "info",
      title: "Sample copied into your plan",
      message: `You are now working with a copy of “${sample.name}”. Edit the fields or download the JSON when ready.`,
    });
    navigate("editor", null);
  }

  function startBlank(): void {
    if (!confirmReplace()) return;
    setDraft(createBlankDraft(now()));
    setFocusIdentity(true);
    setFormKey((key) => key + 1);
    setAutosave({ status: "pending" });
    setStorageIssue(null);
    setActiveSampleId(null);
    setNotice({
      tone: "info",
      title: "Empty plan started",
      message:
        "Start with your birthdate and province. Add accounts, debts, pensions, and events only if they apply.",
    });
    navigate("editor", null);
  }

  function dismissOrientation(): void {
    setOrientationDismissed(true);
    // A failed write only costs the persistence, not the dismissal itself.
    writeOrientationDismissed(now());
  }

  function continueSaved(): void {
    setActiveSampleId(null);
    navigate("editor", null);
  }

  function discardSaved(): void {
    if (
      !window.confirm(
        "Discard the saved draft? This removes it from this browser; a downloaded JSON file is not affected.",
      )
    ) {
      return;
    }

    clearStoredPlan();
    setDraft(null);
    setLastFile(null);
    setAutosave({ status: "idle" });
    setStorageIssue(null);
    setActiveSampleId(null);
    setNotice({
      tone: "info",
      title: "Saved draft discarded",
      message: "This browser no longer holds a saved draft.",
    });
    navigate("results", null);
  }

  async function importFile(file: File): Promise<void> {
    if (file.size > 2_000_000) {
      setNotice({
        tone: "error",
        title: "That file is too large",
        message:
          "Three Oceans scenario files are small JSON documents. Check that you selected the right file.",
      });
      return;
    }

    let text: string;
    try {
      text = await readFileText(file);
    } catch {
      setNotice({
        tone: "error",
        title: "The file could not be read",
        message: "Try selecting the file again, or download a fresh copy.",
      });
      return;
    }

    const result = parseScenarioText(text);
    if (!result.ok) {
      setNotice({
        tone: "error",
        title:
          result.kind === "json"
            ? "This file is not valid JSON"
            : result.kind === "migration"
              ? "This scenario could not be imported"
              : "This scenario has fields that need attention",
        message:
          result.kind === "json"
            ? "Choose a JSON file exported from Three Oceans. Your current plan was not changed."
            : result.kind === "migration"
              ? `${result.message} Your current plan was not changed.`
              : "The file was not imported. Fix the named fields and try again. Your current plan was not changed.",
        problems: result.problems,
      });
      return;
    }

    if (!confirmReplace()) return;

    setDraft(draftFromScenario(result.scenario));
    setFocusIdentity(false);
    setFormKey((key) => key + 1);
    setAutosave({ status: "pending" });
    setLastFile({ at: now(), action: "imported" });
    setStorageIssue(null);
    setActiveSampleId(null);
    setNotice({
      tone: "success",
      title: "Plan imported",
      message:
        result.warnings.length > 0
          ? `The file was loaded. ${result.warnings.length} ${
              result.warnings.length === 1 ? "warning is" : "warnings are"
            } listed in the plan form.`
          : "The file was loaded and is ready to edit.",
    });
    navigate("editor", null);
  }

  function exportFile(): void {
    if (!savedScenario) {
      setNotice({
        tone: "error",
        title: "This plan is not ready to export",
        message:
          "Customize a sample or fix the fields listed in the form before downloading the JSON file.",
      });
      return;
    }

    try {
      downloadScenarioFile(savedScenario);
      setLastFile({ at: now(), action: "exported" });
    } catch {
      setNotice({
        tone: "error",
        title: "The download could not be created",
        message:
          "This browser blocked the download. Try again, or use a different browser.",
      });
    }
  }

  function goHome(): void {
    if (!draft) {
      setActiveSampleId(DEFAULT_SAMPLE_ID);
      navigate("results", DEFAULT_SAMPLE_ID);
      return;
    }

    setActiveSampleId(null);
    navigate(evaluation?.scenario ? "results" : "editor", null);
  }

  const storageNotice =
    storageIssue === null ? null : (
      <Notice
        tone={storageIssue.kind === "corrupt" ? "error" : "warning"}
        title={
          storageIssue.kind === "corrupt"
            ? "Saved draft could not be read"
            : "Autosave is unavailable"
        }
        actions={
          storageIssue.kind === "corrupt" ? (
            <Button small variant="secondary" onClick={discardSaved}>
              Discard saved draft
            </Button>
          ) : undefined
        }
      >
        <p>{storageIssue.message}</p>
      </Notice>
    );

  const noticeNode =
    notice === null ? null : (
      <Notice
        tone={notice.tone}
        title={notice.title}
        actions={
          <Button small variant="quiet" onClick={() => setNotice(null)}>
            Dismiss
          </Button>
        }
      >
        {notice.message ? <p>{notice.message}</p> : null}
        {notice.problems && notice.problems.length > 0 ? (
          <ul>
            {notice.problems.slice(0, 8).map((problem) => (
              <li key={`${problem.path}-${problem.message}`}>
                <strong>
                  {draft ? fieldLabel(problem.path, draft) : problem.path}
                </strong>
                : {problem.message}
              </li>
            ))}
            {notice.problems.length > 8 ? (
              <li>And {notice.problems.length - 8} more.</li>
            ) : null}
          </ul>
        ) : null}
      </Notice>
    );

  const notices = (
    <>
      {storageNotice}
      {noticeNode}
    </>
  );

  const saved =
    draft && evaluation
      ? {
          savedAt:
            autosave.status === "saved"
              ? formatTimestamp(autosave.at)
              : null,
          scenario: evaluation.scenario,
          errorCount: evaluation.errors.length,
        }
      : null;

  const primaryNav = (
    <ViewNav
      view={renderedView}
      hasDraft={draft !== null}
      draftNeedsAttention={Boolean(
        draft && evaluation && evaluation.errors.length > 0,
      )}
      activeSampleId={activeSampleId}
      canShowResults={canShowResults}
      samples={SAMPLE_SCENARIOS}
      onShowGallery={() => navigate("gallery", activeSampleId)}
      onBackToResults={() => navigate("results", activeSampleId)}
      onEditPlan={() => {
        setActiveSampleId(null);
        navigate("editor", null);
      }}
      onShowSample={showSample}
      onShowSavedPlan={() => {
        setActiveSampleId(null);
        navigate("results", null);
      }}
      onStartNew={startBlank}
    />
  );

  if (renderedView === "results") {
    return (
      <ResultsView
        scenario={resultScenario}
        today={currentToday}
        title={
          resultSample
            ? resultSample.name
            : isDebtOnlyScenario(resultScenario)
              ? "Your debt payoff plan"
              : "Your retirement plan"
        }
        description={
          resultSample
            ? resultSample.description
            : planDescription(resultScenario)
        }
        badge={
          resultSample ? (
            <Badge tone="sample">Sample plan</Badge>
          ) : (
            <Badge tone="saved">Saved plan</Badge>
          )
        }
        isSample={resultSample !== null}
        heroActions={
          resultSample ? (
            <>
              <Button
                variant="primary"
                onClick={() => customizeSample(resultSample)}
              >
                Make it yours
              </Button>
              <Button onClick={startBlank}>Start from scratch</Button>
            </>
          ) : (
            <Button
              variant="primary"
              onClick={() => {
                setActiveSampleId(null);
                navigate("editor", null);
              }}
            >
              Edit plan
            </Button>
          )
        }
        firstRunNote={
          !orientationDismissed && resultSample !== null && draft === null ? (
            <FirstRunNote
              aboutHref={aboutPageHref()}
              onDismiss={dismissOrientation}
            />
          ) : undefined
        }
        notice={notices}
        primaryNav={primaryNav}
        actions={
          <>
            <FileActions
              onExport={exportFile}
              onImport={importFile}
              exportDisabled={resultSample !== null}
              exportHint={
                resultSample
                  ? "Customize this sample before downloading it."
                  : undefined
              }
            />
            <Button small onClick={printReport}>
              Print report
            </Button>
            {resultSample ? (
              <Button
                small
                variant="primary"
                className="header-primary-action"
                onClick={() => customizeSample(resultSample)}
              >
                Customize this sample
              </Button>
            ) : (
              <Button
                small
                variant="primary"
                className="header-primary-action"
                onClick={() => {
                  setActiveSampleId(null);
                  navigate("editor", null);
                }}
              >
                Edit plan
              </Button>
            )}
          </>
        }
        onHome={goHome}
      />
    );
  }

  if (renderedView === "editor" && draft && evaluation) {
    return (
      <ScenarioForm
        key={formKey}
        draft={draft}
        evaluation={evaluation}
        today={currentToday}
        autosave={autosave}
        lastFile={lastFile}
        notice={notices}
        primaryNav={primaryNav}
        focusIdentity={focusIdentity}
        onFocusIdentityHandled={() => setFocusIdentity(false)}
        onDraftChange={changeDraft}
        onViewResults={() => {
          setActiveSampleId(null);
          navigate("results", null);
        }}
        onBackToGallery={() => navigate("gallery", activeSampleId)}
        onExport={exportFile}
        onImport={importFile}
      />
    );
  }

  return (
    <SampleGallery
      samples={SAMPLE_SCENARIOS}
      saved={saved}
      notice={notices}
      primaryNav={primaryNav}
      onContinue={continueSaved}
      onDiscardSaved={discardSaved}
      onOpenSample={showSample}
      onStartBlank={startBlank}
      onImport={importFile}
      onExport={exportFile}
      exportDisabled={!savedScenario}
    />
  );
}

export function App({
  today,
  now = systemNow,
  locale = DEFAULT_LOCALE,
}: AppProps = {}) {
  return (
    <I18nProvider locale={locale}>
      <AppWorkspace today={today} now={now} />
    </I18nProvider>
  );
}
