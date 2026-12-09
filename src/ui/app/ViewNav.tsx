import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { householdProvince, primaryPerson } from "../../model/household";
import type { SampleScenario } from "../../schema/samples";
import { useMessages } from "../i18n/context";
import { sampleText } from "../i18n/samples";
import { isDebtOnlyScenario } from "../results/buildView";
import type { AppView } from "./view";
import styles from "./ViewNav.module.css";

type ViewNavProps = {
  readonly view: AppView;
  readonly hasDraft: boolean;
  readonly draftNeedsAttention: boolean;
  readonly activeSampleId: string | null;
  readonly canShowResults: boolean;
  readonly samples: readonly SampleScenario[];
  readonly savedPlanName?: string | undefined;
  readonly savedPlanTagline?: string | undefined;
  readonly onShowGallery: () => void;
  readonly onBackToResults: () => void;
  readonly onEditPlan: () => void;
  readonly onShowSample: (sample: SampleScenario) => void;
  readonly onShowSavedPlan: () => void;
  readonly onStartNew: () => void;
};

export function ViewNav({
  view,
  hasDraft,
  draftNeedsAttention,
  activeSampleId,
  canShowResults,
  samples,
  savedPlanName,
  savedPlanTagline,
  onShowGallery,
  onBackToResults,
  onEditPlan,
  onShowSample,
  onShowSavedPlan,
  onStartNew,
}: ViewNavProps) {
  const messages = useMessages();
  const [menuOpen, setMenuOpen] = useState(false);
  const [panelLeft, setPanelLeft] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (!menuOpen) return;

    const button = menuButtonRef.current;
    const header = button?.closest("header");
    if (!button || !header) return;

    const update = () => {
      const buttonRect = button.getBoundingClientRect();
      const headerRect = header.getBoundingClientRect();
      const panelWidth = Math.min(320, window.innerWidth - 32);
      const left = Math.min(
        Math.max(16, buttonRect.left),
        window.innerWidth - 16 - panelWidth,
      );
      setPanelLeft(left - headerRect.left - header.clientLeft);
    };

    update();
    window.addEventListener("resize", update);
    const observer =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(update)
        : null;
    observer?.observe(header);
    return () => {
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current?.contains(event.target as Node)) return;
      setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  function choose(action: () => void): void {
    setMenuOpen(false);
    action();
  }

  const viewingSample = view === "results" && activeSampleId !== null;
  const canEdit = hasDraft || viewingSample;
  const savedPlanActive =
    view === "results" && !viewingSample && !draftNeedsAttention;
  const editMeta = draftNeedsAttention
    ? messages.nav.fixOutstanding
    : viewingSample
      ? messages.app.customizeSample
      : undefined;

  return (
    <nav className={styles.nav} aria-label={messages.nav.planViews}>
      <div ref={menuRef} className={styles.menu}>
        <button
          ref={menuButtonRef}
          type="button"
          className={styles.menuSummary}
          aria-expanded={menuOpen}
          aria-controls="plans-menu"
          aria-label={messages.nav.plans}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {messages.nav.plans}
          <span className={styles.chevron} aria-hidden="true">
            ▾
          </span>
        </button>
        {menuOpen ? (
          <div
            id="plans-menu"
            className={styles.menuPanel}
            style={panelLeft === null ? undefined : { left: panelLeft }}
          >
            <button
              type="button"
              className={styles.menuItem}
              onClick={() => choose(onStartNew)}
            >
              <span className={styles.menuItemTitle}>
                {messages.nav.newPlan}
              </span>
              <span className={styles.menuItemMeta}>
                {messages.nav.newPlanMeta}
              </span>
            </button>

            {canEdit ? (
              <button
                type="button"
                className={styles.menuItem}
                aria-current={view === "editor" ? "page" : undefined}
                onClick={() => choose(onEditPlan)}
              >
                <span className={styles.menuItemTitle}>
                  {messages.app.editPlan}
                  {view === "editor" ? (
                    <span className={styles.check} aria-hidden="true">
                      ✓
                    </span>
                  ) : null}
                </span>
                {editMeta ? (
                  <span className={styles.menuItemMeta}>{editMeta}</span>
                ) : null}
              </button>
            ) : null}

            {hasDraft && !draftNeedsAttention ? (
              <button
                type="button"
                className={styles.menuItem}
                aria-current={savedPlanActive ? "page" : undefined}
                onClick={() => choose(onShowSavedPlan)}
              >
                <span className={styles.menuItemTitle}>
                  {savedPlanName || messages.nav.yourSavedPlan}
                  {savedPlanActive ? (
                    <span className={styles.check} aria-hidden="true">
                      ✓
                    </span>
                  ) : null}
                </span>
                <span className={styles.menuItemMeta}>
                  {savedPlanName
                    ? savedPlanTagline || messages.nav.autosavedBrowser
                    : messages.nav.autosavedBrowser}
                </span>
              </button>
            ) : null}

            <div className={styles.divider} />

            <p className={styles.menuHeading}>
              {messages.nav.sampleScenarios}
            </p>
            <ul className={styles.menuList}>
              {samples.map((sample) => {
                const active = activeSampleId === sample.id;
                return (
                  <li key={sample.id}>
                    <button
                      type="button"
                      className={styles.menuItem}
                      aria-current={active ? "page" : undefined}
                      onClick={() => choose(() => onShowSample(sample))}
                    >
                      <span className={styles.menuItemTitle}>
                        {sampleText(sample, messages).name}
                        {active ? (
                          <span className={styles.check} aria-hidden="true">
                            ✓
                          </span>
                        ) : null}
                      </span>
                      <span className={styles.menuItemMeta}>
                        {householdProvince(sample.scenario)} ·{" "}
                        {isDebtOnlyScenario(sample.scenario)
                          ? messages.nav.debtPayoff
                          : messages.nav.retirementAt(
                              primaryPerson(sample.scenario).planStartAge,
                            )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              className={styles.menuItem}
              onClick={() => choose(onShowGallery)}
            >
              <span className={styles.menuItemTitle}>
                {messages.nav.browseAll}
              </span>
              <span className={styles.menuItemMeta}>
                {messages.nav.browseMeta}
              </span>
            </button>
          </div>
        ) : null}
      </div>

      {view === "gallery" && canShowResults ? (
        <button
          type="button"
          className={styles.navAction}
          onClick={onBackToResults}
        >
          {messages.nav.backToResults}
        </button>
      ) : null}
    </nav>
  );
}
