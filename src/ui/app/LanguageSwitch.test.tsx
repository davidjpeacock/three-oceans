import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";

import { I18nProvider } from "../i18n/provider";
import type { Locale } from "../i18n/locale";
import { LanguageSwitch } from "./LanguageSwitch";

function Harness() {
  const [locale, setLocale] = useState<Locale>("en-CA");
  return (
    <I18nProvider locale={locale} onLocaleChange={setLocale}>
      <LanguageSwitch />
    </I18nProvider>
  );
}

describe("LanguageSwitch", () => {
  it("switches the locale and announces the change", () => {
    render(<Harness />);

    const french = screen.getByRole("button", { name: "Français" });
    expect(french).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(french);

    expect(french).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("status"),
    ).toHaveTextContent("Language changed to Français.");
  });

  it("does not announce when the active locale is chosen again", () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole("button", { name: "English" }));

    expect(screen.getByRole("status")).toHaveTextContent("");
  });
});
