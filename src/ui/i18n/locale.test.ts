import { describe, expect, it } from "vitest";

import { isLocale, resolveLocale } from "./locale";

describe("locale resolution", () => {
  it("accepts the supported locales only", () => {
    expect(isLocale("en-CA")).toBe(true);
    expect(isLocale("fr-CA")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale(null)).toBe(false);
  });

  it("prefers French when the browser lists a French tag", () => {
    expect(resolveLocale(["en-US", "fr-CA", "en"])).toBe("fr-CA");
    expect(resolveLocale(["fr"])).toBe("fr-CA");
  });

  it("falls back to English for other languages and an empty list", () => {
    expect(resolveLocale(["es-MX", "en-US"])).toBe("en-CA");
    expect(resolveLocale([])).toBe("en-CA");
    expect(resolveLocale(undefined)).toBe("en-CA");
  });
});
