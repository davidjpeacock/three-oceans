import { useEffect, useState } from "react";

import styles from "./FontLab.module.css";

export type FontLabId =
  | "system"
  | "inter"
  | "manrope"
  | "source"
  | "newsreader"
  | "plex"
  | "fraunces";

type FontOption = {
  readonly id: FontLabId;
  readonly label: string;
  readonly description: string;
};

const OPTIONS: readonly FontOption[] = [
  {
    id: "system",
    label: "System",
    description: "Current system stack",
  },
  {
    id: "inter",
    label: "Inter",
    description: "Neutral all-sans",
  },
  {
    id: "manrope",
    label: "Manrope",
    description: "Geometric all-sans",
  },
  {
    id: "source",
    label: "Source Serif 4 + Source Sans 3",
    description: "Professional editorial",
  },
  {
    id: "newsreader",
    label: "Newsreader + Inter",
    description: "Modern editorial",
  },
  {
    id: "plex",
    label: "IBM Plex Serif + IBM Plex Sans",
    description: "Institutional",
  },
  {
    id: "fraunces",
    label: "Fraunces + Inter",
    description: "Distinctive and warm",
  },
];

function isFontLabId(value: string | null): value is FontLabId {
  return OPTIONS.some((option) => option.id === value);
}

function isEnabled(): boolean {
  if (typeof window === "undefined") return false;
  const params = new URLSearchParams(window.location.search);
  return params.has("fonts") || params.has("font");
}

function initialFont(): FontLabId {
  if (typeof window === "undefined") return "inter";
  const value = new URLSearchParams(window.location.search).get("font");
  return isFontLabId(value) ? value : "inter";
}

/**
 * Temporary type-review control. It is only mounted when the URL carries
 * `?fonts=1` or `?font=<id>` and is removed once a pairing is chosen.
 */
export function FontLab() {
  const [enabled] = useState(isEnabled);
  const [selected, setSelected] = useState<FontLabId>(initialFont);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    if (!enabled) return;
    if (selected === "system") {
      delete document.documentElement.dataset["font"];
    } else {
      document.documentElement.dataset["font"] = selected;
    }
  }, [enabled, selected]);

  useEffect(() => {
    if (!enabled) return;
    return () => {
      delete document.documentElement.dataset["font"];
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <aside
      className={`${styles.lab} screen-only`}
      aria-label="Temporary type review"
    >
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls="font-lab-panel"
        onClick={() => setOpen((current) => !current)}
      >
        Type
      </button>

      {open ? (
        <div id="font-lab-panel" className={styles.panel}>
          <header className={styles.header}>
            <div>
              <p className={styles.eyebrow}>Temporary</p>
              <h2>Type review</h2>
            </div>
            <button
              type="button"
              className={styles.close}
              aria-label="Close type review"
              onClick={() => setOpen(false)}
            >
              ×
            </button>
          </header>
          <p className={styles.note}>
            Self-hosted open-source candidates. This control is removed once a
            pairing is chosen.
          </p>
          <fieldset className={styles.options}>
            <legend className={styles.legend}>Type pairing</legend>
            {OPTIONS.map((option) => (
              <label
                key={option.id}
                className={styles.option}
                data-selected={selected === option.id ? "true" : undefined}
              >
                <input
                  type="radio"
                  name="font-lab"
                  value={option.id}
                  checked={selected === option.id}
                  onChange={() => setSelected(option.id)}
                />
                <span className={styles.optionCopy}>
                  <span className={styles.optionLabel}>{option.label}</span>
                  <span className={styles.optionDescription}>
                    {option.description}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        </div>
      ) : null}
    </aside>
  );
}
