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
import type { DebtStrategy } from "./model/debt";
import {
  DEFAULT_SAMPLE_ID,
  SAMPLE_SCENARIOS,
  sampleById,
  type SampleScenario,
} from "./schema/samples";
import type { Scenario, ValidationProblem } from "./schema/scenario";
import { Badge } from "./ui/app/Badge";
import { Button } from "./ui/app/Button";
import { ConfirmDialog } from "./ui/app/ConfirmDialog";
import { FileActions } from "./ui/app/FileActions";
import { Notice } from "./ui/app/Notice";
import type {
  AutosaveState,
  LastFileState,
} from "./ui/app/planStatus";
import { ViewNav } from "./ui/app/ViewNav";
import type { AppView, ViewHistoryState } from "./ui/app/view";
import { AboutView } from "./ui/about/AboutView";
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
import type { Formatters } from "./ui/format";
import { useFormatters, useLocale, useMessages } from "./ui/i18n/context";
import { migrationDetail } from "./ui/i18n/migration";
import { problemDetail } from "./ui/i18n/problems";
import { I18nProvider } from "./ui/i18n/provider";
import { type Locale, resolveLocale } from "./ui/i18n/locale";
import type { Messages } from "./ui/i18n/messages";
import { readStoredLocale, writeStoredLocale } from "./ui/i18n/preference";
import { sampleText } from "./ui/i18n/samples";
import { isDebtOnlyScenario } from "./ui/results/buildView";

type StorageIssue =
  | {
      readonly kind: "corrupt";
      readonly code: import("./io/storage").StorageErrorCode;
      readonly message: string;
    }
  | {
      readonly kind: "unavailable";
      readonly code: import("./io/storage").StorageErrorCode;
      readonly message: string;
    };

type WorkspaceNotice = {
  readonly tone: "info" | "success" | "warning" | "error";
  readonly title: string;
  readonly message?: string;
  readonly problems?: readonly ValidationProblem[];
} | null;

type PendingConfirm = {
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  readonly onConfirm: () => void;
};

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
      storageIssue: {
        kind: "unavailable",
        code: read.code,
        message: read.message,
      },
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
      storageIssue: {
        kind: "corrupt",
        code: read.code,
        message: read.message,
      },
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
        code: "damaged",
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

function planDescription(
  scenario: Scenario,
  messages: Messages,
  format: Formatters,
): string {
  const copy = messages.app.description;
  if (isDebtOnlyScenario(scenario)) {
    const total = scenario.debts.loans.reduce(
      (sum, loan) => sum + loan.balance,
      0,
    );
    return copy.debtOnly(
      scenario.you.province,
      copy.loans(scenario.debts.loans.length),
      format.money(total),
      scenario.debts.strategy,
    );
  }

  const parts = [
    scenario.you.province,
    copy.retirementAt(scenario.you.planStartAge),
    copy.planToAge(scenario.you.planEndAge),
    copy.accounts(scenario.accounts.length),
  ];

  if (scenario.debts.loans.length > 0) {
    parts.push(copy.loans(scenario.debts.loans.length));
  }

  if (scenario.pensions.length > 0) {
    parts.push(copy.pensions(scenario.pensions.length));
  }

  return copy.summary(parts);
}

type AppProps = {
  readonly today?: string | undefined;
  readonly now?: (() => string) | undefined;
  readonly locale?: Locale | undefined;
};

