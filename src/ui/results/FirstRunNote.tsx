import { Button } from "../app/Button";
import styles from "./FirstRunNote.module.css";

type FirstRunNoteProps = {
  readonly aboutHref: string;
  readonly onDismiss: () => void;
};

/**
 * A quiet first-visit caption, not an onboarding gate. The sample statement
 * above remains visible after this note is dismissed.
 */
export function FirstRunNote({ aboutHref, onDismiss }: FirstRunNoteProps) {
  return (
    <section className={styles.note} aria-labelledby="first-run-note">
      <p id="first-run-note" className={styles.copy}>
        New here? Three Oceans is a Canadian retirement and debt model;
        everything runs in your browser.{" "}
        <a href={aboutHref}>What the model does</a>
      </p>
      <Button
        small
        variant="quiet"
        aria-label="Dismiss introduction"
        onClick={onDismiss}
      >
        Dismiss
      </Button>
    </section>
  );
}
