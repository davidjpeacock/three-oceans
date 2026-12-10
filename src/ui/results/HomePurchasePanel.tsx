import { useState } from "react";

import { FHSA_CONFIG, HBP_CONFIG } from "../../model/home-config";
import type {
  FhsaWithdrawal,
  HbpParticipation,
  HbpRepaymentRow,
  HomeTransfer,
} from "../../model/home";
import type { Formatters } from "../format";
import { useFormatters, useMessages } from "../i18n/context";
import type { Messages } from "../i18n/messages";
import { problemDetail } from "../i18n/problems";
import type { ScenarioView } from "./buildView";
import styles from "./HomePurchasePanel.module.css";

type HomeCopy = Messages["results"]["home"];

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

function Metric({
  label,
  value,
  text = false,
  wide = false,
}: {
  readonly label: string;
  readonly value: string;
  readonly text?: boolean;
  readonly wide?: boolean;
}) {
  return (
    <div
      className={[
        styles.metric,
        text ? styles.metricText : "",
        wide ? styles.metricWide : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <dt>{label}</dt>
      <dd className={text ? styles.metricTextValue : styles.metricValue}>
        {value}
      </dd>
    </div>
  );
}

function HbpRepaymentCard({
  row,
  participation,
  copy,
  format,
  retirementYear,
}: {
  readonly row: HbpRepaymentRow;
  readonly participation: HbpParticipation;
  readonly copy: HomeCopy;
  readonly format: Formatters;
  readonly retirementYear: number | null;
}) {
  const [open, setOpen] = useState(false);
  const label = format.year(row.year);
  const detailId = `${participation.id}-${row.year}-detail`;
  const duringDrawdown =
    retirementYear !== null && row.year >= retirementYear;

  return (
    <li
      className={styles.card}
      data-shortfall={row.shortfall > 0 ? "true" : undefined}
      data-drawdown={duringDrawdown ? "true" : undefined}
    >
      <header className={styles.cardHeader}>
        <p className={styles.year}>{label}</p>
        {duringDrawdown ? (
          <span className={styles.drawdownTag}>{copy.duringDrawdown}</span>
        ) : null}
      </header>
      {row.shortfall > 0 ? (
        <p className={styles.shortfall}>
          {copy.shortfall}: {format.money(row.shortfall)}
        </p>
      ) : null}
      <dl className={styles.metrics}>
        <Metric
          label={copy.designated}
          value={format.money(row.designated)}
        />
        <Metric label={copy.balance} value={format.money(row.balanceEnd)} />
      </dl>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={detailId}
        aria-label={copy.detailToggleAria(open, label)}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? copy.hideDetails : copy.showDetails}
        <span className={styles.chevron} aria-hidden="true">
          {open ? "−" : "+"}
        </span>
      </button>
      {open ? (
        <div
          id={detailId}
          className={styles.detail}
          role="region"
          aria-label={copy.detailAria(label)}
        >
          <p className={styles.detailIntro}>{copy.detailIntro(label)}</p>
          <dl className={styles.metrics}>
            <Metric
              label={copy.required}
              value={format.money(row.required)}
            />
            <Metric
              label={copy.shortfall}
              value={format.money(row.shortfall)}
            />
          </dl>
        </div>
      ) : null}
    </li>
  );
}

function HbpTotalCard({
  participation,
  copy,
  format,
}: {
  readonly participation: HbpParticipation;
  readonly copy: HomeCopy;
  readonly format: Formatters;
}) {
  const [open, setOpen] = useState(false);
  const detailId = `${participation.id}-total-detail`;

  return (
    <li className={`${styles.card} ${styles.totalCard}`}>
      <header className={styles.cardHeader}>
        <p className={styles.year}>{copy.total}</p>
      </header>
      <dl className={styles.metrics}>
        <Metric
          label={copy.designated}
          value={format.money(participation.totalDesignated)}
        />
        <Metric
          label={copy.hbpEnding}
          value={format.money(participation.endingBalance)}
        />
      </dl>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={detailId}
        aria-label={copy.detailToggleAria(open, copy.total)}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? copy.hideDetails : copy.showDetails}
        <span className={styles.chevron} aria-hidden="true">
          {open ? "−" : "+"}
        </span>
      </button>
      {open ? (
        <div
          id={detailId}
          className={styles.detail}
          role="region"
          aria-label={copy.detailAria(copy.total)}
        >
          <p className={styles.detailIntro}>
            {copy.detailIntro(copy.total)}
          </p>
          <dl className={styles.metrics}>
            <Metric
              label={copy.shortfall}
              value={format.money(participation.totalShortfall)}
            />
            <Metric
              label={copy.withdrawn}
              value={format.money(participation.totalWithdrawn)}
            />
          </dl>
        </div>
      ) : null}
    </li>
  );
}

