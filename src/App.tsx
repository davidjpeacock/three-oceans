import { useEffect, useMemo, useRef, useState } from "react";

import { downloadScenarioFile, parseScenarioText } from "./io/json";
import {
  clearStoredPlan,
  readStoredPlan,
  writeStoredPlan,
} from "./io/storage";
import { formatLocalDate } from "./model/dates";
import {
  SAMPLE_SCENARIOS,
  type SampleScenario,
} from "./schema/samples";
import type { Scenario, ValidationProblem } from "./schema/scenario";
import { Button } from "./ui/app/Button";
import { FileActions } from "./ui/app/FileActions";
import { Notice } from "./ui/app/Notice";
import type {
  AutosaveState,
  LastFileState,
} from "./ui/app/planStatus";
import { SampleGallery } from "./ui/gallery/SampleGallery";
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
import { formatTimestamp } from "./ui/format";

type View = "gallery" | "editor" | "results";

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

  if (read.status === "empty") {
    return {
      draft: null,
      lastFile: null,
      autosave: { status: "idle" },
      storageIssue: null,
    };
  }

  if (read.status === "unavailable") {
    return {
      draft: null,
      lastFile: null,
      autosave: { status: "idle" },
      storageIssue: { kind: "unavailable", message: read.message },
    };
  }

  if (read.status === "error") {
    return {
      draft: null,
      lastFile: null,
      autosave: { status: "idle" },
      storageIssue: { kind: "corrupt", message: read.message },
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
    };
  }

  return {
    draft: parsed.draft,
    lastFile:
      read.plan.lastFileAt && read.plan.lastFileAction
        ? {
            at: read.plan.lastFileAt,
            action: read.plan.lastFileAction,
          }
        : null,
    autosave: { status: "saved", at: read.plan.savedAt },
    storageIssue: null,
  };
}

function planDescription(scenario: Scenario): string {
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
  readonly today?: string;
  readonly now?: () => string;
};

export function App({ today, now = systemNow }: AppProps = {}) {
  const currentToday = today ?? localToday();
  const [initial] = useState<InitialWorkspace>(loadInitialWorkspace);
  const [view, setView] = useState<View>("gallery");
  const [draft, setDraft] = useState<PlanDraft | null>(initial.draft);
  const [lastFile, setLastFile] = useState<LastFileState>(initial.lastFile);
  const [autosave, setAutosave] = useState<AutosaveState>(initial.autosave);
  const [storageIssue, setStorageIssue] = useState<StorageIssue | null>(
    initial.storageIssue,
  );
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

  const evaluation = useMemo(
    () => (draft ? evaluateDraft(draft) : null),
    [draft],
  );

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

  function openSample(sample: SampleScenario): void {
    if (!confirmReplace()) return;
    setDraft(draftFromScenario(sample.scenario));
    setAutosave({ status: "pending" });
    setStorageIssue(null);
    setNotice(null);
    setView("editor");
  }

  function startBlank(): void {
    if (!confirmReplace()) return;
    setDraft(createBlankDraft(now()));
    setAutosave({ status: "pending" });
    setStorageIssue(null);
    setNotice({
      tone: "info",
      title: "Empty plan started",
      message:
        "Start with your birthdate and province. Add accounts, debts, pensions, and events only if they apply.",
    });
    setView("editor");
  }

  function continueSaved(): void {
    setView("editor");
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
    setNotice({
      tone: "info",
      title: "Saved draft discarded",
      message: "This browser no longer holds a saved draft.",
    });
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
    setAutosave({ status: "pending" });
    setLastFile({ at: now(), action: "imported" });
    setStorageIssue(null);
    setView("editor");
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
  }

  function exportFile(): void {
    if (!evaluation?.scenario) {
      setNotice({
        tone: "error",
        title: "This plan is not ready to export",
        message:
          "Fix the fields listed in the form before downloading the JSON file.",
      });
      return;
    }

    try {
      downloadScenarioFile(evaluation.scenario);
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

  function goToGallery(): void {
    setView("gallery");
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

  if (view === "results" && evaluation?.scenario) {
    const scenario = evaluation.scenario;
    return (
      <ResultsView
        scenario={scenario}
        today={currentToday}
        title="Your retirement plan"
        description={planDescription(scenario)}
        notice={notices}
        actions={
          <>
            <FileActions
              onExport={exportFile}
              onImport={importFile}
              exportDisabled={false}
            />
            <Button small variant="primary" onClick={() => setView("editor")}>
              Edit plan
            </Button>
          </>
        }
        onHome={goToGallery}
      />
    );
  }

  if (view === "editor" && draft && evaluation) {
    return (
      <ScenarioForm
        draft={draft}
        evaluation={evaluation}
        today={currentToday}
        autosave={autosave}
        lastFile={lastFile}
        notice={notices}
        onDraftChange={changeDraft}
        onViewResults={() => setView("results")}
        onBackToGallery={goToGallery}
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
      onContinue={continueSaved}
      onDiscardSaved={discardSaved}
      onOpenSample={openSample}
      onStartBlank={startBlank}
      onImport={importFile}
      onExport={exportFile}
      exportDisabled={!evaluation?.scenario}
    />
  );
}
