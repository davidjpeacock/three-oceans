import type { Locale } from "./locale";
import { en, type Messages } from "./messages.en";
import { fr } from "./messages.fr";

export type { Messages, SampleCopy } from "./messages.en";

const CATALOGUES: Readonly<Record<Locale, Messages>> = {
  "en-CA": en,
  "fr-CA": fr,
};

export function messagesFor(locale: Locale): Messages {
  return CATALOGUES[locale];
}

export { en };
