import { useRef } from "react";

import { Button } from "./Button";

type FileActionsProps = {
  readonly onExport: () => void;
  readonly onImport: (file: File) => void;
  readonly exportDisabled?: boolean;
  readonly exportHint?: string | undefined;
};

export function FileActions({
  onExport,
  onImport,
  exportDisabled = false,
  exportHint,
}: FileActionsProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <Button
        small
        variant="primary"
        onClick={onExport}
        disabled={exportDisabled}
        title={exportHint}
      >
        Download JSON
      </Button>
      <Button small onClick={() => inputRef.current?.click()}>
        Import JSON
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        className="visually-hidden"
        aria-label="Import a Three Oceans JSON file"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = "";
          if (file) onImport(file);
        }}
      />
    </>
  );
}
