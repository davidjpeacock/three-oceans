import { useEffect, useRef, useState } from "react";

import type { SampleScenario } from "../../schema/samples";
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
  onShowGallery,
  onBackToResults,
  onEditPlan,
  onShowSample,
  onShowSavedPlan,
  onStartNew,
}: ViewNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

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

  const savedPlanActive =
    view === "results" && activeSampleId === null && !draftNeedsAttention;

  return (
    <nav className={styles.nav} aria-label="Plan views">
      <div
        ref={menuRef}
        className={styles.menu}
        data-active={view === "gallery" ? "true" : undefined}
      >
        <button
          ref={menuButtonRef}
          type="button"
          className={styles.menuSummary}
          aria-expanded={menuOpen}
          aria-controls={menuOpen ? "samples-menu" : undefined}
          aria-label="Samples"
          onClick={() => setMenuOpen((open) => !open)}
        >
          Samples
          <span className={styles.chevron} aria-hidden="true">
            ▾
          </span>
        </button>
        {menuOpen ? (
          <div id="samples-menu" className={styles.menuPanel}>
            {hasDraft ? (
              <>
                {draftNeedsAttention ? (
                  <button
                    type="button"
                    className={styles.menuItem}
                    onClick={() => choose(onEditPlan)}
                  >
                    <span className={styles.menuItemTitle}>
                      Your draft needs attention
                    </span>
                    <span className={styles.menuItemMeta}>
                      Fix the outstanding fields
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.menuItem}
                    aria-current={savedPlanActive ? "page" : undefined}
                    onClick={() => choose(onShowSavedPlan)}
                  >
                    <span className={styles.menuItemTitle}>
                      Your saved plan
                      {savedPlanActive ? (
                        <span className={styles.check} aria-hidden="true">
                          ✓
                        </span>
                      ) : null}
                    </span>
                    <span className={styles.menuItemMeta}>
                      Autosaved in this browser
                    </span>
                  </button>
                )}
                <div className={styles.divider} />
              </>
            ) : null}

            <p className={styles.menuHeading}>Sample scenarios</p>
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
                        {sample.name}
                        {active ? (
                          <span className={styles.check} aria-hidden="true">
                            ✓
                          </span>
                        ) : null}
                      </span>
                      <span className={styles.menuItemMeta}>
                        {sample.scenario.you.province} ·{" "}
                        {isDebtOnlyScenario(sample.scenario)
                          ? "debt payoff"
                          : `retirement at ${sample.scenario.you.planStartAge}`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div className={styles.divider} />
            <button
              type="button"
              className={styles.menuItem}
              onClick={() => choose(onShowGallery)}
            >
              <span className={styles.menuItemTitle}>Browse all samples</span>
              <span className={styles.menuItemMeta}>
                Compare starting points and continue a saved draft
              </span>
            </button>
            <button
              type="button"
              className={`${styles.menuItem} ${styles.mobileOnly}`}
              onClick={() => choose(onStartNew)}
            >
              <span className={styles.menuItemTitle}>Start a new plan</span>
              <span className={styles.menuItemMeta}>
                Begin with your own birthdate and province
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
          Back to results
        </button>
      ) : null}
      <button type="button" className={styles.newPlan} onClick={onStartNew}>
        New plan
      </button>
    </nav>
  );
}
