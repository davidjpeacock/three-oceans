import { useState } from "react";

import { useI18n } from "../i18n/context";
import type { Locale } from "../i18n/locale";
import { messagesFor } from "../i18n/messages";
import styles from "./LanguageSwitch.module.css";

/**
 * A two-option language control. It announces the change through a live region
 * so screen-reader users hear the new language without losing their place.
 */
export function LanguageSwitch() {
  const { locale, messages, setLocale } = useI18n();
  const [announcement, setAnnouncement] = useState("");

  function choose(next: Locale): void {
    if (next === locale) return;
    setLocale(next);
    const nextMessages = messagesFor(next);
    setAnnouncement(
      nextMessages.language.changed(
        next === "fr-CA"
          ? nextMessages.language.french
          : nextMessages.language.english,
      ),
    );
  }

  return (
    <div
      className={styles.switch}
      role="group"
      aria-label={messages.language.label}
    >
      <button
        type="button"
        className={styles.option}
        aria-pressed={locale === "en-CA"}
        aria-label={messages.language.english}
        onClick={() => choose("en-CA")}
      >
        EN
      </button>
      <button
        type="button"
        className={styles.option}
        aria-pressed={locale === "fr-CA"}
        aria-label={messages.language.french}
        onClick={() => choose("fr-CA")}
      >
        FR
      </button>
      <span className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}
