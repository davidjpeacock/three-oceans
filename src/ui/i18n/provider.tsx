import { useMemo, type ReactNode } from "react";

import { formattersFor } from "../format";
import { I18nContext, type I18nValue } from "./context";
import { DEFAULT_LOCALE, type Locale } from "./locale";
import { messagesFor } from "./messages";

export function I18nProvider({
  locale = DEFAULT_LOCALE,
  onLocaleChange,
  children,
}: {
  readonly locale?: Locale | undefined;
  readonly onLocaleChange?: ((locale: Locale) => void) | undefined;
  readonly children: ReactNode;
}) {
  const value = useMemo<I18nValue>(
    () => ({
      locale,
      messages: messagesFor(locale),
      format: formattersFor(locale),
      setLocale: onLocaleChange ?? (() => undefined),
    }),
    [locale, onLocaleChange],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
