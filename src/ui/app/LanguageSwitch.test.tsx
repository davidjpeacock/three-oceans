import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { I18nProvider } from "../i18n/provider";
import type { Locale } from "../i18n/locale";
import { LanguageSwitch } from "./LanguageSwitch";

const originalMatchMedia = window.matchMedia;

function useNarrowViewport() {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: query.includes("359px"),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

function Harness() {
  const [locale, setLocale] = useState<Locale>("en-CA");
  return (
    <I18nProvider locale={locale} onLocaleChange={setLocale}>
      <LanguageSwitch />
    </I18nProvider>
  );
}

afterEach(() => {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: originalMatchMedia,
  });
});

describe("LanguageSwitch", () => {
  it("switches the locale and announces the change", () => {
    render(<Harness />);

    const french = screen.getByRole("button", { name: "Français" });
    expect(french).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(french);

    expect(french).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("status"),
    ).toHaveTextContent("Langue changée pour Français.");
  });

  it("does not announce when the active locale is chosen again", () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole("button", { name: "English" }));

    expect(screen.getByRole("status")).toHaveTextContent("");
  });
  it("collapses to one swap control on the narrowest screens", () => {
    useNarrowViewport();
    render(<Harness />);

    const swap = screen.getByRole("button", { name: "Switch to French" });
    expect(swap).toHaveTextContent("FR");

    fireEvent.click(swap);

    expect(
      screen.getByRole("button", { name: "Passer à l'anglais" }),
    ).toHaveTextContent("EN");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Langue changée pour Français.",
    );
  });

});
