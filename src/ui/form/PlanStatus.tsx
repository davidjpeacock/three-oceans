import type { ValidationProblem } from "../../schema/scenario";
import { Button } from "../app/Button";
import type { AutosaveState, LastFileState } from "../app/planStatus";
import type { Formatters } from "../format";
import { useFormatters, useMessages } from "../i18n/context";
import type { Messages } from "../i18n/messages";
import { fieldLabel, type PlanDraft } from "./draft";
import styles from "./PlanStatus.module.css";

type PlanStatusProps = {
  readonly autosave: AutosaveState;
  readonly lastFile: LastFileState;
  readonly errors: readonly ValidationProblem[];
  readonly draft: PlanDraft;
  readonly exportDisabled: boolean;
  readonly onExport: () => void;
};

function sentence(value: string): string {
  return value.endsWith(".") ? value : `${value}.`;
}

function autosaveText(
  autosave: AutosaveState,
  messages: Messages,
  format: Formatters,
): string {
  switch (autosave.status) {
    case "idle":
      return messages.planStatus.notAutosaved;
    case "pending":
      return messages.planStatus.saving;
    case "saved":
      return sentence(
        messages.planStatus.autosaved(format.timestamp(autosave.at)),
      );
    case "error":
      return messages.planStatus.autosaveUnavailable(autosave.message);
  }
}

export function PlanStatus({
  autosave,
  lastFile,
  errors,
  draft,
  exportDisabled,
  onExport,
}: PlanStatusProps) {
  const messages = useMessages();
  const format = useFormatters();
  const first = errors[0];
  const nextLabel = first ? fieldLabel(first.path, draft, messages) : "";
  let nextDetail = first?.message ?? "";
  if (first && nextDetail.startsWith(`${nextLabel}: `)) {
    nextDetail = nextDetail.slice(nextLabel.length + 2);
  }

  const fileText = lastFile
    ? sentence(
        lastFile.action === "exported"
          ? messages.planStatus.lastSaved(format.timestamp(lastFile.at))
          : messages.planStatus.loaded(format.timestamp(lastFile.at)),
      )
    : messages.planStatus.notSaved;

  return (
    <div className={styles.status} role="status" aria-live="polite">
      <div className={styles.copy}>
        <p className={styles.line}>
          {autosaveText(autosave, messages, format)}
        </p>
        <p className={styles.line}>
          <strong>{fileText}</strong> {messages.planStatus.durableSave}
        </p>
        {first ? (
          <p className={styles.errors}>
            {messages.planStatus.next} <strong>{nextLabel}</strong> — {nextDetail}{" "}
            {errors.length === 1
              ? messages.planStatus.fieldNeedsAttention
              : messages.planStatus.fieldsNeedAttention(errors.length)}{" "}
            {messages.planStatus.beforeExport}
          </p>
        ) : null}
      </div>
      <div className={styles.actions}>
        <Button
          small
          variant="primary"
          onClick={onExport}
          disabled={exportDisabled}
        >
          {messages.planStatus.downloadCopy}
        </Button>
      </div>
    </div>
  );
}
