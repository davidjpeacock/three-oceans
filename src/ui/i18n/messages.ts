import { en } from "./messages.en";
import type { Locale } from "./locale";

export type Messages = typeof en;

/**
 * French copy lands with the locale feature. Until then both locales resolve
 * to the English catalogue so the provider can be introduced without changing
 * any visible text.
 */
const CATALOGUES: Readonly<Record<Locale, Messages>> = {
  "en-CA": en,
  "fr-CA": en,
};

export function messagesFor(locale: Locale): Messages {
  return CATALOGUES[locale];
}

export { en };
