import { FHSA_CONFIG, HBP_CONFIG } from "../../model/home-config";
import type { HomeTransfer } from "../../model/home";
import { useFormatters, useMessages } from "../i18n/context";
import { problemDetail } from "../i18n/problems";
import type { ScenarioView } from "./buildView";
import styles from "./HomePurchasePanel.module.css";

function accountName(view: ScenarioView, id: string): string {
  const account = view.scenario.accounts.find((entry) => entry.id === id);
  return account?.name.trim() || id;
}

function transferTreatment(
  view: ScenarioView,
  transfer: HomeTransfer,
): "fhsaToRrsp" | "rrspToFhsa" | "fhsaToFhsa" | "other" {
  const from = view.scenario.accounts.find(
    (account) => account.id === transfer.fromAccount,
  );
  const to = view.scenario.accounts.find(
    (account) => account.id === transfer.toAccount,
  );
  if (!from || !to) return "other";
  if (from.type === "FHSA" && (to.type === "RRSP" || to.type === "RRIF")) {
    return "fhsaToRrsp";
  }
  if (from.type === "RRSP" && to.type === "FHSA") return "rrspToFhsa";
  if (from.type === "FHSA" && to.type === "FHSA") return "fhsaToFhsa";
  return "other";
}

/**
 * Descriptive home-purchase panel. It reports the entered behaviour and the
 * arithmetic consequences; eligibility and contribution room are not checked.
 * Mobile uses the same one-card-per-period pattern as the timeline; tables are
 * desktop and print only.
 */
