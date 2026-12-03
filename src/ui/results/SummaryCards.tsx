import type { ScenarioView } from "./buildView";
import { formatMoney, formatYearMonth } from "../format";
import styles from "./SummaryCards.module.css";

type Card = {
  readonly label: string;
  readonly value: string;
  readonly sub?: string;
  readonly tone?: "default" | "debt" | "accent";
};

function buildCards(view: ScenarioView): Card[] {
  const cards: Card[] = [];
  const { summary, markers } = view.timeline;

  if (summary.debtFree) {
    cards.push({
      label: "Debt-free",
      value: formatYearMonth(summary.debtFree.period),
      sub: `Age ${summary.debtFree.age}`,
      tone: "debt",
    });
  }

  if (view.hasDrawdown) {
    cards.push({
      label: "Portfolio at retirement",
      value: formatMoney(summary.retirementBalance),
      sub: `At age ${view.scenario.you.planStartAge}`,
    });

    if (summary.firstDrawdownProjectedIncome !== null) {
      const projected = summary.firstDrawdownProjectedIncome;
      const target = summary.firstDrawdownTargetIncome;
      let sub = "No after-tax target set";
      if (target !== null && target > 0) {
        sub =
          projected + 0.5 >= target
            ? "Target met"
            : `Shortfall ${formatMoney(target - projected)} · target ${formatMoney(target)}`;
      }
      cards.push({
        label: "First-year income",
        value: formatMoney(projected),
        sub,
        tone: "accent",
      });
    }
  } else {
    const lastRow = view.timeline.rows[view.timeline.rows.length - 1];
    const lastYear = Number(
      lastRow?.values["timeline.year"] ?? markers.planEnd.year,
    );
    cards.push({
      label: "Projected balance",
      value: formatMoney(view.lastBalance),
      sub: `At ${lastYear}`,
    });
  }

  cards.push({
    label: "Plan horizon",
    value: `Age ${view.scenario.you.planStartAge} → ${view.scenario.you.planEndAge}`,
    sub: view.hasDrawdown
      ? "Monthly while accumulating, annual in retirement"
      : "Accumulation projection",
  });

  return cards;
}

export function SummaryCards({ view }: { readonly view: ScenarioView }) {
  const cards = buildCards(view);

  return (
    <section className={styles.summary} aria-label="Plan summary">
      {cards.map((card) => (
        <article
          key={card.label}
          className={styles.card}
          data-tone={card.tone ?? "default"}
        >
          <p className={styles.label}>{card.label}</p>
          <p className={styles.value}>{card.value}</p>
          {card.sub ? <p className={styles.sub}>{card.sub}</p> : null}
        </article>
      ))}
    </section>
  );
}
