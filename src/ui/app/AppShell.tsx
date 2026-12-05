import type { ReactNode } from "react";

import { SiteFooter } from "./SiteFooter";
import styles from "./AppShell.module.css";

export type AppNavItem = {
  readonly href: string;
  readonly label: string;
};

type AppShellProps = {
  readonly primaryNav?: ReactNode;
  readonly badge?: ReactNode;
  readonly actions?: ReactNode;
  readonly skipHref?: string;
  readonly skipLabel?: string;
  readonly onHome?: (() => void) | undefined;
  readonly children: ReactNode;
};

export function Wordmark() {
  return (
    <svg
      className={styles.mark}
      viewBox="0 0 36 36"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M4 22c4.2-5.4 8.4-5.4 12.6 0s8.4 5.4 12.6 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M4 15c4.2-5.4 8.4-5.4 12.6 0s8.4 5.4 12.6 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.62"
      />
      <path
        d="M4 8c4.2-5.4 8.4-5.4 12.6 0s8.4 5.4 12.6 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.3"
      />
    </svg>
  );
}

export function AppShell({
  primaryNav,
  badge,
  actions,
  skipHref = "#main-content",
  skipLabel = "Skip to content",
  onHome,
  children,
}: AppShellProps) {
  return (
    <div className={styles.app} id="top">
      <nav className="screen-only" aria-label="Skip links">
        <a className={styles.skip} href={skipHref}>
          {skipLabel}
        </a>
      </nav>

      <header className={`${styles.topbar} screen-only`}>
        <a
          className={styles.brand}
          href="#top"
          aria-label="Three Oceans — Canadian Retirement & Debt Wayfinder"
          onClick={(event) => {
            if (!onHome) return;
            event.preventDefault();
            onHome();
          }}
        >
          <Wordmark />
          <span className={styles.brandCopy}>
            <span className={styles.brandName}>Three Oceans</span>
            <span className={styles.brandTagline}>
              Canadian Retirement &amp; Debt Wayfinder
            </span>
          </span>
        </a>

        {primaryNav ? (
          <div className={`${styles.primaryNavSlot} screen-only`}>
            {primaryNav}
          </div>
        ) : null}

        <div className={styles.end}>
          {badge ? <div className={styles.badgeSlot}>{badge}</div> : null}
          {actions ? (
            <div className={`${styles.actions} screen-only`}>{actions}</div>
          ) : null}
        </div>
      </header>

      <main className={styles.main} id="main-content" tabIndex={-1}>
        {children}
      </main>

      <SiteFooter sourceUrl="https://github.com/davidjpeacock/three-oceans" />
    </div>
  );
}