function AppWorkspace({ today, now = systemNow }: AppProps = {}) {
  const messages = useMessages();
  const locale = useLocale();
  const format = useFormatters();
  const currentToday = today ?? localToday();

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = locale;
    document.title = messages.meta.title;
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", messages.meta.description);
  }, [locale, messages]);
  const [initial] = useState<InitialWorkspace>(loadInitialWorkspace);
  const [view, setView] = useState<AppView>(initial.view);
  const [aboutReturnView, setAboutReturnView] =
    useState<AppView>("results");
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
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(
    null,
  );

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
        setAutosave({
          status: "error",
          code: result.code,
          message: result.message,
        });
        setStorageIssue({
          kind: "unavailable",
          code: result.code,
          message: result.message,
        });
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
          state.view !== "results" &&
          state.view !== "about")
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
    () => (draft ? evaluateDraft(draft, messages) : null),
    [draft, messages],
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

  function openAbout(): void {
    if (renderedView !== "about") setAboutReturnView(renderedView);
    navigate("about", activeSampleId);
  }

  function closeAbout(): void {
    navigate(aboutReturnView, activeSampleId);
  }

  function changeDraft(next: PlanDraft): void {
    setDraft({ ...next, updatedAt: now() });
    setAutosave({ status: "pending" });
    setStorageIssue(null);
  }

  function requestReplace(
    action: Omit<PendingConfirm, "confirmLabel" | "cancelLabel">,
  ): void {
    if (!draft) {
      action.onConfirm();
      return;
    }
    setPendingConfirm({
      ...action,
      confirmLabel: messages.notices.replaceAction,
      cancelLabel: messages.notices.replaceCancel,
    });
  }

  function confirmPending(): void {
    const action = pendingConfirm;
    setPendingConfirm(null);
    action?.onConfirm();
  }

  function cancelPending(): void {
    setPendingConfirm(null);
  }

  /**
   * Copy a sample into the user's plan, optionally applying a new payoff
   * strategy, then continue in the requested view. The sample itself stays
   * untouched.
   */
  function adoptSample(
    sample: SampleScenario,
    options: {
      readonly strategy?: DebtStrategy;
      readonly destination: "editor" | "results";
    },
  ): void {
    const scenario: Scenario = options.strategy
      ? {
          ...sample.scenario,
          debts: { ...sample.scenario.debts, strategy: options.strategy },
        }
      : sample.scenario;

    changeDraft(draftFromScenario(scenario));
    setFocusIdentity(false);
    setFormKey((key) => key + 1);
    setActiveSampleId(null);
    setNotice({
      tone: "info",
      title: messages.notices.sampleCopiedTitle,
      message: messages.notices.sampleCopied(
        sampleText(sample, messages).name,
      ),
    });
    navigate(options.destination, null);
  }

  function changeStrategy(next: DebtStrategy): void {
    if (resultSample) {
      const strategyLabel =
        next === "Snowball"
          ? messages.debt.strategySnowball
          : messages.debt.strategyAvalanche;
      requestReplace({
        title: messages.notices.replaceTitle,
        description: messages.notices.replaceStrategy(
          sampleText(resultSample, messages).name,
          strategyLabel,
        ),
        onConfirm: () => {
          adoptSample(resultSample, {
            strategy: next,
            destination: "results",
          });
        },
      });
      return;
    }
    if (!draft) return;
    changeDraft({
      ...draft,
      debts: { ...draft.debts, strategy: next },
    });
  }

  function showSample(sample: SampleScenario): void {
    setActiveSampleId(sample.id);
    navigate("results", sample.id);
  }

  function customizeSample(sample: SampleScenario): void {
    requestReplace({
      title: messages.notices.replaceTitle,
      description: messages.notices.replaceSample(
        sampleText(sample, messages).name,
      ),
      onConfirm: () => adoptSample(sample, { destination: "editor" }),
    });
  }

  function applyBlankPlan(): void {
    setDraft(createBlankDraft(now()));
    setFocusIdentity(true);
    setFormKey((key) => key + 1);
    setAutosave({ status: "pending" });
    setStorageIssue(null);
    setActiveSampleId(null);
    setNotice({
      tone: "info",
      title: messages.notices.emptyStartedTitle,
      message: messages.notices.emptyStarted,
    });
    navigate("editor", null);
  }

  function startBlank(): void {
    requestReplace({
      title: messages.notices.replaceTitle,
      description: messages.notices.replaceBlank,
      onConfirm: applyBlankPlan,
    });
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

  function applyDiscardSaved(): void {
    clearStoredPlan();
    setDraft(null);
    setLastFile(null);
    setAutosave({ status: "idle" });
    setStorageIssue(null);
    setActiveSampleId(null);
    setNotice({
      tone: "info",
      title: messages.notices.discardedTitle,
      message: messages.notices.discarded,
    });
    navigate("results", null);
  }

  function discardSaved(): void {
    setPendingConfirm({
      title: messages.notices.discardTitle,
      description: messages.notices.discardDescription,
      confirmLabel: messages.notices.discardAction,
      cancelLabel: messages.notices.discardCancel,
      onConfirm: applyDiscardSaved,
    });
  }

  async function importFile(file: File): Promise<void> {
    if (file.size > 2_000_000) {
      setNotice({
        tone: "error",
        title: messages.notices.tooLargeTitle,
        message: messages.notices.tooLarge,
      });
      return;
    }

    let text: string;
    try {
      text = await readFileText(file);
    } catch {
      setNotice({
        tone: "error",
        title: messages.notices.unreadableTitle,
        message: messages.notices.unreadable,
      });
      return;
    }

    const result = parseScenarioText(text);
    if (!result.ok) {
      setNotice({
        tone: "error",
        title:
          result.kind === "json"
            ? messages.notices.invalidJsonTitle
            : result.kind === "migration"
              ? messages.notices.migrationTitle
              : messages.notices.fieldsAttentionTitle,
        message:
          result.kind === "json"
            ? messages.notices.invalidJson
            : result.kind === "migration"
              ? messages.notices.migrationMessage(
                  result.migration
                    ? migrationDetail(result.migration, messages)
                    : result.message,
                )
              : messages.notices.fieldsAttention,
        problems: result.problems,
      });
      return;
    }

    const applyImport = (): void => {
      setDraft(draftFromScenario(result.scenario));
      setFocusIdentity(false);
      setFormKey((key) => key + 1);
      setAutosave({ status: "pending" });
      setLastFile({ at: now(), action: "imported" });
      setStorageIssue(null);
      setActiveSampleId(null);
      setNotice({
        tone: "success",
        title: messages.notices.importedTitle,
        message:
          result.warnings.length > 0
            ? messages.notices.importedWarnings(result.warnings.length)
            : messages.notices.importedReady,
      });
      navigate("editor", null);
    };

    requestReplace({
      title: messages.notices.replaceTitle,
      description: messages.notices.replaceImport,
      onConfirm: applyImport,
    });
  }

  function exportFile(): void {
    if (!savedScenario) {
      setNotice({
        tone: "error",
        title: messages.notices.exportNotReadyTitle,
        message: messages.notices.exportNotReady,
      });
      return;
    }

    try {
      downloadScenarioFile(savedScenario);
      setLastFile({ at: now(), action: "exported" });
    } catch {
      setNotice({
        tone: "error",
        title: messages.notices.downloadFailedTitle,
        message: messages.notices.downloadFailed,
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
            ? messages.notices.corruptTitle
            : messages.notices.autosaveUnavailableTitle
        }
        actions={
          storageIssue.kind === "corrupt" ? (
            <Button small variant="secondary" onClick={discardSaved}>
              {messages.notices.discardSavedDraft}
            </Button>
          ) : undefined
        }
      >
        <p>{messages.storage[storageIssue.code]}</p>
      </Notice>
    );

  const noticeNode =
    notice === null ? null : (
      <Notice
        tone={notice.tone}
        title={notice.title}
        actions={
          <Button small variant="quiet" onClick={() => setNotice(null)}>
            {messages.app.dismiss}
          </Button>
        }
      >
        {notice.message ? <p>{notice.message}</p> : null}
        {notice.problems && notice.problems.length > 0 ? (
          <ul>
            {notice.problems.slice(0, 8).map((problem) => (
              <li key={`${problem.path}-${problem.message}`}>
                <strong>
                  {draft ? fieldLabel(problem.path, draft, messages) : problem.path}
                </strong>
                : {problemDetail(problem, messages)}
              </li>
            ))}
            {notice.problems.length > 8 ? (
              <li>{messages.app.andMore(notice.problems.length - 8)}</li>
            ) : null}
          </ul>
        ) : null}
      </Notice>
    );

  const notices = (
    <>
      {storageNotice}
      {noticeNode}
      {pendingConfirm ? (
        <ConfirmDialog
          title={pendingConfirm.title}
          description={pendingConfirm.description}
          confirmLabel={pendingConfirm.confirmLabel}
          cancelLabel={pendingConfirm.cancelLabel}
          onConfirm={confirmPending}
          onCancel={cancelPending}
        />
      ) : null}
    </>
  );

  const saved =
    draft && evaluation
      ? {
          savedAt:
            autosave.status === "saved" ? format.timestamp(autosave.at) : null,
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

  if (renderedView === "about") {
    return (
      <AboutView
        primaryNav={primaryNav}
        onHome={goHome}
        onBack={closeAbout}
      />
    );
  }

  if (renderedView === "results") {
    return (
      <ResultsView
        scenario={resultScenario}
        today={currentToday}
        title={
          resultSample
            ? sampleText(resultSample, messages).name
            : isDebtOnlyScenario(resultScenario)
              ? messages.app.debtOnlyTitle
              : messages.app.retirementTitle
        }
        description={
          resultSample
            ? sampleText(resultSample, messages).description
            : planDescription(resultScenario, messages, format)
        }
        badge={
          resultSample ? (
            <Badge tone="sample">{messages.app.samplePlan}</Badge>
          ) : (
            <Badge tone="saved">{messages.app.savedPlan}</Badge>
          )
        }
        isSample={resultSample !== null}
        onStrategyChange={changeStrategy}
        heroActions={
          resultSample ? (
            <>
              <Button
                variant="primary"
                onClick={() => customizeSample(resultSample)}
              >
                {messages.app.makeItYours}
              </Button>
              <Button onClick={startBlank}>
                {messages.app.startFromScratch}
              </Button>
            </>
          ) : undefined
        }
        firstRunNote={
          !orientationDismissed && resultSample !== null && draft === null ? (
            <FirstRunNote
              onOpenAbout={openAbout}
              onDismiss={dismissOrientation}
            />
          ) : undefined
        }
        notice={notices}
        primaryNav={primaryNav}
        onOpenAbout={openAbout}
        actions={
          <>
            <FileActions
              onExport={exportFile}
              onImport={importFile}
              exportDisabled={resultSample !== null}
              exportHint={
                resultSample ? messages.app.customizeExportHint : undefined
              }
            />
            <Button small onClick={printReport}>
              {messages.app.printReport}
            </Button>
            {resultSample ? (
              <Button
                small
                variant="primary"
                className="header-primary-action"
                onClick={() => customizeSample(resultSample)}
              >
                {messages.app.customizeSample}
              </Button>
            ) : (
              <Button
                small
                variant="primary"
                onClick={() => {
                  setActiveSampleId(null);
                  navigate("editor", null);
                }}
              >
                {messages.app.editPlan}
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
        onOpenAbout={openAbout}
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
      onOpenAbout={openAbout}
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
  locale: forcedLocale,
}: AppProps = {}) {
  const [locale, setLocale] = useState<Locale>(
    () =>
      forcedLocale ??
      readStoredLocale() ??
      resolveLocale(
        typeof navigator === "undefined" ? undefined : navigator.languages,
      ),
  );

  function changeLocale(next: Locale): void {
    setLocale(next);
    writeStoredLocale(next);
  }

  return (
    <I18nProvider locale={locale} onLocaleChange={changeLocale}>
      <AppWorkspace today={today} now={now} />
    </I18nProvider>
  );
}
