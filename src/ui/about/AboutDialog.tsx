import { useEffect, useId, useRef } from "react";

import { Button } from "../app/Button";
import { useMessages } from "../i18n/context";

import styles from "./AboutDialog.module.css";

type AboutDialogProps = {
  readonly onClose: () => void;
};

/**
 * The public model scope and glossary, presented as a modal so it can open over
 * any view without losing the plan underneath. It follows the chart-dialog
 * pattern: native modal, Escape and backdrop close, and focus restoration.
 */
export function AboutDialog({ onClose }: AboutDialogProps) {
  const messages = useMessages();
  const titleId = useId();
  const summaryId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    restoreRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      // jsdom does not implement the dialog API.
      dialog.setAttribute("open", "");
    }

    const focusTimer = window.setTimeout(() => {
      closeRef.current?.focus();
    }, 0);

    return () => {
      window.clearTimeout(focusTimer);
      if (typeof dialog.close === "function") {
        if (dialog.open) dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
      restoreRef.current?.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={`${styles.dialog} screen-only`}
      aria-labelledby={titleId}
      aria-describedby={summaryId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className={styles.inner}>
        <header className={styles.header}>
          <div className={styles.headingGroup}>
            <h2 id={titleId} className={styles.title}>
              {messages.about.title}
            </h2>
            <p id={summaryId} className={styles.summary}>
              {messages.about.summary}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            className={styles.close}
            aria-label={messages.about.closeAria}
            onClick={onClose}
          >
            ×
          </button>
        </header>

        <div className={styles.body} tabIndex={0}>
          {messages.about.intro.map((paragraph) => (
            <p key={paragraph} className={styles.paragraph}>
              {paragraph}
            </p>
          ))}

          <section className={styles.section} aria-labelledby="about-models">
            <h3 id="about-models" className={styles.heading}>
              {messages.about.modelsHeading}
            </h3>
            <ul className={styles.list}>
              {messages.about.models.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>

          <section className={styles.section} aria-labelledby="about-scope">
            <h3 id="about-scope" className={styles.heading}>
              {messages.about.scopeHeading}
            </h3>
            <ul className={styles.list}>
              {messages.about.scope.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>

          <section className={styles.section} aria-labelledby="about-glossary">
            <h3 id="about-glossary" className={styles.heading}>
              {messages.about.glossaryHeading}
            </h3>
            <dl className={styles.glossary}>
              {messages.about.glossary.map((entry) => (
                <div key={entry.term} className={styles.term}>
                  <dt>{entry.term}</dt>
                  <dd>{entry.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <div className={styles.footer}>
          <Button onClick={onClose}>{messages.about.close}</Button>
        </div>
      </div>
    </dialog>
  );
}
