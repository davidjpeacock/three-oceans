import { useEffect, useRef, useState, type ReactNode } from "react";

import {
  ACCOUNT_TYPES,
  LIF_JURISDICTIONS,
  PROVINCE_CODES,
  type AccountType,
  type LifJurisdiction,
  type ProvinceCode,
} from "../../schema/scenario";
import { AppShell } from "../app/AppShell";
import { Button } from "../app/Button";
import { FileActions } from "../app/FileActions";
import { SectionNav } from "../app/SectionNav";
import type { AutosaveState, LastFileState } from "../app/planStatus";
import { PlanStatus } from "./PlanStatus";
import {
  fieldId,
  fieldLabel,
  newAccountDraft,
  newEventDraft,
  newLoanDraft,
  newLumpSumDraft,
  newPensionDraft,
  nextDraftId,
  removeAccountFromDraft,
  removeLoanFromDraft,
  sectionForPath,
  type AccountDraft,
  type EventDraft,
  type FormEvaluation,
  type FormSectionId,
  type LoanDraft,
  type LumpSumDraft,
  type PensionDraft,
  type PlanDraft,
} from "./draft";
import styles from "./ScenarioForm.module.css";

const PROVINCE_NAMES: Readonly<Record<ProvinceCode, string>> = {
  AB: "Alberta",
  BC: "British Columbia",
  MB: "Manitoba",
  NB: "New Brunswick",
  NL: "Newfoundland and Labrador",
  NS: "Nova Scotia",
  NT: "Northwest Territories",
  NU: "Nunavut",
  ON: "Ontario",
  PE: "Prince Edward Island",
  QC: "Quebec",
  SK: "Saskatchewan",
  YT: "Yukon",
};

const ACCOUNT_TYPE_HINTS: Readonly<Record<AccountType, string>> = {
  RRSP: "Registered retirement savings plan.",
  RRIF: "Registered retirement income fund.",
  LIRA: "Locked-in retirement account.",
  LIF: "Life income fund.",
  TFSA: "Tax-free savings account.",
  "Non-Registered": "Taxable account. Projection-only in v1.",
};

type ScenarioFormProps = {
  readonly draft: PlanDraft;
  readonly evaluation: FormEvaluation;
  readonly today: string;
  readonly autosave: AutosaveState;
  readonly lastFile: LastFileState;
  readonly notice?: ReactNode;
  readonly primaryNav?: ReactNode;
  readonly focusIdentity?: boolean;
  readonly onFocusIdentityHandled?: () => void;
  readonly onDraftChange: (draft: PlanDraft) => void;
  readonly onViewResults: () => void;
  readonly onBackToGallery: () => void;
  readonly onExport: () => void;
  readonly onImport: (file: File) => void;
};

type TextFieldProps = {
  readonly path: string;
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onBlur: () => void;
  readonly error?: string | undefined;
  readonly hint?: string;
  readonly type?: "text" | "date" | "month";
  readonly inputMode?: "decimal" | "numeric";
  readonly placeholder?: string;
  readonly min?: string;
  readonly max?: string;
  readonly required?: boolean;
};

