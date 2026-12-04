import type { ReactNode } from "react";

import styles from "./Badge.module.css";

type BadgeTone = "sample" | "saved";

export function Badge({
  tone = "sample",
  children,
}: {
  readonly tone?: BadgeTone;
  readonly children: ReactNode;
}) {
  return <span className={`${styles.badge} ${styles[tone]}`}>{children}</span>;
}
