import { beforeEach, describe, expect, it } from "vitest";

import {
  LOCALE_STORAGE_KEY,
  readStoredLocale,
  writeStoredLocale,
} from "./preference";

describe("locale preference", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("round-trips a supported locale", () => {
    writeStoredLocale("fr-CA");
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe("fr-CA");
    expect(readStoredLocale()).toBe("fr-CA");
  });

  it("ignores a missing or unsupported stored value", () => {
    expect(readStoredLocale()).toBeNull();
    window.localStorage.setItem(LOCALE_STORAGE_KEY, "de-DE");
    expect(readStoredLocale()).toBeNull();
  });

  it("survives unavailable storage without throwing", () => {
    expect(readStoredLocale(null)).toBeNull();
    expect(() => writeStoredLocale("fr-CA", null)).not.toThrow();
  });
});