function describedBy(id: string, hint?: string, error?: string): string | undefined {
  const ids = [
    hint && !error ? `${id}-hint` : "",
    error ? `${id}-error` : "",
  ].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

function TextField({
  path,
  label,
  value,
  onChange,
  onBlur,
  error,
  hint,
  type = "text",
  inputMode,
  placeholder,
  min,
  max,
  required = false,
}: TextFieldProps) {
  const id = fieldId(path);
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={path}
        type={type}
        inputMode={inputMode}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        placeholder={placeholder}
        min={min}
        max={max}
        required={required}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
      />
      {hint && !error ? (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

function supportsMonthInput(): boolean {
  if (typeof document === "undefined") return false;
  const input = document.createElement("input");
  input.type = "month";
  return input.type === "month";
}

const MONTH_INPUT_SUPPORTED = supportsMonthInput();

function MonthField({
  path,
  label,
  value,
  onChange,
  onBlur,
  error,
  hint,
  required = false,
}: Omit<TextFieldProps, "type" | "inputMode" | "placeholder">) {
  const id = fieldId(path);
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={path}
        type={MONTH_INPUT_SUPPORTED ? "month" : "text"}
        inputMode={MONTH_INPUT_SUPPORTED ? undefined : "numeric"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        placeholder={MONTH_INPUT_SUPPORTED ? undefined : "YYYY-MM"}
        required={required}
        autoComplete="off"
        spellCheck={false}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
      />
      {hint && !error ? (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

type SelectOption = {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
};

type SelectFieldProps = {
  readonly path: string;
  readonly label: string;
  readonly value: string;
  readonly options: readonly SelectOption[];
  readonly onChange: (value: string) => void;
  readonly onBlur: () => void;
  readonly error?: string | undefined;
  readonly hint?: string;
  readonly placeholder?: string;
  readonly required?: boolean;
};

function SelectField({
  path,
  label,
  value,
  options,
  onChange,
  onBlur,
  error,
  hint,
  placeholder,
  required = false,
}: SelectFieldProps) {
  const id = fieldId(path);
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        name={path}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
      >
        {placeholder ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.disabled}
          >
            {option.label}
          </option>
        ))}
      </select>
      {hint && !error ? (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className={styles.error}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

function CheckboxField({
  path,
  label,
  checked,
  onChange,
  hint,
}: {
  readonly path: string;
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
  readonly hint?: string;
}) {
  const id = fieldId(path);
  return (
    <div className={styles.checkboxField}>
      <input
        id={id}
        name={path}
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        aria-describedby={hint ? `${id}-hint` : undefined}
      />
      <div>
        <label htmlFor={id}>{label}</label>
        {hint ? (
          <p id={`${id}-hint`} className={styles.hint}>
            {hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function FormSection({
  id,
  title,
  description,
  summary,
  open,
  onToggle,
  children,
}: {
  readonly id: FormSectionId;
  readonly title: string;
  readonly description: string;
  readonly summary: string;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={styles.section}
      aria-labelledby={`${id}-heading`}
    >
      <header className={styles.sectionHeader}>
        <div className={styles.sectionHeadingRow}>
          <h2 id={`${id}-heading`} className={styles.sectionTitle}>
            <button
              type="button"
              className={styles.sectionToggle}
              aria-expanded={open}
              aria-controls={`${id}-body`}
              onClick={onToggle}
            >
              <span>{title}</span>
              <span className={styles.chevron} aria-hidden="true">
                {open ? "−" : "+"}
              </span>
            </button>
          </h2>
          <span className={styles.sectionSummary}>{summary}</span>
        </div>
        <p className={styles.sectionDescription}>{description}</p>
      </header>
      <div id={`${id}-body`} className={styles.sectionBody} hidden={!open}>
        {children}
      </div>
    </section>
  );
}

function ItemHeader({
  title,
  badge,
  onRemove,
  removeLabel,
}: {
  readonly title: string;
  readonly badge?: string;
  readonly onRemove: () => void;
  readonly removeLabel: string;
}) {
  return (
    <header className={styles.itemHeader}>
      <div className={styles.itemTitle}>
        <h3>{title}</h3>
        {badge ? <span className={styles.itemBadge}>{badge}</span> : null}
      </div>
      <Button small variant="quiet" onClick={onRemove} aria-label={removeLabel}>
        Remove
      </Button>
    </header>
  );
}

export function ScenarioForm({
  draft,
  evaluation,
  today,
  autosave,
  lastFile,
  notice,
  primaryNav,
  focusIdentity = false,
  onFocusIdentityHandled,
  onDraftChange,
  onViewResults,
  onBackToGallery,
  onExport,
  onImport,
}: ScenarioFormProps) {
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [attempted, setAttempted] = useState(false);
  const [open, setOpen] = useState<Record<FormSectionId, boolean>>({
    identity: true,
    assumptions: true,
    accounts: true,
    debts: true,
    pensions: true,
    events: true,
  });
  const [focusSummary, setFocusSummary] = useState(false);
  const summaryRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!focusSummary || !summaryRef.current) return;
    summaryRef.current.focus();
    setFocusSummary(false);
  }, [focusSummary]);

  useEffect(() => {
    if (!focusIdentity) return;
    document.getElementById(fieldId("you.birthDate"))?.focus();
    onFocusIdentityHandled?.();
  }, [focusIdentity, onFocusIdentityHandled]);

  const errorMap = new Map(
    evaluation.errors.map((error) => [error.path, error.message]),
  );

  function errorFor(path: string): string | undefined {
    if (!attempted && !touched.has(path)) return undefined;
    return errorMap.get(path);
  }

  function markTouched(path: string): void {
    setTouched((previous) => {
      if (previous.has(path)) return previous;
      const next = new Set(previous);
      next.add(path);
      return next;
    });
  }

  function update(next: PlanDraft): void {
    onDraftChange(next);
  }

  function updateIdentity(patch: Partial<PlanDraft["identity"]>): void {
    update({ ...draft, identity: { ...draft.identity, ...patch } });
  }

  function updateAssumptions(
    patch: Partial<PlanDraft["assumptions"]>,
  ): void {
    update({ ...draft, assumptions: { ...draft.assumptions, ...patch } });
  }

  function updateDebts(patch: Partial<PlanDraft["debts"]>): void {
    update({ ...draft, debts: { ...draft.debts, ...patch } });
  }

  function updateAccount(index: number, patch: Partial<AccountDraft>): void {
    update({
      ...draft,
      accounts: draft.accounts.map((account, accountIndex) =>
        accountIndex === index ? { ...account, ...patch } : account,
      ),
    });
  }

  function updateLoan(index: number, patch: Partial<LoanDraft>): void {
    updateDebts({
      loans: draft.debts.loans.map((loan, loanIndex) =>
        loanIndex === index ? { ...loan, ...patch } : loan,
      ),
    });
  }

  function updateLumpSum(index: number, patch: Partial<LumpSumDraft>): void {
    updateDebts({
      lumpSums: draft.debts.lumpSums.map((lumpSum, lumpIndex) =>
        lumpIndex === index ? { ...lumpSum, ...patch } : lumpSum,
      ),
    });
  }

  function updatePension(index: number, patch: Partial<PensionDraft>): void {
    update({
      ...draft,
      pensions: draft.pensions.map((pension, pensionIndex) =>
        pensionIndex === index ? { ...pension, ...patch } : pension,
      ),
    });
  }

  function updateEvent(index: number, patch: Partial<EventDraft>): void {
    update({
      ...draft,
      events: draft.events.map((event, eventIndex) =>
        eventIndex === index ? { ...event, ...patch } : event,
      ),
    });
  }

  function addAccount(): void {
    const id = nextDraftId(
      "a",
      draft.accounts.map((account) => account.id),
    );
    update({ ...draft, accounts: [...draft.accounts, newAccountDraft(id)] });
    setOpen((previous) => ({ ...previous, accounts: true }));
  }

  function removeAccount(index: number): void {
    const account = draft.accounts[index];
    if (!account) return;
    const result = removeAccountFromDraft(draft, account.id);
    if (result.removedEvents > 0 || result.rolloverReset) {
      const linked = [
        result.removedEvents > 0
          ? `${result.removedEvents} linked ${
              result.removedEvents === 1 ? "dated amount" : "dated amounts"
            }`
          : "",
        result.rolloverReset ? "the debt rollover target" : "",
      ]
        .filter(Boolean)
        .join(" and ");
      if (
        !window.confirm(
          `Removing this account also removes ${linked}. Continue?`,
        )
      ) {
        return;
      }
    }
    update(result.draft);
    setTouched(new Set());
  }

  function addLoan(): void {
    const id = nextDraftId(
      "l",
      draft.debts.loans.map((loan) => loan.id),
    );
    updateDebts({ loans: [...draft.debts.loans, newLoanDraft(id)] });
    setOpen((previous) => ({ ...previous, debts: true }));
  }

  function removeLoan(index: number): void {
    const loan = draft.debts.loans[index];
    if (!loan) return;
    const targeted = draft.debts.lumpSums.filter(
      (lumpSum) => lumpSum.target === loan.id,
    ).length;
    if (
      targeted > 0 &&
      !window.confirm(
        `Removing this loan clears ${targeted} lump-sum ${
          targeted === 1 ? "target" : "targets"
        }. Continue?`,
      )
    ) {
      return;
    }
    update(removeLoanFromDraft(draft, loan.id));
    setTouched(new Set());
  }

  function addLumpSum(): void {
    const id = nextDraftId(
      "dl",
      draft.debts.lumpSums.map((lumpSum) => lumpSum.id),
    );
    updateDebts({
      lumpSums: [...draft.debts.lumpSums, newLumpSumDraft(id)],
    });
    setOpen((previous) => ({ ...previous, debts: true }));
  }

  function addPension(): void {
    const id = nextDraftId(
      "p",
      draft.pensions.map((pension) => pension.id),
    );
    update({ ...draft, pensions: [...draft.pensions, newPensionDraft(id)] });
    setOpen((previous) => ({ ...previous, pensions: true }));
  }

  function addEvent(): void {
    const account = draft.identity.province
      ? draft.accounts[0]?.id
      : undefined;
    if (!account) return;
    const id = nextDraftId(
      "e",
      draft.events.map((event) => event.id),
    );
    update({
      ...draft,
      events: [...draft.events, newEventDraft(id, account)],
    });
    setOpen((previous) => ({ ...previous, events: true }));
  }

  function focusProblem(path: string): void {
    const section = sectionForPath(path);
    setOpen((previous) => ({ ...previous, [section]: true }));
    window.setTimeout(() => {
      const element = document.getElementById(fieldId(path));
      if (!element) return;
      if (typeof element.scrollIntoView === "function") {
        element.scrollIntoView({ block: "center" });
      }
      element.focus();
    }, 0);
  }

  function handleViewResults(): void {
    setAttempted(true);
    if (evaluation.errors.length > 0) {
      setOpen((previous) => {
        const next = { ...previous };
        evaluation.errors.forEach((error) => {
          next[sectionForPath(error.path)] = true;
        });
        return next;
      });
      setFocusSummary(true);
      return;
    }
    onViewResults();
  }

  const hasRrsp = draft.accounts.some((account) => account.type === "RRSP");
  const hasLira = draft.accounts.some(
    (account) => account.type === "LIRA" || account.type === "LIF",
  );
  const showLiraTiming =
    hasLira || (Number(draft.identity.liraUnlockPercent) || 0) > 0;
  const hasDebts =
    draft.debts.loans.length > 0 ||
    draft.debts.lumpSums.length > 0 ||
    draft.debts.rollover.enabled ||
    (Number(draft.debts.monthlyTopUp) || 0) > 0;
  const hasPensions = draft.pensions.length > 0;
  const hasEvents = draft.events.length > 0;

  const navSections: Array<{
    id: FormSectionId;
    label: string;
    count?: string;
  }> = [
    { id: "identity", label: "You" },
    { id: "assumptions", label: "Assumptions" },
    {
      id: "accounts",
      label: "Accounts",
      count: draft.accounts.length > 0 ? String(draft.accounts.length) : "",
    },
    ...(hasDebts
      ? [
          {
            id: "debts" as const,
            label: "Debts",
            count: String(
              draft.debts.loans.length + draft.debts.lumpSums.length,
            ),
          },
        ]
      : []),
    ...(hasPensions
      ? [
          {
            id: "pensions" as const,
            label: "Pensions",
            count: String(draft.pensions.length),
          },
        ]
      : []),
    ...(hasEvents
      ? [
          {
            id: "events" as const,
            label: "Dated amounts",
            count: String(draft.events.length),
          },
        ]
      : []),
  ];

  const visibleErrors = evaluation.errors.filter(
    (error) => attempted || touched.has(error.path),
  );

  return (
    <AppShell
      skipHref="#plan-form"
      skipLabel="Skip to the plan form"
      primaryNav={primaryNav}
      actions={
        <>
          <FileActions
            onExport={onExport}
            onImport={onImport}
            exportDisabled={evaluation.errors.length > 0}
            exportHint={
              evaluation.errors.length > 0
                ? "Fix the validation errors before downloading the plan."
                : undefined
            }
          />
          <Button small variant="primary" onClick={handleViewResults}>
            View results
          </Button>
        </>
      }
    >
      <section className={styles.hero} aria-labelledby="page-title">
        <p className={styles.eyebrow}>Plan builder</p>
        <h1 id="page-title" className={styles.title}>
          Build your plan
        </h1>
        <p className={styles.lede}>
          Enter only the parts of your plan that apply to you. Fields are
          validated as you leave them; warnings point at assumptions that may
          need a second look.
        </p>
        <div className={styles.heroMeta}>
          <ul>
            <li>{today} today</li>
            <li>{draft.identity.province || "Province not set"}</li>
            <li>
              {draft.accounts.length}{" "}
              {draft.accounts.length === 1 ? "account" : "accounts"}
            </li>
          </ul>
          <Button small variant="quiet" onClick={onBackToGallery}>
            Back to samples
          </Button>
        </div>
      </section>

      {notice}

      <PlanStatus
        autosave={autosave}
        lastFile={lastFile}
        errors={evaluation.errors}
        draft={draft}
        exportDisabled={evaluation.errors.length > 0}
        onExport={onExport}
      />

      <SectionNav
        label="Plan form sections"
        screenOnly
        items={navSections.map((section) => ({
          href: `#${section.id}`,
          label: section.label,
          count: section.count,
          onClick: () =>
            setOpen((previous) => ({ ...previous, [section.id]: true })),
        }))}
      />

      {visibleErrors.length > 0 ? (
        <section
          ref={summaryRef}
          className={styles.errorSummary}
          aria-labelledby="form-errors-heading"
          role="alert"
          tabIndex={-1}
        >
          <h2 id="form-errors-heading">
            Fix {visibleErrors.length}{" "}
            {visibleErrors.length === 1 ? "field" : "fields"} before viewing
            results
          </h2>
          <ul>
            {visibleErrors.map((error) => (
              <li key={`${error.path}-${error.message}`}>
                <a
                  href={`#${fieldId(error.path)}`}
                  onClick={(event) => {
                    event.preventDefault();
                    focusProblem(error.path);
                  }}
                >
                  <strong>{fieldLabel(error.path, draft)}</strong>:{" "}
                  {error.message}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {evaluation.warnings.length > 0 ? (
        <section
          className={styles.warningPanel}
          aria-labelledby="form-warnings-heading"
        >
          <h2 id="form-warnings-heading">
            Warnings ({evaluation.warnings.length})
          </h2>
          <p>
            These do not block the projection, but review them before relying
            on the results.
          </p>
          <ul>
            {evaluation.warnings.map((warning) => (
              <li key={`${warning.path}-${warning.message}`}>
                <a
                  href={`#${fieldId(warning.path)}`}
                  onClick={(event) => {
                    event.preventDefault();
                    focusProblem(warning.path);
                  }}
                >
                  <strong>{fieldLabel(warning.path, draft)}</strong>:{" "}
                  {warning.message}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <form
        id="plan-form"
        className={styles.form}
        tabIndex={-1}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          handleViewResults();
        }}
      >
        <FormSection
          id="identity"
          title="You"
          description="Birthdate, province, and the ages that set the shape of the plan. There is no default birthdate or province."
          summary={`${draft.identity.province || "Province not set"} · retirement at ${
            draft.identity.planStartAge || "—"
          }`}
          open={open.identity}
          onToggle={() =>
            setOpen((previous) => ({ ...previous, identity: !previous.identity }))
          }
        >
          <div className={styles.row}>
            <TextField
              path="you.birthDate"
              label="Birth date"
              required
              type="date"
              min="1920-01-01"
              max="2150-12-31"
              value={draft.identity.birthDate}
              onChange={(value) => updateIdentity({ birthDate: value })}
              onBlur={() => markTouched("you.birthDate")}
              error={errorFor("you.birthDate")}
              hint="YYYY-MM-DD. Drives age turns, drawdown start, and CRA minimums."
            />
            <SelectField
              path="you.province"
              label="Province of residence"
              required
              value={draft.identity.province}
              placeholder="Choose a province"
              options={PROVINCE_CODES.map((code) => ({
                value: code,
                label: `${PROVINCE_NAMES[code]} (${code})`,
              }))}
              onChange={(value) => {
                const province = value as ProvinceCode;
                const shouldFollow =
                  !draft.identity.lifJurisdiction ||
                  draft.identity.lifJurisdiction === draft.identity.province;
                updateIdentity({
                  province,
                  ...(shouldFollow ? { lifJurisdiction: province } : {}),
                });
              }}
              onBlur={() => markTouched("you.province")}
              error={errorFor("you.province")}
              hint="Selects the tax rules."
            />
          </div>

          <div className={styles.row}>
            <SelectField
              path="you.lifJurisdiction"
              label="LIF jurisdiction"
              required
              value={draft.identity.lifJurisdiction}
              placeholder="Choose a jurisdiction"
              options={LIF_JURISDICTIONS.map((code) => ({
                value: code,
                label:
                  code === "FED"
                    ? "Federal (FED)"
                    : `${PROVINCE_NAMES[code]} (${code})`,
              }))}
              onChange={(value) =>
                updateIdentity({ lifJurisdiction: value as LifJurisdiction })
              }
              onBlur={() => markTouched("you.lifJurisdiction")}
              error={errorFor("you.lifJurisdiction")}
              hint="Can be federal even when residence is provincial."
            />
            <TextField
              path="you.liraUnlockPercent"
              label="LIRA unlock at conversion (%)"
              value={draft.identity.liraUnlockPercent}
              inputMode="decimal"
              onChange={(value) =>
                updateIdentity({ liraUnlockPercent: value })
              }
              onBlur={() => markTouched("you.liraUnlockPercent")}
              error={errorFor("you.liraUnlockPercent")}
              hint="Capped by jurisdiction and conversion age."
            />
          </div>

          <div className={styles.row}>
            <TextField
              path="you.planStartAge"
              label="Retirement age (plan start)"
              required
              value={draft.identity.planStartAge}
              inputMode="numeric"
              onChange={(value) => updateIdentity({ planStartAge: value })}
              onBlur={() => markTouched("you.planStartAge")}
              error={errorFor("you.planStartAge")}
              hint="50–109. Once your age today reaches this value, drawdown starts January 1 of next year."
            />
            <TextField
              path="you.planEndAge"
              label="Plan end age"
              required
              value={draft.identity.planEndAge}
              inputMode="numeric"
              onChange={(value) => updateIdentity({ planEndAge: value })}
              onBlur={() => markTouched("you.planEndAge")}
              error={errorFor("you.planEndAge")}
            />
          </div>

          <div className={styles.row}>
            {hasRrsp ? (
              <TextField
                path="you.rrspConversionAge"
                label="RRSP conversion age"
                required
                value={draft.identity.rrspConversionAge}
                inputMode="numeric"
                onChange={(value) =>
                  updateIdentity({ rrspConversionAge: value })
                }
                onBlur={() => markTouched("you.rrspConversionAge")}
                error={errorFor("you.rrspConversionAge")}
                hint="Age at which RRSPs are treated as RRIF income."
              />
            ) : null}
            {showLiraTiming ? (
              <TextField
                path="you.liraConversionAge"
                label="LIRA conversion age"
                required
                value={draft.identity.liraConversionAge}
                inputMode="numeric"
                onChange={(value) =>
                  updateIdentity({ liraConversionAge: value })
                }
                onBlur={() => markTouched("you.liraConversionAge")}
                error={errorFor("you.liraConversionAge")}
                hint="Age at which LIRAs mature into LIF/RRSP treatment."
              />
            ) : null}
          </div>
        </FormSection>

        <FormSection
          id="assumptions"
          title="Assumptions"
          description="Inflation, the pre-retirement horizon, and the after-tax income target. Benefit amounts are annual and expressed in today's dollars."
          summary={`${draft.assumptions.inflationRate || "—"}% inflation · target ${draft.assumptions.desiredAfterTaxIncome || "—"}`}
          open={open.assumptions}
          onToggle={() =>
            setOpen((previous) => ({
              ...previous,
              assumptions: !previous.assumptions,
            }))
          }
        >
          <div className={styles.row}>
            <TextField
              path="assumptions.inflationRate"
              label="Inflation rate (%)"
              required
              value={draft.assumptions.inflationRate}
              inputMode="decimal"
              onChange={(value) =>
                updateAssumptions({ inflationRate: value })
              }
              onBlur={() => markTouched("assumptions.inflationRate")}
              error={errorFor("assumptions.inflationRate")}
              hint="Indexes brackets, benefits, targets, and the OAS threshold."
            />
            <TextField
              path="assumptions.desiredAfterTaxIncome"
              label="Desired after-tax income (annual)"
              required
              value={draft.assumptions.desiredAfterTaxIncome}
              inputMode="decimal"
              onChange={(value) =>
                updateAssumptions({ desiredAfterTaxIncome: value })
              }
              onBlur={() =>
                markTouched("assumptions.desiredAfterTaxIncome")
              }
              error={errorFor("assumptions.desiredAfterTaxIncome")}
              hint="Today's dollars. Use 0 if there is no target."
            />
          </div>

          <div className={styles.row}>
            <TextField
              path="assumptions.horizon.length"
              label="Pre-retirement horizon"
              required
              value={draft.assumptions.horizonLength}
              inputMode="numeric"
              onChange={(value) =>
                updateAssumptions({ horizonLength: value })
              }
              onBlur={() => markTouched("assumptions.horizon.length")}
              error={errorFor("assumptions.horizon.length")}
            />
            <SelectField
              path="assumptions.horizon.unit"
              label="Horizon unit"
              value={draft.assumptions.horizonUnit}
              options={[
                { value: "Years", label: "Years" },
                { value: "Months", label: "Months" },
              ]}
              onChange={(value) =>
                updateAssumptions({
                  horizonUnit: value === "Months" ? "Months" : "Years",
                })
              }
              onBlur={() => markTouched("assumptions.horizon.unit")}
              error={errorFor("assumptions.horizon.unit")}
              hint="Used for projection-only plans; a drawdown plan runs to the drawdown start."
            />
          </div>

          <div className={styles.row}>
            <TextField
              path="assumptions.cpp.baseAt65"
              label="CPP/QPP at 65 (annual)"
              value={draft.assumptions.cppBaseAt65}
              inputMode="decimal"
              onChange={(value) =>
                updateAssumptions({ cppBaseAt65: value })
              }
              onBlur={() => markTouched("assumptions.cpp.baseAt65")}
              error={errorFor("assumptions.cpp.baseAt65")}
            />
            <TextField
              path="assumptions.cpp.startAge"
              label="CPP/QPP start age"
              required
              value={draft.assumptions.cppStartAge}
              inputMode="numeric"
              onChange={(value) =>
                updateAssumptions({ cppStartAge: value })
              }
              onBlur={() => markTouched("assumptions.cpp.startAge")}
              error={errorFor("assumptions.cpp.startAge")}
            />
          </div>

          <div className={styles.row}>
            <TextField
              path="assumptions.oas.baseAt65"
              label="OAS at 65 (annual)"
              value={draft.assumptions.oasBaseAt65}
              inputMode="decimal"
              onChange={(value) =>
                updateAssumptions({ oasBaseAt65: value })
              }
              onBlur={() => markTouched("assumptions.oas.baseAt65")}
              error={errorFor("assumptions.oas.baseAt65")}
            />
            <TextField
              path="assumptions.oas.startAge"
              label="OAS start age"
              required
              value={draft.assumptions.oasStartAge}
              inputMode="numeric"
              onChange={(value) =>
                updateAssumptions({ oasStartAge: value })
              }
              onBlur={() => markTouched("assumptions.oas.startAge")}
              error={errorFor("assumptions.oas.startAge")}
            />
          </div>
        </FormSection>

        <FormSection
          id="accounts"
          title="Accounts"
          description="Each account has a legal type. The type is never inferred from its name or vehicle."
          summary={
            draft.accounts.length > 0
              ? `${draft.accounts.length} ${
                  draft.accounts.length === 1 ? "account" : "accounts"
                }`
              : "No accounts yet"
          }
          open={open.accounts}
          onToggle={() =>
            setOpen((previous) => ({ ...previous, accounts: !previous.accounts }))
          }
        >
          {draft.accounts.length === 0 ? (
            <div className={styles.empty}>
              <p>
                No accounts yet. Add an RRSP, TFSA, LIRA, LIF, RRIF, or taxable
                account to start the projection.
              </p>
            </div>
          ) : null}

          <div className={styles.items}>
            {draft.accounts.map((account, index) => {
              const title = account.name.trim() || `Account ${index + 1}`;
              return (
                <article key={`${account.id}-${index}`} className={styles.item}>
                  <ItemHeader
                    title={title}
                    badge={account.type || "Type required"}
                    onRemove={() => removeAccount(index)}
                    removeLabel={`Remove account ${title}`}
                  />
                  <div className={styles.row}>
                    <SelectField
                      path={`accounts.${index}.type`}
                      label="Account type"
                      required
                      value={account.type}
                      placeholder="Choose a type"
                      options={ACCOUNT_TYPES.map((type) => ({
                        value: type,
                        label: type,
                      }))}
                      onChange={(value) => {
                        const type = value as AccountType | "";
                        updateAccount(index, {
                          type,
                          retirement:
                            type === "TFSA" ? true : account.retirement,
                        });
                      }}
                      onBlur={() => markTouched(`accounts.${index}.type`)}
                      error={errorFor(`accounts.${index}.type`)}
                      hint={
                        account.type
                          ? ACCOUNT_TYPE_HINTS[account.type]
                          : "This is the account's legal identity, not a label."
                      }
                    />
                    <TextField
                      path={`accounts.${index}.name`}
                      label="Account name"
                      required
                      value={account.name}
                      onChange={(value) =>
                        updateAccount(index, { name: value })
                      }
                      onBlur={() => markTouched(`accounts.${index}.name`)}
                      error={errorFor(`accounts.${index}.name`)}
                    />
                  </div>

                  <div className={styles.row}>
                    <TextField
                      path={`accounts.${index}.vehicle`}
                      label="Vehicle or product (optional)"
                      value={account.vehicle}
                      onChange={(value) =>
                        updateAccount(index, { vehicle: value })
                      }
                      onBlur={() => markTouched(`accounts.${index}.vehicle`)}
                      error={errorFor(`accounts.${index}.vehicle`)}
                      hint="For display and debt-rollover matching; no tax meaning."
                    />
                    <TextField
                      path={`accounts.${index}.startBalance`}
                      label="Starting balance"
                      required
                      value={account.startBalance}
                      inputMode="decimal"
                      onChange={(value) =>
                        updateAccount(index, { startBalance: value })
                      }
                      onBlur={() =>
                        markTouched(`accounts.${index}.startBalance`)
                      }
                      error={errorFor(`accounts.${index}.startBalance`)}
                    />
                  </div>

                  <div className={styles.row}>
                    <TextField
                      path={`accounts.${index}.monthlyContribution`}
                      label="Monthly contribution"
                      value={account.monthlyContribution}
                      inputMode="decimal"
                      onChange={(value) =>
                        updateAccount(index, {
                          monthlyContribution: value,
                        })
                      }
                      onBlur={() =>
                        markTouched(
                          `accounts.${index}.monthlyContribution`,
                        )
                      }
                      error={errorFor(
                        `accounts.${index}.monthlyContribution`,
                      )}
                      hint="Modelled monthly until retirement; drawdown applies growth and withdrawals."
                    />
                    <TextField
                      path={`accounts.${index}.annualReturn`}
                      label="Annual return (%)"
                      required
                      value={account.annualReturn}
                      inputMode="decimal"
                      onChange={(value) =>
                        updateAccount(index, { annualReturn: value })
                      }
                      onBlur={() =>
                        markTouched(`accounts.${index}.annualReturn`)
                      }
                      error={errorFor(`accounts.${index}.annualReturn`)}
                    />
                  </div>

                  {account.type === "TFSA" ? (
                    <CheckboxField
                      path={`accounts.${index}.retirement`}
                      label="This TFSA is earmarked for retirement"
                      checked={account.retirement}
                      onChange={(checked) =>
                        updateAccount(index, { retirement: checked })
                      }
                      hint="Retirement intent is separate from the account's legal type."
                    />
                  ) : null}

                  {account.type === "Non-Registered" ? (
                    <p className={styles.inlineNote}>
                      Non-Registered accounts are projection-only in v1. They
                      contribute to net worth during the pre-retirement
                      projection and are not sequenced in the drawdown.
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>

          <div className={styles.addRow}>
            <Button onClick={addAccount}>Add account</Button>
          </div>
        </FormSection>

        {(!hasDebts || !hasPensions || !hasEvents) ? (
          <aside className={styles.modules} aria-label="Add another part of your plan">
            <div>
              <p className={styles.modulesTitle}>Add another part of your plan</p>
              <p className={styles.modulesCopy}>
                Only the parts you add appear in the plan and results.
              </p>
            </div>
            <div className={styles.moduleActions}>
              {!hasDebts ? (
                <Button small onClick={addLoan}>
                  Add debt
                </Button>
              ) : null}
              {!hasPensions ? (
                <Button small onClick={addPension}>
                  Add defined-benefit pension
                </Button>
              ) : null}
              {!hasEvents ? (
                <Button
                  small
                  onClick={addEvent}
                  disabled={draft.accounts.length === 0}
                >
                  Add a dated amount
                </Button>
              ) : null}
            </div>
            {!hasEvents && draft.accounts.length === 0 ? (
              <p className={styles.moduleHint}>
                Add an account before adding a dated amount.
              </p>
            ) : null}
          </aside>
        ) : null}

        {hasDebts ? (
          <FormSection
            id="debts"
            title="Debts"
            description="Loans, a repayment strategy, and optional lump sums. Debt is shown on its own panel, never merged into net worth."
            summary={`${draft.debts.loans.length} ${
              draft.debts.loans.length === 1 ? "loan" : "loans"
            } · ${draft.debts.strategy}`}
            open={open.debts}
            onToggle={() =>
              setOpen((previous) => ({ ...previous, debts: !previous.debts }))
            }
          >
            <div className={styles.row}>
              <SelectField
                path="debts.strategy"
                label="Repayment strategy"
                value={draft.debts.strategy}
                options={[
                  { value: "Avalanche", label: "Avalanche — highest rate first" },
                  { value: "Snowball", label: "Snowball — smallest balance first" },
                ]}
                onChange={(value) =>
                  updateDebts({
                    strategy: value === "Snowball" ? "Snowball" : "Avalanche",
                  })
                }
                onBlur={() => markTouched("debts.strategy")}
                error={errorFor("debts.strategy")}
              />
              <TextField
                path="debts.monthlyTopUp"
                label="Monthly top-up"
                value={draft.debts.monthlyTopUp}
                inputMode="decimal"
                onChange={(value) =>
                  updateDebts({ monthlyTopUp: value })
                }
                onBlur={() => markTouched("debts.monthlyTopUp")}
                error={errorFor("debts.monthlyTopUp")}
                hint="Extra payment added to the debt pool."
              />
            </div>

            <CheckboxField
              path="debts.rollover.enabled"
              label="Roll freed payments into investments once debts are paid"
              checked={draft.debts.rollover.enabled}
              onChange={(checked) =>
                updateDebts({
                  rollover: { ...draft.debts.rollover, enabled: checked },
                })
              }
            />

            {draft.debts.rollover.enabled ? (
              <div className={styles.row}>
                <SelectField
                  path="debts.rollover.account"
                  label="Rollover target"
                  value={draft.debts.rollover.account}
                  options={[
                    {
                      value: "Proportional",
                      label: "Proportional — spread across accounts",
                    },
                    ...draft.accounts.map((account) => ({
                      value: account.id,
                      label: account.name.trim() || account.id,
                    })),
                    ...(draft.debts.rollover.account !== "Proportional" &&
                    !draft.accounts.some(
                      (account) =>
                        account.id === draft.debts.rollover.account,
                    )
                      ? [
                          {
                            value: draft.debts.rollover.account,
                            label: `Unknown account (${draft.debts.rollover.account})`,
                          },
                        ]
                      : []),
                  ]}
                  onChange={(value) =>
                    updateDebts({
                      rollover: { ...draft.debts.rollover, account: value },
                    })
                  }
                  onBlur={() => markTouched("debts.rollover.account")}
                  error={errorFor("debts.rollover.account")}
                  hint="An explicit target that matches no account allocates nothing."
                />
                <TextField
                  path="debts.rollover.vehicle"
                  label="Rollover vehicle match"
                  value={draft.debts.rollover.vehicle}
                  onChange={(value) =>
                    updateDebts({
                      rollover: { ...draft.debts.rollover, vehicle: value },
                    })
                  }
                  onBlur={() => markTouched("debts.rollover.vehicle")}
                  error={errorFor("debts.rollover.vehicle")}
                  hint="Use “Any” to match any vehicle."
                />
              </div>
            ) : null}

            <h3 className={styles.subheading}>Loans</h3>
            {draft.debts.loans.length === 0 ? (
              <p className={styles.inlineNote}>No loans added yet.</p>
            ) : null}
            <div className={styles.items}>
              {draft.debts.loans.map((loan, index) => {
                const title = loan.name.trim() || `Loan ${index + 1}`;
                return (
                  <article key={`${loan.id}-${index}`} className={styles.item}>
                    <ItemHeader
                      title={title}
                      badge="Loan"
                      onRemove={() => removeLoan(index)}
                      removeLabel={`Remove loan ${title}`}
                    />
                    <div className={styles.row}>
                      <TextField
                        path={`debts.loans.${index}.name`}
                        label="Loan name"
                        required
                        value={loan.name}
                        onChange={(value) =>
                          updateLoan(index, { name: value })
                        }
                        onBlur={() =>
                          markTouched(`debts.loans.${index}.name`)
                        }
                        error={errorFor(`debts.loans.${index}.name`)}
                      />
                      <TextField
                        path={`debts.loans.${index}.balance`}
                        label="Balance"
                        required
                        value={loan.balance}
                        inputMode="decimal"
                        onChange={(value) =>
                          updateLoan(index, { balance: value })
                        }
                        onBlur={() =>
                          markTouched(`debts.loans.${index}.balance`)
                        }
                        error={errorFor(`debts.loans.${index}.balance`)}
                      />
                    </div>
                    <div className={styles.row}>
                      <TextField
                        path={`debts.loans.${index}.minPayment`}
                        label="Minimum monthly payment"
                        value={loan.minPayment}
                        inputMode="decimal"
                        onChange={(value) =>
                          updateLoan(index, { minPayment: value })
                        }
                        onBlur={() =>
                          markTouched(`debts.loans.${index}.minPayment`)
                        }
                        error={errorFor(`debts.loans.${index}.minPayment`)}
                      />
                      <TextField
                        path={`debts.loans.${index}.rate`}
                        label="Interest rate (%)"
                        required
                        value={loan.rate}
                        inputMode="decimal"
                        onChange={(value) =>
                          updateLoan(index, { rate: value })
                        }
                        onBlur={() =>
                          markTouched(`debts.loans.${index}.rate`)
                        }
                        error={errorFor(`debts.loans.${index}.rate`)}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
            <div className={styles.addRow}>
              <Button onClick={addLoan}>Add loan</Button>
            </div>

            <h3 className={styles.subheading}>Lump sums</h3>
            {draft.debts.lumpSums.length === 0 ? (
              <p className={styles.inlineNote}>No lump sums added yet.</p>
            ) : null}
            <div className={styles.items}>
              {draft.debts.lumpSums.map((lumpSum, index) => (
                <article key={`${lumpSum.id}-${index}`} className={styles.item}>
                  <ItemHeader
                    title={`Lump sum ${index + 1}`}
                    badge={lumpSum.date || "Date required"}
                    onRemove={() =>
                      updateDebts({
                        lumpSums: draft.debts.lumpSums.filter(
                          (_, lumpIndex) => lumpIndex !== index,
                        ),
                      })
                    }
                    removeLabel={`Remove lump sum ${index + 1}`}
                  />
                  <div className={styles.row}>
                    <MonthField
                      path={`debts.lumpSums.${index}.date`}
                      label="Month"
                      required
                      value={lumpSum.date}
                      onChange={(value) =>
                        updateLumpSum(index, { date: value })
                      }
                      onBlur={() =>
                        markTouched(`debts.lumpSums.${index}.date`)
                      }
                      error={errorFor(`debts.lumpSums.${index}.date`)}
                      hint="YYYY-MM. Applied in the selected month; days are not modelled."
                    />
                    <TextField
                      path={`debts.lumpSums.${index}.amount`}
                      label="Amount"
                      required
                      value={lumpSum.amount}
                      inputMode="decimal"
                      onChange={(value) =>
                        updateLumpSum(index, { amount: value })
                      }
                      onBlur={() =>
                        markTouched(`debts.lumpSums.${index}.amount`)
                      }
                      error={errorFor(`debts.lumpSums.${index}.amount`)}
                    />
                  </div>
                  <SelectField
                    path={`debts.lumpSums.${index}.target`}
                    label="Apply to"
                    value={lumpSum.target ?? ""}
                    options={[
                      { value: "", label: "All debts" },
                      ...draft.debts.loans.map((loan) => ({
                        value: loan.id,
                        label: loan.name.trim() || loan.id,
                      })),
                      ...(lumpSum.target !== null &&
                      !draft.debts.loans.some(
                        (loan) => loan.id === lumpSum.target,
                      )
                        ? [
                            {
                              value: lumpSum.target,
                              label: `Unknown loan (${lumpSum.target})`,
                            },
                          ]
                        : []),
                    ]}
                    onChange={(value) =>
                      updateLumpSum(index, {
                        target: value === "" ? null : value,
                      })
                    }
                    onBlur={() =>
                      markTouched(`debts.lumpSums.${index}.target`)
                    }
                    error={errorFor(`debts.lumpSums.${index}.target`)}
                  />
                </article>
              ))}
            </div>
            <div className={styles.addRow}>
              <Button onClick={addLumpSum}>Add lump sum</Button>
            </div>
          </FormSection>
        ) : null}

        {hasPensions ? (
          <FormSection
            id="pensions"
            title="Defined-benefit pensions"
            description="Defined-benefit income, including an optional bridge benefit and CPI indexing."
            summary={`${draft.pensions.length} ${
              draft.pensions.length === 1 ? "pension" : "pensions"
            }`}
            open={open.pensions}
            onToggle={() =>
              setOpen((previous) => ({
                ...previous,
                pensions: !previous.pensions,
              }))
            }
          >
            <div className={styles.items}>
              {draft.pensions.map((pension, index) => {
                const title =
                  pension.name.trim() || `Pension ${index + 1}`;
                return (
                  <article key={`${pension.id}-${index}`} className={styles.item}>
                    <ItemHeader
                      title={title}
                      badge="Defined benefit"
                      onRemove={() =>
                        update({
                          ...draft,
                          pensions: draft.pensions.filter(
                            (_, pensionIndex) => pensionIndex !== index,
                          ),
                        })
                      }
                      removeLabel={`Remove pension ${title}`}
                    />
                    <div className={styles.row}>
                      <TextField
                        path={`pensions.${index}.name`}
                        label="Pension name"
                        required
                        value={pension.name}
                        onChange={(value) =>
                          updatePension(index, { name: value })
                        }
                        onBlur={() =>
                          markTouched(`pensions.${index}.name`)
                        }
                        error={errorFor(`pensions.${index}.name`)}
                      />
                      <TextField
                        path={`pensions.${index}.startAge`}
                        label="Start age"
                        required
                        value={pension.startAge}
                        inputMode="numeric"
                        onChange={(value) =>
                          updatePension(index, { startAge: value })
                        }
                        onBlur={() =>
                          markTouched(`pensions.${index}.startAge`)
                        }
                        error={errorFor(`pensions.${index}.startAge`)}
                      />
                    </div>
                    <div className={styles.row}>
                      <TextField
                        path={`pensions.${index}.annualBenefit`}
                        label="Annual benefit"
                        required
                        value={pension.annualBenefit}
                        inputMode="decimal"
                        onChange={(value) =>
                          updatePension(index, { annualBenefit: value })
                        }
                        onBlur={() =>
                          markTouched(`pensions.${index}.annualBenefit`)
                        }
                        error={errorFor(`pensions.${index}.annualBenefit`)}
                      />
                      <TextField
                        path={`pensions.${index}.bridgeTo65`}
                        label="Bridge to 65 (annual)"
                        value={pension.bridgeTo65}
                        inputMode="decimal"
                        onChange={(value) =>
                          updatePension(index, { bridgeTo65: value })
                        }
                        onBlur={() =>
                          markTouched(`pensions.${index}.bridgeTo65`)
                        }
                        error={errorFor(`pensions.${index}.bridgeTo65`)}
                      />
                    </div>
                    <TextField
                      path={`pensions.${index}.indexingShare`}
                      label="Indexing share of CPI (%)"
                      required
                      value={pension.indexingShare}
                      inputMode="decimal"
                      onChange={(value) =>
                        updatePension(index, { indexingShare: value })
                      }
                      onBlur={() =>
                        markTouched(`pensions.${index}.indexingShare`)
                      }
                      error={errorFor(`pensions.${index}.indexingShare`)}
                    />
                  </article>
                );
              })}
            </div>
            <div className={styles.addRow}>
              <Button onClick={addPension}>Add pension</Button>
            </div>
          </FormSection>
        ) : null}

        {hasEvents ? (
          <FormSection
            id="events"
            title="Dated contributions & withdrawals"
            description="Positive amounts add to the account; negative amounts withdraw."
            summary={`${draft.events.length} ${
              draft.events.length === 1 ? "dated amount" : "dated amounts"
            }`}
            open={open.events}
            onToggle={() =>
              setOpen((previous) => ({ ...previous, events: !previous.events }))
            }
          >
            <div className={styles.items}>
              {draft.events.map((event, index) => (
                <article key={`${event.id}-${index}`} className={styles.item}>
                  <ItemHeader
                    title={`Dated amount ${index + 1}`}
                    badge={event.date || "Date required"}
                    onRemove={() =>
                      update({
                        ...draft,
                        events: draft.events.filter(
                          (_, eventIndex) => eventIndex !== index,
                        ),
                      })
                    }
                    removeLabel={`Remove dated amount ${index + 1}`}
                  />
                  <div className={styles.row}>
                    <MonthField
                      path={`events.${index}.date`}
                      label="Month"
                      required
                      value={event.date}
                      onChange={(value) =>
                        updateEvent(index, { date: value })
                      }
                      onBlur={() =>
                        markTouched(`events.${index}.date`)
                      }
                      error={errorFor(`events.${index}.date`)}
                      hint="YYYY-MM. Applied in the selected month; days are not modelled."
                    />
                    <TextField
                      path={`events.${index}.amount`}
                      label="Amount"
                      required
                      value={event.amount}
                      inputMode="decimal"
                      onChange={(value) =>
                        updateEvent(index, { amount: value })
                      }
                      onBlur={() =>
                        markTouched(`events.${index}.amount`)
                      }
                      error={errorFor(`events.${index}.amount`)}
                      hint="Positive adds; negative withdraws."
                    />
                  </div>
                  <SelectField
                    path={`events.${index}.account`}
                    label="Account"
                    value={event.account}
                    placeholder="Choose an account"
                    options={draft.accounts.map((account) => ({
                      value: account.id,
                      label: account.name.trim() || account.id,
                    }))}
                    onChange={(value) =>
                      updateEvent(index, { account: value })
                    }
                    onBlur={() =>
                      markTouched(`events.${index}.account`)
                    }
                    error={errorFor(`events.${index}.account`)}
                    hint="Choose the account this amount belongs to."
                  />
                </article>
              ))}
            </div>
            <div className={styles.addRow}>
              <Button onClick={addEvent} disabled={draft.accounts.length === 0}>
                Add event
              </Button>
            </div>
          </FormSection>
        ) : null}

        <div className={styles.formActions}>
          <Button variant="primary" type="submit">
            View results
          </Button>
          <Button variant="quiet" onClick={onBackToGallery}>
            Back to samples
          </Button>
          {evaluation.warnings.length > 0 ? (
            <p className={styles.formWarning}>
              {evaluation.warnings.length}{" "}
              {evaluation.warnings.length === 1
                ? "warning is"
                : "warnings are"}{" "}
              shown above.
            </p>
          ) : null}
        </div>
      </form>
    </AppShell>
  );
}
