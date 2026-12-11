import {
  isDebtOnlyScenario,
  type ScenarioView,
} from "./buildView";
import { primaryPerson } from "../../model/household";
import { monthlyDebtTopUp } from "../../model/income";
import { loanPaymentAmount } from "../../model/loan";
import { monthlyPaymentEquivalent } from "../../model/payments";
import type { Formatters } from "../format";
import { useFormatters, useMessages } from "../i18n/context";
import type { Messages } from "../i18n/messages";
import styles from "./SummaryCards.module.css";

type Card = {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly sub?: string;
  readonly tone?: "default" | "debt" | "accent";
};

function buildCards(
  view: ScenarioView,
  messages: Messages,
  format: Formatters,
): Card[] {
  const copy = messages.summary;
  const cards: Card[] = [];
  const { summary, markers } = view.timeline;
  const capacity = view.capacity;
  const retired = view.timeline.retired;
  const startAge = markers.retirement.age;

  if (summary.debtFree) {
    cards.push({
      id: "debt-free",
      label: messages.cover.debtFree,
      value: format.yearMonth(summary.debtFree.period),
      sub: messages.common.age(summary.debtFree.age),
      tone: "debt",
    });
  }

  if (view.hasDrawdown) {
    cards.push({
      id: "retirement-balance",
      label: retired
        ? messages.cover.portfolioToday
        : messages.cover.portfolioAtRetirement,
      value: format.money(summary.retirementBalance),
      sub: retired
        ? messages.cover.retiredAt(primaryPerson(view.scenario).planStartAge)
        : messages.cover.atAge(primaryPerson(view.scenario).planStartAge),
    });

    if (capacity !== null && !capacity.hasTarget) {
      cards.push({
        id: "sustainable-income",
        label: copy.sustainableIncome,
        value: format.money(capacity.sustainableIncome),
        sub: copy.sustainableIncomeSub(capacity.planEndAge),
        tone: "accent",
      });
    } else if (summary.firstDrawdownProjectedIncome !== null) {
      const projected = summary.firstDrawdownProjectedIncome;
      const target = summary.firstDrawdownTargetIncome;
      let sub = copy.noTarget;
      if (target !== null && target > 0) {
        sub =
          projected + 0.5 >= target
            ? copy.targetMet
            : copy.shortfall(
                format.money(target - projected),
                format.money(target),
              );
      }
      cards.push({
        id: "first-year-income",
        label: copy.firstYearIncome,
        value: format.money(projected),
        sub,
        tone: "accent",
      });
    }
  } else if (isDebtOnlyScenario(view.scenario)) {
    const loans = view.scenario.debts.loans;
    const totalDebt = loans.reduce((sum, loan) => sum + loan.balance, 0);
    const monthlyPayment =
      loans.reduce(
        (sum, loan) =>
          sum +
          monthlyPaymentEquivalent(
            loanPaymentAmount(loan),
            loan.paymentFrequency,
          ),
        0,
      ) + monthlyDebtTopUp(view.scenario.debts);

    cards.push({
      id: "starting-debt",
      label: messages.cover.startingDebt,
      value: format.money(totalDebt),
      sub: messages.cover.loans(loans.length),
      tone: "debt",
    });
    cards.push({
      id: "monthly-payment",
      label: copy.monthlyPayment,
      value: format.money(monthlyPayment),
      sub: copy.minimumsTopUp,
    });
    cards.push({
      id: "strategy",
      label: copy.strategy,
      value: view.scenario.debts.strategy,
      sub: view.scenario.debts.rollover.enabled
        ? copy.rolloverEnabled
        : copy.rolloverOff,
    });

    return cards;
  } else {
    const lastRow = view.timeline.rows[view.timeline.rows.length - 1];
    const lastYear = Number(
      lastRow?.values["timeline.year"] ?? markers.planEnd.year,
    );
    cards.push({
      id: "projected-balance",
      label: messages.cover.projectedBalance,
      value: format.money(view.lastBalance),
      sub: messages.cover.atYear(String(lastYear)),
    });
  }

  if (markers.firstDeath) {
    const survivor = view.scenario.household.survivor;
    cards.push({
      id: "survivor-transition",
      label: copy.survivorTransition,
      value: String(markers.firstDeath.year),
      ...(survivor
        ? {
            sub: copy.survivorSpending(
              Math.round(survivor.spendingPercent * 100),
            ),
          }
        : {}),
    });
  }

  cards.push({
    id: "plan-horizon",
    label: copy.planHorizon,
    value: copy.horizon(startAge, markers.planEnd.age),
    sub: view.hasDrawdown
      ? retired
        ? copy.drawdownRetired
        : copy.drawdown
      : view.timeline.retired
        ? copy.projectionOnly
        : copy.preRetirement,
  });

  return cards;
}

export function SummaryCards({
  view,
  hiddenCardIds = [],
}: {
  readonly view: ScenarioView;
  /** Cards promoted into the mobile cover and therefore hidden there. */
  readonly hiddenCardIds?: readonly string[];
}) {
  const messages = useMessages();
  const format = useFormatters();
  const cards = buildCards(view, messages, format);
  const hidden = new Set(hiddenCardIds);

  return (
    <section
      className={`${styles.summary} print-keep`}
      aria-label={messages.summary.planSummary}
    >
      {cards.map((card) => (
        <article
          key={card.id}
          className={[styles.card, hidden.has(card.id) ? styles.mobileHidden : ""]
            .filter(Boolean)
            .join(" ")}
          data-tone={card.tone ?? "default"}
          data-card={card.id}
        >
          <p className={styles.label}>{card.label}</p>
          <p className={styles.value}>{card.value}</p>
          {card.sub ? <p className={styles.sub}>{card.sub}</p> : null}
        </article>
      ))}
    </section>
  );
}
