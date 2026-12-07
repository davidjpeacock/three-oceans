export const LOCALES = ["en-CA", "fr-CA"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en-CA";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && LOCALES.includes(value as Locale);
}

/**
 * Resolve the first visit from the browser's ordered language list. French
 * wins for any `fr` tag; everything else starts in English.
 */
export function resolveLocale(
  languages: readonly string[] | undefined,
): Locale {
  for (const tag of languages ?? []) {
    if (tag.toLowerCase().startsWith("fr")) return "fr-CA";
  }
  return DEFAULT_LOCALE;
}

export function htmlLanguage(locale: Locale): string {
  return locale;
}
