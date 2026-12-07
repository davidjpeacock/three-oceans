import { Button } from "../app/Button";
import { useMessages } from "../i18n/context";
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
  const messages = useMessages();

  return (
    <section className={styles.note} aria-labelledby="first-run-note">
      <p id="first-run-note" className={styles.copy}>
        {messages.firstRun.intro}{" "}
        <a href={aboutHref}>{messages.footer.model}</a>
      </p>
      <Button
        small
        variant="quiet"
        aria-label={messages.firstRun.dismissAria}
        onClick={onDismiss}
      >
        {messages.firstRun.dismiss}
      </Button>
    </section>
  );
}
