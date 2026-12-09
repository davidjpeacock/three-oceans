import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import { useMessages } from "../i18n/context";
import { Button } from "./Button";
import { LanguageSwitch } from "./LanguageSwitch";
import { SiteFooter } from "./SiteFooter";
import { useMediaQuery } from "./useMediaQuery";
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
  readonly onOpenAbout?: (() => void) | undefined;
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
  skipLabel,
  onHome,
  onOpenAbout,
  children,
}: AppShellProps) {
  const messages = useMessages();
  const mobile = useMediaQuery("(max-width: 900px)");
  const [hidden, setHidden] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [topbarHeight, setTopbarHeight] = useState(0);
  const topbarRef = useRef<HTMLElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const topbar = topbarRef.current;
    if (!topbar) {
      setTopbarHeight(0);
      return;
    }

    const measure = () => {
      setTopbarHeight(topbar.getBoundingClientRect().height);
    };
    measure();

    if (typeof ResizeObserver === "function") {
      const observer = new ResizeObserver(measure);
      observer.observe(topbar);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    const topbar = topbarRef.current;
    if (!mobile || !topbar) {
      if (!mobile) {
        const reset = window.requestAnimationFrame(() => setHidden(false));
        return () => window.cancelAnimationFrame(reset);
      }
      return;
    }

    let lastY = window.scrollY;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const pinned =
        moreOpen ||
        topbar.contains(document.activeElement) ||
        Boolean(topbar.querySelector('[aria-expanded="true"]'));

      if (pinned || y <= 48) {
        setHidden(false);
        lastY = y;
        return;
      }

      const delta = y - lastY;
      if (delta > 6) setHidden(true);
      else if (delta < -6) setHidden(false);
      lastY = y;
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const onFocusIn = () => setHidden(false);

    window.addEventListener("scroll", onScroll, { passive: true });
    topbar.addEventListener("focusin", onFocusIn);
    return () => {
      window.removeEventListener("scroll", onScroll);
      topbar.removeEventListener("focusin", onFocusIn);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [mobile, moreOpen]);

  useEffect(() => {
    if (!moreOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (actionsRef.current?.contains(event.target as Node)) return;
      setMoreOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMoreOpen(false);
      moreButtonRef.current?.focus();
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [moreOpen]);

  function openAboutFromMore(): void {
    setMoreOpen(false);
    moreButtonRef.current?.focus();
    onOpenAbout?.();
  }

  return (
    <div className={styles.app} id="top">
      <nav className="screen-only" aria-label={messages.shell.skipLinks}>
        <a className={styles.skip} href={skipHref}>
          {skipLabel ?? messages.shell.skipToContent}
        </a>
      </nav>

      <header
        ref={topbarRef}
        className={`${styles.topbar} screen-only`}
        data-hidden={hidden ? "true" : undefined}
      >
        <a
          className={styles.brand}
          href="#top"
          aria-label={messages.shell.brandLabel}
          onClick={(event) => {
            if (!onHome) return;
            event.preventDefault();
            onHome();
          }}
        >
          <Wordmark />
          <span className={styles.brandName}>Three Oceans</span>
        </a>
        <span className={styles.brandTagline}>
          {messages.shell.brandTagline}
        </span>

        {primaryNav || onOpenAbout ? (
          <div className={`${styles.primaryNavSlot} screen-only`}>
            {primaryNav}
            {onOpenAbout ? (
              <button
                type="button"
                className={styles.modelNav}
                aria-haspopup="dialog"
                onClick={onOpenAbout}
              >
                {messages.footer.model}
              </button>
            ) : null}
          </div>
        ) : null}

        <div className={styles.end}>
          {badge ? <div className={styles.badgeSlot}>{badge}</div> : null}
          {actions || onOpenAbout ? (
            <div
              ref={actionsRef}
              className={styles.actionsWrap}
              data-open={moreOpen ? "true" : undefined}
            >
              <button
                ref={moreButtonRef}
                type="button"
                className={styles.moreToggle}
                aria-expanded={moreOpen}
                aria-controls="header-actions"
                onClick={() => setMoreOpen((open) => !open)}
              >
                {messages.shell.more}
                <span className={styles.moreChevron} aria-hidden="true">
                  ▾
                </span>
              </button>
              <div
                id="header-actions"
                className={`${styles.actions} screen-only`}
              >
                {actions}
                {onOpenAbout ? (
                  <div className={styles.moreModel}>
                    <Button
                      small
                      aria-haspopup="dialog"
                      onClick={openAboutFromMore}
                    >
                      {messages.footer.model}
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
          <LanguageSwitch />
        </div>
      </header>

      <main
        className={styles.main}
        id="main-content"
        tabIndex={-1}
        style={
          {
            "--section-nav-top": hidden
              ? "0px"
              : `calc(${topbarHeight}px + 0.5rem)`,
          } as CSSProperties
        }
      >
        {children}
      </main>

      <SiteFooter
        sourceUrl="https://github.com/davidjpeacock/three-oceans"
        onOpenAbout={onOpenAbout}
      />
    </div>
  );
}
