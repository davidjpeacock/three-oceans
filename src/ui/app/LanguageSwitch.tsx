import { useState } from "react";

import { useMediaQuery } from "./useMediaQuery";

import { useI18n } from "../i18n/context";
import type { Locale } from "../i18n/locale";
import { messagesFor } from "../i18n/messages";
import styles from "./LanguageSwitch.module.css";

/**
 * A two-option language control. On the narrowest screens it collapses to one
 * button that switches to the other language. The change is announced through
 * a live region so screen-reader users hear it without losing their place.
 */
export function LanguageSwitch() {
  const { locale, messages, setLocale } = useI18n();
  const compact = useMediaQuery("(max-width: 359px)");
  const [announcement, setAnnouncement] = useState("");
  const target: Locale = locale === "en-CA" ? "fr-CA" : "en-CA";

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
      {compact ? (
        <button
          type="button"
          className={styles.option}
          aria-label={
            target === "fr-CA"
              ? messages.language.switchToFrench
              : messages.language.switchToEnglish
          }
          onClick={() => choose(target)}
        >
          {target === "fr-CA" ? "FR" : "EN"}
        </button>
      ) : (
        <>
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
        </>
      )}
      <span className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}
