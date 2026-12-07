import { useEffect, useRef, type ReactNode } from "react";

import { AppShell } from "../app/AppShell";
import { Button } from "../app/Button";
import { useMessages } from "../i18n/context";

import styles from "./AboutView.module.css";

type AboutViewProps = {
  readonly primaryNav?: ReactNode;
  readonly onHome?: () => void;
  readonly onBack: () => void;
};

/**
 * The public model scope, rendered as an ordinary app screen so it follows the
 * active locale like every other view. The financial rules stay canonical in
 * `doc/METHODOLOGY.md` and `doc/USER_GUIDE.md`; this screen is the product copy.
 */
export function AboutView({ primaryNav, onHome, onBack }: AboutViewProps) {
  const messages = useMessages();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <AppShell skipHref="#about-title" primaryNav={primaryNav} onHome={onHome}>
      <article className={styles.article} aria-labelledby="about-title">
        <div className={`${styles.backBar} screen-only`}>
          <Button small variant="quiet" onClick={onBack}>
            {messages.about.back}
          </Button>
        </div>

        <header className={styles.intro}>
          <h1
            ref={headingRef}
            id="about-title"
            className={styles.title}
            tabIndex={-1}
          >
            {messages.about.title}
          </h1>
          <p className={styles.summary}>{messages.about.summary}</p>
          {messages.about.intro.map((paragraph) => (
            <p key={paragraph} className={styles.paragraph}>
              {paragraph}
            </p>
          ))}
        </header>

        <section className={styles.section} aria-labelledby="about-scope">
          <h2 id="about-scope" className={styles.heading}>
            {messages.about.scopeHeading}
          </h2>
          <ul className={styles.list}>
            {messages.about.scope.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </section>

        <section className={styles.section} aria-labelledby="about-glossary">
          <h2 id="about-glossary" className={styles.heading}>
            {messages.about.glossaryHeading}
          </h2>
          <dl className={styles.glossary}>
            {messages.about.glossary.map((entry) => (
              <div key={entry.term} className={styles.term}>
                <dt>{entry.term}</dt>
                <dd>{entry.definition}</dd>
              </div>
            ))}
          </dl>
        </section>
      </article>
    </AppShell>
  );
}
