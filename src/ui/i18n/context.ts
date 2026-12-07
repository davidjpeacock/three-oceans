import { createContext, useContext } from "react";

import type { Formatters } from "../format";
import type { Locale } from "./locale";
import type { Messages } from "./messages";

export type I18nValue = {
  readonly locale: Locale;
  readonly messages: Messages;
  readonly format: Formatters;
  readonly setLocale: (locale: Locale) => void;
};

export const I18nContext = createContext<I18nValue | null>(null);

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) {
    throw new Error("useI18n must be used inside I18nProvider.");
  }
  return value;
}

export function useMessages(): Messages {
  return useI18n().messages;
}

export function useFormatters(): Formatters {
  return useI18n().format;
}

export function useLocale(): Locale {
  return useI18n().locale;
}
