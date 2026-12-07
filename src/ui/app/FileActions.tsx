import { useRef } from "react";

import { useMessages } from "../i18n/context";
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
  const messages = useMessages();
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
        {messages.files.downloadJson}
      </Button>
      <Button small onClick={() => inputRef.current?.click()}>
        {messages.files.importJson}
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        className="visually-hidden"
        aria-label={messages.files.importAria}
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
