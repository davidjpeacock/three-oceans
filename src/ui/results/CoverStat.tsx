import { useMessages } from "../i18n/context";
import type { CoverModel } from "./cover";
import styles from "./CoverStat.module.css";

const WIDTH = 240;
const HEIGHT = 40;
const PAD = 2;

function sparklinePaths(values: readonly number[]): {
  line: string;
  area: string;
} | null {
  if (values.length < 2) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * WIDTH;
    const y =
      HEIGHT - PAD - ((value - min) / span) * (HEIGHT - PAD * 2);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  const line = `M${points.join(" L")}`;

  return {
    line,
    area: `${line} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`,
  };
}

export function CoverStat({ cover }: { readonly cover: CoverModel }) {
  const messages = useMessages();
  const sparkline = sparklinePaths(cover.sparkline);

  return (
    <section
      className={styles.cover}
      data-tone={cover.tone}
      aria-label={messages.results.coverAria}
    >
      <dl className={styles.figures}>
        <div className={styles.primary}>
          <dt className={styles.label}>{cover.primary.label}</dt>
          <dd className={styles.dd}>
            <span className={styles.value}>{cover.primary.value}</span>
            <span className={styles.sub}>{cover.primary.sub}</span>
          </dd>
        </div>

        {cover.secondary ? (
          <div className={styles.secondary}>
            <dt className={styles.label}>{cover.secondary.label}</dt>
            <dd className={styles.dd}>
              <span className={styles.secondaryValue}>
                {cover.secondary.value}
              </span>
              <span className={styles.sub}>{cover.secondary.sub}</span>
            </dd>
          </div>
        ) : null}
      </dl>

      {sparkline ? (
        <svg
          className={styles.sparkline}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path className={styles.area} d={sparkline.area} />
          <path
            className={styles.line}
            d={sparkline.line}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      ) : null}
    </section>
  );
}
