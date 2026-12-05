import { ENGINE_VERSION } from "../../model/version";

import styles from "./SiteFooter.module.css";

export type SiteFooterProps = {
  /** Site base path, normally `import.meta.env.BASE_URL`. */
  readonly baseUrl?: string;
  /** Public source repository or archive. Omitted until one is published. */
  readonly sourceUrl?: string;
  /** App version shown beside the engine version. */
  readonly version?: string;
};

function withBase(baseUrl: string, path: string): string {
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  return `${base}${path.replace(/^\/+/, "")}`;
}

/**
 * The single site footer. It is rendered once per view from `AppShell` so the
 * legal links, version, and copyright cannot drift between surfaces.
 */
export function SiteFooter({
  baseUrl = import.meta.env.BASE_URL,
  sourceUrl,
  version = ENGINE_VERSION,
}: SiteFooterProps = {}) {
  const legal = (page: string) => withBase(baseUrl, `legal/${page}`);

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p className={styles.disclaimer}>
          Educational modelling only. Not financial, tax, or legal advice.{" "}
          <a href={legal("disclaimer.html")}>Read the full disclaimer</a>.
        </p>

        <nav className={styles.legalNav} aria-label="Legal">
          <a href={legal("license.html")}>License</a>
          <a href={legal("third-party-notices.html")}>Third-party notices</a>
          {sourceUrl ? (
            <a href={sourceUrl} rel="noreferrer">
              Source code
            </a>
          ) : null}
        </nav>

        <p className={styles.meta}>
          Three Oceans v{version} · engine {ENGINE_VERSION} · © 2026 David
          Peacock and Melanie Burns · GPL-3.0-only
        </p>
      </div>
    </footer>
  );
}
