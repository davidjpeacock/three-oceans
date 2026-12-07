import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement } from "react";

import { I18nProvider } from "./provider";
import type { Locale } from "./locale";

export function renderWithI18n(
  ui: ReactElement,
  options: RenderOptions & { readonly locale?: Locale | undefined } = {},
) {
  const { locale, ...renderOptions } = options;
  return render(ui, {
    wrapper: ({ children }) => (
      <I18nProvider locale={locale}>{children}</I18nProvider>
    ),
    ...renderOptions,
  });
}