export function HomePurchasePanel({ view }: { readonly view: ScenarioView }) {
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.results.home;
  const home = view.home;

  if (!view.hasHome) return null;

  const fhsaAccounts = view.scenario.accounts.filter(
    (account) => account.type === "FHSA",
  );

  return (
    <div className={styles.panel}>
      {home.problems.length > 0 ? (
        <div
          className={styles.problems}
          role="note"
          aria-labelledby="home-problems-title"
        >
          <h3 id="home-problems-title">{copy.problemsTitle}</h3>
          <ul>
            {home.problems.map((problem, index) => (
              <li key={`${problem.code ?? "problem"}-${index}`}>
                {problemDetail(problem, messages)}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {home.hbp.participations.length > 0 ? (
        <section className={styles.block} aria-labelledby="hbp-heading">
          <h3 id="hbp-heading">{copy.hbpTitle}</h3>
          {home.hbp.participations.map((participation, index) => (
            <div key={participation.id} className={styles.participation}>
              <h4>{copy.participation(index + 1)}</h4>
              <dl className={styles.facts}>
                <div>
                  <dt>{copy.withdrawn}</dt>
                  <dd>{format.money(participation.totalWithdrawn)}</dd>
                </div>
                <div>
                  <dt>{copy.repaymentStart}</dt>
                  <dd>{format.year(participation.startYear)}</dd>
                </div>
                <div>
                  <dt>{copy.mode}</dt>
                  <dd>{messages.form.options[participation.mode]}</dd>
                </div>
                <div>
                  <dt>{copy.from}</dt>
                  <dd>
                    {participation.accounts
                      .map((id) => accountName(view, id))
                      .join(", ")}
                  </dd>
                </div>
                <div>
                  <dt>{copy.repaidTo}</dt>
                  <dd>
                    {accountName(view, participation.repaymentAccount)}
                  </dd>
                </div>
              </dl>

              <ol
                className={`${styles.cards} screen-only`}
                aria-label={`${copy.hbpTitle} — ${copy.participation(
                  index + 1,
                )}`}
              >
                {participation.rows.map((row) => (
                  <li
                    key={row.year}
                    className={styles.card}
                    data-shortfall={
                      row.shortfall > 0 ? "true" : undefined
                    }
                  >
                    <header className={styles.cardHeader}>
                      <p className={styles.year}>{format.year(row.year)}</p>
                    </header>
                    {row.shortfall > 0 ? (
                      <p className={styles.shortfall}>
                        {copy.shortfall}: {format.money(row.shortfall)}
                      </p>
                    ) : null}
                    <dl className={styles.metrics}>
                      <div className={styles.metric}>
                        <dt>{copy.required}</dt>
                        <dd>{format.money(row.required)}</dd>
                      </div>
                      <div className={styles.metric}>
                        <dt>{copy.designated}</dt>
                        <dd>{format.money(row.designated)}</dd>
                      </div>
                      <div className={styles.metric}>
                        <dt>{copy.shortfall}</dt>
                        <dd>{format.money(row.shortfall)}</dd>
                      </div>
                      <div className={styles.metric}>
                        <dt>{copy.balance}</dt>
                        <dd>{format.money(row.balanceEnd)}</dd>
                      </div>
                    </dl>
                  </li>
                ))}
                <li className={`${styles.card} ${styles.totalCard}`}>
                  <header className={styles.cardHeader}>
                    <p className={styles.year}>{copy.total}</p>
                  </header>
                  <dl className={styles.metrics}>
                    <div className={styles.metric}>
                      <dt>{copy.designated}</dt>
                      <dd>{format.money(participation.totalDesignated)}</dd>
                    </div>
                    <div className={styles.metric}>
                      <dt>{copy.shortfall}</dt>
                      <dd>{format.money(participation.totalShortfall)}</dd>
                    </div>
                    <div className={styles.metric}>
                      <dt>{copy.hbpEnding}</dt>
                      <dd>{format.money(participation.endingBalance)}</dd>
                    </div>
                  </dl>
                </li>
              </ol>

              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <caption>
                    {copy.hbpTitle} — {copy.participation(index + 1)}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">{copy.year}</th>
                      <th scope="col">{copy.required}</th>
                      <th scope="col">{copy.designated}</th>
                      <th scope="col">{copy.shortfall}</th>
                      <th scope="col">{copy.balance}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {participation.rows.map((row) => (
                      <tr key={row.year}>
                        <th scope="row">{format.year(row.year)}</th>
                        <td>{format.money(row.required)}</td>
                        <td>{format.money(row.designated)}</td>
                        <td>{format.money(row.shortfall)}</td>
                        <td>{format.money(row.balanceEnd)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row">{copy.total}</th>
                      <td />
                      <td>{format.money(participation.totalDesignated)}</td>
                      <td>{format.money(participation.totalShortfall)}</td>
                      <td>{format.money(participation.endingBalance)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          ))}
          <p className={styles.note}>{copy.shortfallNote}</p>
        </section>
      ) : null}

      {fhsaAccounts.length > 0 || home.fhsa.withdrawals.length > 0 ? (
        <section className={styles.block} aria-labelledby="fhsa-heading">
          <h3 id="fhsa-heading">{copy.fhsaTitle}</h3>
          {home.fhsa.withdrawals.length === 0 ? (
            <p className={styles.note}>{copy.noFhsa}</p>
          ) : (
            <>
              <ol
                className={`${styles.cards} screen-only`}
                aria-label={copy.fhsaWithdrawn}
              >
                {home.fhsa.withdrawals.map((withdrawal) => (
                  <li key={withdrawal.id} className={styles.card}>
                    <header className={styles.cardHeader}>
                      <p className={styles.year}>
                        {format.yearMonth(withdrawal.date)}
                      </p>
                    </header>
                    <dl className={styles.metrics}>
                      <div className={styles.metric}>
                        <dt>{copy.from}</dt>
                        <dd>{accountName(view, withdrawal.account)}</dd>
                      </div>
                      <div className={styles.metric}>
                        <dt>{copy.transferAmount}</dt>
                        <dd>{format.money(withdrawal.amount)}</dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ol>
              <div className={styles.tableWrap}>
                <table className={`${styles.table} ${styles.textTable}`}>
                  <caption>{copy.fhsaWithdrawn}</caption>
                  <thead>
                    <tr>
                      <th scope="col">
                        {messages.results.home.transferDate}
                      </th>
                      <th scope="col">{copy.from}</th>
                      <th scope="col">
                        {messages.results.home.transferAmount}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {home.fhsa.withdrawals.map((withdrawal) => (
                      <tr key={withdrawal.id}>
                        <th scope="row">
                          {format.yearMonth(withdrawal.date)}
                        </th>
                        <td>{accountName(view, withdrawal.account)}</td>
                        <td>{format.money(withdrawal.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {home.fhsa.deadlines.map((deadline) => (
            <dl key={deadline.deadlineYear} className={styles.facts}>
              <div>
                <dt>{copy.fhsaDeadline}</dt>
                <dd>
                  {format.year(deadline.deadlineYear)} ·{" "}
                  {copy.fhsaDeadlineReason[deadline.reason]}
                </dd>
              </div>
              {deadline.openedOn ? (
                <div>
                  <dt>{messages.form.fields.openedOn}</dt>
                  <dd>{format.yearMonth(deadline.openedOn)}</dd>
                </div>
              ) : null}
              {fhsaAccounts.map((account) => (
                <div key={account.id}>
                  <dt>
                    {copy.fhsaRemaining} · {accountName(view, account.id)}
                  </dt>
                  <dd>
                    {format.money(view.homeFhsaBalances[account.id] ?? 0)}
                  </dd>
                </div>
              ))}
            </dl>
          ))}
        </section>
      ) : null}

      {home.transfers.length > 0 ? (
        <section className={styles.block} aria-labelledby="transfers-heading">
          <h3 id="transfers-heading">{copy.transfersTitle}</h3>
          <ol
            className={`${styles.cards} screen-only`}
            aria-label={copy.transfersTitle}
          >
            {home.transfers.map((transfer) => (
              <li key={transfer.id} className={styles.card}>
                <header className={styles.cardHeader}>
                  <p className={styles.year}>
                    {format.yearMonth(transfer.date)}
                  </p>
                </header>
                <dl className={styles.metrics}>
                  <div className={styles.metric}>
                    <dt>{copy.transferFrom}</dt>
                    <dd>{accountName(view, transfer.fromAccount)}</dd>
                  </div>
                  <div className={styles.metric}>
                    <dt>{copy.transferTo}</dt>
                    <dd>{accountName(view, transfer.toAccount)}</dd>
                  </div>
                  <div className={styles.metric}>
                    <dt>{copy.transferAmount}</dt>
                    <dd>{format.money(transfer.amount)}</dd>
                  </div>
                  <div className={`${styles.metric} ${styles.metricWide}`}>
                    <dt>{copy.transferTreatment}</dt>
                    <dd>{copy.treatment[transferTreatment(view, transfer)]}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ol>
          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${styles.textTable}`}>
              <caption>{copy.transfersTitle}</caption>
              <thead>
                <tr>
                  <th scope="col">{copy.transferDate}</th>
                  <th scope="col">{copy.transferFrom}</th>
                  <th scope="col">{copy.transferTo}</th>
                  <th scope="col">{copy.transferAmount}</th>
                  <th scope="col">{copy.transferTreatment}</th>
                </tr>
              </thead>
              <tbody>
                {home.transfers.map((transfer) => (
                  <tr key={transfer.id}>
                    <th scope="row">{format.yearMonth(transfer.date)}</th>
                    <td>{accountName(view, transfer.fromAccount)}</td>
                    <td>{accountName(view, transfer.toAccount)}</td>
                    <td>{format.money(transfer.amount)}</td>
                    <td>{copy.treatment[transferTreatment(view, transfer)]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <div className={styles.notes}>
        <p>{copy.limitsNote(
          format.money(HBP_CONFIG.maxWithdrawal),
          format.money(FHSA_CONFIG.annualLimit),
          format.money(FHSA_CONFIG.lifetimeLimit),
        )}</p>
        <p>{copy.roomNote}</p>
        <p>{copy.eligibilityNote}</p>
      </div>
    </div>
  );
}
