import type { ReactNode } from "react";

import styles from "./Notice.module.css";

type NoticeTone = "info" | "success" | "warning" | "error";

type NoticeProps = {
  readonly tone?: NoticeTone;
  readonly title: string;
  readonly children?: ReactNode;
  readonly actions?: ReactNode;
};

export function Notice({
  tone = "info",
  title,
  children,
  actions,
}: NoticeProps) {
  return (
    <div
      className={`${styles.notice} ${styles[tone]}`}
      role={tone === "error" ? "alert" : "status"}
    >
      <div className={styles.copy}>
        <p className={styles.title}>{title}</p>
        {children ? <div className={styles.body}>{children}</div> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </div>
  );
}