function FhsaWithdrawalCard({
  withdrawal,
  view,
  copy,
  format,
}: {
  readonly withdrawal: FhsaWithdrawal;
  readonly view: ScenarioView;
  readonly copy: HomeCopy;
  readonly format: Formatters;
}) {
  const [open, setOpen] = useState(false);
  const label = format.yearMonth(withdrawal.date);
  const detailId = `${withdrawal.id}-detail`;

  return (
    <li className={styles.card}>
      <header className={styles.cardHeader}>
        <p className={styles.year}>{label}</p>
      </header>
      <dl className={styles.metrics}>
        <Metric
          label={copy.transferAmount}
          value={format.money(withdrawal.amount)}
        />
      </dl>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={detailId}
        aria-label={copy.detailToggleAria(open, label)}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? copy.hideDetails : copy.showDetails}
        <span className={styles.chevron} aria-hidden="true">
          {open ? "−" : "+"}
        </span>
      </button>
      {open ? (
        <div
          id={detailId}
          className={styles.detail}
          role="region"
          aria-label={copy.detailAria(label)}
        >
          <p className={styles.detailIntro}>{copy.detailIntro(label)}</p>
          <dl className={styles.metrics}>
            <Metric
              label={copy.from}
              value={accountName(view, withdrawal.account)}
              text
            />
          </dl>
        </div>
      ) : null}
    </li>
  );
}

function TransferCard({
  transfer,
  view,
  copy,
  format,
}: {
  readonly transfer: HomeTransfer;
  readonly view: ScenarioView;
  readonly copy: HomeCopy;
  readonly format: Formatters;
}) {
  const [open, setOpen] = useState(false);
  const label = format.yearMonth(transfer.date);
  const detailId = `${transfer.id}-detail`;

  return (
    <li className={styles.card}>
      <header className={styles.cardHeader}>
        <p className={styles.year}>{label}</p>
      </header>
      <dl className={styles.metrics}>
        <Metric
          label={copy.transferAmount}
          value={format.money(transfer.amount)}
        />
      </dl>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={detailId}
        aria-label={copy.detailToggleAria(open, label)}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? copy.hideDetails : copy.showDetails}
        <span className={styles.chevron} aria-hidden="true">
          {open ? "−" : "+"}
        </span>
      </button>
      {open ? (
        <div
          id={detailId}
          className={styles.detail}
          role="region"
          aria-label={copy.detailAria(label)}
        >
          <p className={styles.detailIntro}>{copy.detailIntro(label)}</p>
          <dl className={styles.metrics}>
            <Metric
              label={copy.transferFrom}
              value={accountName(view, transfer.fromAccount)}
              text
            />
            <Metric
              label={copy.transferTo}
              value={accountName(view, transfer.toAccount)}
              text
            />
            <Metric
              label={copy.transferTreatment}
              value={copy.treatment[transferTreatment(view, transfer)]}
              text
              wide
            />
          </dl>
        </div>
      ) : null}
    </li>
  );
}

/**
 * Descriptive home-purchase panel. It reports the entered behaviour and the
 * arithmetic consequences; eligibility and contribution room are not checked.
 * Mobile uses the same one-card-per-period pattern as the timeline; tables are
 * desktop and print only. Cards expand to expose every remaining table field.
 */
