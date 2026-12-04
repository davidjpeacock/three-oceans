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
}: {
  readonly items: readonly SectionNavItem[];
  readonly label: string;
  readonly screenOnly?: boolean;
}) {
  return (
    <nav
      className={[styles.nav, screenOnly ? "screen-only" : ""]
        .filter(Boolean)
        .join(" ")}
      aria-label={label}
    >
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
  );
}
