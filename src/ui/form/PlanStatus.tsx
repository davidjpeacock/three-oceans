import type { ValidationProblem } from "../../schema/scenario";
import { Button } from "../app/Button";
import type { AutosaveState, LastFileState } from "../app/planStatus";
import { formatTimestamp } from "../format";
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

function autosaveText(autosave: AutosaveState): string {
  switch (autosave.status) {
    case "idle":
      return "Not autosaved yet.";
    case "pending":
      return "Saving in this browser…";
    case "saved":
      return sentence(
        `Autosaved in this browser ${formatTimestamp(autosave.at)}`,
      );
    case "error":
      return `Autosave is unavailable: ${autosave.message}`;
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
  const first = errors[0];
  const nextLabel = first ? fieldLabel(first.path, draft) : "";
  let nextDetail = first?.message ?? "";
  if (first && nextDetail.startsWith(`${nextLabel}: `)) {
    nextDetail = nextDetail.slice(nextLabel.length + 2);
  }

  const fileText = lastFile
    ? sentence(
        `${
          lastFile.action === "exported"
            ? "Last saved to file"
            : "Loaded from file"
        } ${formatTimestamp(lastFile.at)}`,
      )
    : "Not saved to a file yet.";

  return (
    <div className={styles.status} role="status" aria-live="polite">
      <div className={styles.copy}>
        <p className={styles.line}>{autosaveText(autosave)}</p>
        <p className={styles.line}>
          <strong>{fileText}</strong> The file is the durable save; browser
          storage is only scratch space.
        </p>
        {first ? (
          <p className={styles.errors}>
            Next: <strong>{nextLabel}</strong> — {nextDetail}{" "}
            {errors.length === 1
              ? "This field needs attention"
              : `${errors.length} fields need attention`}{" "}
            before this plan can be exported.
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
          Download a copy
        </Button>
      </div>
    </div>
  );
}
