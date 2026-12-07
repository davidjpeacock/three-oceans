import type { ReactNode } from "react";

import styles from "./SectionNav.module.css";

export type SectionNavItem = {
  readonly href: string;
  readonly label: string;
  readonly count?: string | undefined;
  readonly onClick?: () => void;
};

export function SectionNav({
  items,
  label,
  screenOnly = false,
  actions,
}: {
  readonly items: readonly SectionNavItem[];
  readonly label: string;
  readonly screenOnly?: boolean;
  readonly actions?: ReactNode;
}) {
  return (
    <div
      className={[styles.bar, screenOnly ? "screen-only" : ""]
        .filter(Boolean)
        .join(" ")}
    >
      <nav className={styles.nav} aria-label={label}>
        <ul>
          {items.map((item) => (
            <li key={item.href}>
              <a href={item.href} onClick={item.onClick}>
                {item.label}
                {item.count ? (
                  <span className={styles.count}>{item.count}</span>
                ) : null}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </div>
  );
}