export function HomePurchasePanel({ view }: { readonly view: ScenarioView }) {
  const messages = useMessages();
  const format = useFormatters();
  const copy = messages.results.home;
  const home = view.home;
  const retirementYear = view.hasDrawdown
    ? view.timeline.markers.retirement.year
    : null;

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
        <section
          className={`${styles.block} print-clone`}
          aria-labelledby="hbp-heading"
        >
          <h3 id="hbp-heading">{copy.hbpTitle}</h3>
          {home.hbp.participations.map((participation, index) => {
            const overlapRows =
              retirementYear === null
                ? []
                : participation.rows.filter(
                    (row) => row.year >= retirementYear,
                  );
            const overlapStart = overlapRows[0]?.year;
            const overlapEnd = overlapRows[overlapRows.length - 1]?.year;

            return (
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
                  {overlapStart !== undefined &&
                  overlapEnd !== undefined ? (
                    <div>
                      <dt>{copy.overlapsDrawdown}</dt>
                      <dd>
                        {copy.overlapsDrawdownRange(
                          overlapStart,
                          overlapEnd,
                        )}
                      </dd>
                    </div>
                  ) : null}
                </dl>

                <ol
                  className={`${styles.cards} screen-only`}
                  aria-label={`${copy.hbpTitle} — ${copy.participation(
                    index + 1,
                  )}`}
                >
                  {participation.rows.map((row) => (
                    <HbpRepaymentCard
                      key={row.year}
                      row={row}
                      participation={participation}
                      copy={copy}
                      format={format}
                      retirementYear={retirementYear}
                    />
                  ))}
                  <HbpTotalCard
                    participation={participation}
                    copy={copy}
                    format={format}
                  />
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
                      {participation.rows.map((row) => {
                        const duringDrawdown =
                          retirementYear !== null &&
                          row.year >= retirementYear;
                        return (
                          <tr
                            key={row.year}
                            data-drawdown={
                              duringDrawdown ? "true" : undefined
                            }
                          >
                            <th scope="row">
                              {format.year(row.year)}
                              {duringDrawdown ? (
                                <span className={styles.drawdownTag}>
                                  {" "}
                                  {copy.duringDrawdown}
                                </span>
                              ) : null}
                            </th>
                            <td>{format.money(row.required)}</td>
                            <td>{format.money(row.designated)}</td>
                            <td>{format.money(row.shortfall)}</td>
                            <td>{format.money(row.balanceEnd)}</td>
                          </tr>
                        );
                      })}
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
            );
          })}
          <p className={styles.note}>{copy.shortfallNote}</p>
        </section>
      ) : null}

      {fhsaAccounts.length > 0 || home.fhsa.withdrawals.length > 0 ? (
        <section
          className={`${styles.block} print-clone`}
          aria-labelledby="fhsa-heading"
        >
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
                  <FhsaWithdrawalCard
                    key={withdrawal.id}
                    withdrawal={withdrawal}
                    view={view}
                    copy={copy}
                    format={format}
                  />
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
            <dl
              key={`${deadline.ownerId}-${deadline.deadlineYear}`}
              className={styles.facts}
            >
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
              {deadline.accounts.map((accountId) => {
                if (
                  !fhsaAccounts.some((entry) => entry.id === accountId)
                ) {
                  return null;
                }
                return (
                  <div key={accountId}>
                    <dt>
                      {copy.fhsaRemaining} ·{" "}
                      {accountName(view, accountId)}
                    </dt>
                    <dd>
                      {format.money(view.homeFhsaBalances[accountId] ?? 0)}
                    </dd>
                  </div>
                );
              })}
            </dl>
          ))}
        </section>
      ) : null}

      {home.transfers.length > 0 ? (
        <section
          className={`${styles.block} print-clone`}
          aria-labelledby="transfers-heading"
        >
          <h3 id="transfers-heading">{copy.transfersTitle}</h3>
          <ol
            className={`${styles.cards} screen-only`}
            aria-label={copy.transfersTitle}
          >
            {home.transfers.map((transfer) => (
              <TransferCard
                key={transfer.id}
                transfer={transfer}
                view={view}
                copy={copy}
                format={format}
              />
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
