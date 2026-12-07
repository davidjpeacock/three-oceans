import { isLocale, type Locale } from "./locale";

export const LOCALE_STORAGE_KEY = "three-oceans.locale.v1";

function browserStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readStoredLocale(
  storage: Storage | null = browserStorage(),
): Locale | null {
  if (!storage) return null;
  try {
    const value = storage.getItem(LOCALE_STORAGE_KEY);
    return isLocale(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeStoredLocale(
  locale: Locale,
  storage: Storage | null = browserStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // A failed preference write only costs persistence, not the switch.
  }
}
