import { Button } from "../app/Button";
import type { AutosaveState, LastFileState } from "../app/planStatus";
import { formatTimestamp } from "../format";
import styles from "./PlanStatus.module.css";

type PlanStatusProps = {
  readonly autosave: AutosaveState;
  readonly lastFile: LastFileState;
  readonly errorCount: number;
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
  errorCount,
  exportDisabled,
  onExport,
}: PlanStatusProps) {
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
        {errorCount > 0 ? (
          <p className={styles.errors}>
            {errorCount} {errorCount === 1 ? "field needs" : "fields need"}{" "}
            attention before this plan can be exported.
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
