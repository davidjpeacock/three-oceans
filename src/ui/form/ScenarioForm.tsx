import { useEffect, useRef, useState, type ReactNode } from "react";

import {
  ACCOUNT_TYPES,
  LIF_JURISDICTIONS,
  PROVINCE_CODES,
  TAGLINE_MAX_LENGTH,
  accountAllowsContributions,
  type AccountType,
  type LifJurisdiction,
  type ProvinceCode,
} from "../../schema/scenario";
import { AppShell } from "../app/AppShell";
import { Button } from "../app/Button";
import { ConfirmDialog } from "../app/ConfirmDialog";
import { FileActions } from "../app/FileActions";
import { SectionNav } from "../app/SectionNav";
import type { AutosaveState, LastFileState } from "../app/planStatus";
import { dcCapReachedMonth } from "../../model/contributions";
import {
  PAYMENT_FREQUENCIES,
  SALARY_FREQUENCIES,
  monthlyPaymentEquivalent,
  paymentsPerYear,
  type IncomeUnit,
  type PaymentFrequency,
  type SalaryFrequency,
} from "../../model/payments";
import { projectionStartMonth } from "../../model/parse";
import {
  CPP_QPP_MAX_2026,
  OAS_MAX_2026,
} from "../../model/tax-config";
import { useFormatters, useMessages } from "../i18n/context";
import { problemDetail } from "../i18n/problems";
import { PlanStatus } from "./PlanStatus";
import {
  draftAccountEntersDrawdown,
  draftHasDrawdown,
  fieldId,
  fieldLabel,
  dcContributionPreview,
  contributionMonthly,
  convertIncomeUnitText,
  convertLoanTermText,
  convertSalaryFrequencyText,
  incomeAnnualValue,
  loanDerivedPayment,
  loanPreviewPayment,
  loanTermFromCurrentPayment,
  moneyInputText,
  percentInputText,
  salaryAnnualValue,
  newAccountDraft,
  newEventDraft,
  newHomePurchaseDraft,
  newLoanDraft,
  newLumpSumDraft,
  newOneOffExpenseDraft,
  newPensionDraft,
  newPersonDraft,
  newProvincialSupportDraft,
  newTransferDraft,
  nextDraftId,
  partnerAssetCounts,
  removeAccountFromDraft,
  removeLoanFromDraft,
  retirementAllocationPreview,
  sectionForPath,
  type AccountDraft,
  type EventDraft,
  type FormEvaluation,
  type FormSectionId,
  type HomePurchaseDraft,
  type LoanDraft,
  type LumpSumDraft,
  type OneOffExpenseDraft,
  type PensionDraft,
  type PersonDraft,
  type PlanDraft,
  type ProvincialDisabilitySupportDraft,
  type TransferDraft,
} from "./draft";
import styles from "./ScenarioForm.module.css";

type ScenarioFormProps = {
  readonly draft: PlanDraft;
  readonly evaluation: FormEvaluation;
  readonly today: string;
  readonly autosave: AutosaveState;
  readonly lastFile: LastFileState;
  readonly notice?: ReactNode;
  readonly primaryNav?: ReactNode;
  readonly onOpenAbout?: (() => void) | undefined;
  readonly focusIdentity?: boolean;
  readonly onFocusIdentityHandled?: () => void;
  readonly onDraftChange: (draft: PlanDraft) => void;
  readonly onViewResults: () => void;
  readonly onBackToGallery: () => void;
  readonly onExport: () => void;
  readonly onImport: (file: File) => void;
};

type PendingConfirm = {
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly onConfirm: () => void;
};

type RoundingNote = {
  readonly kind: "annual" | "monthly";
  readonly previous: number;
  readonly current: number;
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
  readonly maxLength?: number;
  readonly spellCheck?: boolean;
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
  maxLength,
  spellCheck = false,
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
        maxLength={maxLength}
        required={required}
        autoComplete="off"
        spellCheck={spellCheck}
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
  onOpenAbout,
  focusIdentity = false,
  onFocusIdentityHandled,
  onDraftChange,
  onViewResults,
  onBackToGallery,
  onExport,
  onImport,
}: ScenarioFormProps) {
  const messages = useMessages();
  const copy = messages.form;
  const format = useFormatters();
  const contributionBasisOptions = [
    { value: "Dollars", label: copy.options.dollars },
    { value: "Percent", label: copy.options.percentOfSalary },
  ];
  const paymentFrequencyOptions = PAYMENT_FREQUENCIES.map((frequency) => ({
    value: frequency,
    label: {
      Monthly: copy.options.frequencyMonthly,
      SemiMonthly: copy.options.frequencySemiMonthly,
      BiWeekly: copy.options.frequencyBiWeekly,
      Weekly: copy.options.frequencyWeekly,
    }[frequency],
  }));
  const salaryFrequencyOptions = SALARY_FREQUENCIES.map((frequency) => ({
    value: frequency,
    label: {
      Annual: copy.options.frequencyAnnual,
      Monthly: copy.options.frequencyMonthly,
      SemiMonthly: copy.options.frequencySemiMonthly,
      BiWeekly: copy.options.frequencyBiWeekly,
      Weekly: copy.options.frequencyWeekly,
    }[frequency],
  }));
  const incomeUnitOptions = [
    { value: "Monthly", label: copy.options.unitMonthly },
    { value: "Annual", label: copy.options.unitAnnual },
  ];
  const paymentModeOptions = [
    { value: "Payment", label: copy.options.paymentModePayment },
    { value: "Term", label: copy.options.paymentModeTerm },
  ];
  const termUnitOptions = [
    { value: "Years", label: copy.options.years },
    { value: "Months", label: copy.options.months },
  ];
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [attempted, setAttempted] = useState(false);
  const [open, setOpen] = useState<Record<FormSectionId, boolean>>({
    identity: true,
    assumptions: true,
    accounts: true,
    debts: true,
    pensions: true,
    disability: true,
    expenses: true,
    events: true,
    home: true,
  });
  const [focusSummary, setFocusSummary] = useState(false);
  const [roundingNotes, setRoundingNotes] = useState<
    Record<string, RoundingNote>
  >({});
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(
    null,
  );
  const summaryRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!focusSummary || !summaryRef.current) return;
    summaryRef.current.focus();
    setFocusSummary(false);
  }, [focusSummary]);

  useEffect(() => {
    if (!focusIdentity) return;
    document.getElementById(fieldId("household.persons.0.birthDate"))?.focus();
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

  function setRoundingNote(
    key: string,
    kind: "annual" | "monthly",
    previous: number | null,
    current: number | null,
  ): void {
    setRoundingNotes((notes) => {
      if (
        previous === null ||
        current === null ||
        Math.abs(previous - current) < 0.005
      ) {
        if (notes[key] === undefined) return notes;
        const next = { ...notes };
        delete next[key];
        return next;
      }
      return { ...notes, [key]: { kind, previous, current } };
    });
  }

  function clearRoundingNote(key: string): void {
    setRoundingNotes((notes) => {
      if (notes[key] === undefined) return notes;
      const next = { ...notes };
      delete next[key];
      return next;
    });
  }

  function roundingHint(key: string, base: string): string {
    const note = roundingNotes[key];
    if (!note) return base;
    const text =
      note.kind === "annual"
        ? copy.hints.roundedAnnual(
            format.moneyExact(note.previous),
            format.moneyExact(note.current),
          )
        : copy.hints.roundedMonthly(
            format.moneyExact(note.previous),
            format.moneyExact(note.current),
          );
    return base ? `${base} ${text}` : text;
  }

  function update(next: PlanDraft): void {
    onDraftChange(next);
  }

  function updateHousehold(
    patch: Partial<PlanDraft["household"]>,
  ): void {
    update({ ...draft, household: { ...draft.household, ...patch } });
  }

  function updatePerson(
    index: number,
    patch: Partial<PersonDraft>,
  ): void {
    updateHousehold({
      persons: draft.household.persons.map((person, personIndex) =>
        personIndex === index ? { ...person, ...patch } : person,
      ),
    });
  }

  function updateProvince(province: ProvinceCode): void {
    const previous = draft.household.province;
    updateHousehold({
      province,
      persons: draft.household.persons.map((person) => {
        const shouldFollow =
          !person.lifJurisdiction || person.lifJurisdiction === previous;
        return shouldFollow
          ? { ...person, lifJurisdiction: province }
          : person;
      }),
    });
  }

  function addPartner(): void {
    if (draft.household.persons.length > 1) return;
    const partner = newPersonDraft("person_2");
    if (draft.household.province) {
      partner.lifJurisdiction = draft.household.province;
    }
    updateHousehold({
      pensionSplit: {
        ...draft.household.pensionSplit,
        enabled: false,
        fromPersonId: "person_1",
        toPersonId: partner.id,
      },
      survivor: {
        spendingPercent: "70",
        cppSurvivorPercent: "0",
      },
      persons: [...draft.household.persons, partner],
    });
    setOpen((previous) => ({ ...previous, identity: true }));
  }

  function removePartner(): void {
    const partner = draft.household.persons[1];
    if (!partner) return;
    setPendingConfirm({
      title: copy.removePartnerTitle,
      description: copy.removePartnerConfirm,
      confirmLabel: copy.removePartnerAction,
      onConfirm: () => {
        update({
          ...draft,
          household: {
            ...draft.household,
            pensionSplit: {
              ...draft.household.pensionSplit,
              enabled: false,
              fromPersonId: "person_1",
              toPersonId: "person_2",
            },
            survivor: null,
            persons: [draft.household.persons[0]!],
          },
          accounts: draft.accounts.map((account) =>
            account.contributor === partner.id
              ? { ...account, contributor: "" }
              : account,
          ),
        });
        setTouched(new Set());
      },
    });
  }

  function updatePlan(
    patch: Partial<Pick<PlanDraft, "name" | "tagline">>,
  ): void {
    update({ ...draft, ...patch });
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

  function setLoanPaymentMode(
    index: number,
    mode: "Payment" | "Term",
  ): void {
    const loan = draft.debts.loans[index];
    if (!loan || loan.paymentMode === mode) return;
    if (mode === "Term") {
      const term = loanTermFromCurrentPayment(loan);
      updateLoan(index, {
        paymentMode: "Term",
        ...(term ?? {
          amortizationTerm: "25",
          termUnit: "Years" as const,
        }),
      });
      return;
    }
    const derived = loanDerivedPayment(loan);
    updateLoan(index, {
      paymentMode: "Payment",
      ...(derived === null
        ? {}
        : { paymentAmount: moneyInputText(derived) }),
    });
  }

  function setLoanTermUnit(
    index: number,
    unit: "Years" | "Months",
  ): void {
    const loan = draft.debts.loans[index];
    if (!loan || loan.termUnit === unit) return;
    updateLoan(index, {
      termUnit: unit,
      amortizationTerm: convertLoanTermText(
        loan.amortizationTerm,
        loan.termUnit,
        unit,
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

  function updateProvincialSupport(
    index: number,
    patch: Partial<ProvincialDisabilitySupportDraft>,
  ): void {
    update({
      ...draft,
      provincialDisabilitySupports: draft.provincialDisabilitySupports.map(
        (support, supportIndex) =>
          supportIndex === index ? { ...support, ...patch } : support,
      ),
    });
  }

  function setIncomeUnit(
    index: number,
    field: "cpp" | "oas",
    unit: IncomeUnit,
  ): void {
    const person = draft.household.persons[index];
    if (!person) return;
    const raw =
      field === "cpp" ? person.cppBaseAt65 : person.oasBaseAt65;
    const oldUnit = field === "cpp" ? person.cppUnit : person.oasUnit;
    const converted = convertIncomeUnitText(raw, oldUnit, unit);
    const key = `household.persons.${index}.${
      field === "cpp" ? "cppUnit" : "oasUnit"
    }`;
    setRoundingNote(
      key,
      "annual",
      incomeAnnualValue(raw, oldUnit),
      incomeAnnualValue(converted, unit),
    );
    updatePerson(
      index,
      field === "cpp"
        ? { cppUnit: unit, cppBaseAt65: converted }
        : { oasUnit: unit, oasBaseAt65: converted },
    );
  }

  function setCppDisabilityUnit(index: number, unit: IncomeUnit): void {
    const person = draft.household.persons[index];
    if (!person) return;
    const converted = convertIncomeUnitText(
      person.cppDisabilityAmount,
      person.cppDisabilityUnit,
      unit,
    );
    setRoundingNote(
      `household.persons.${index}.cppDisabilityUnit`,
      "annual",
      incomeAnnualValue(
        person.cppDisabilityAmount,
        person.cppDisabilityUnit,
      ),
      incomeAnnualValue(converted, unit),
    );
    updatePerson(index, {
      cppDisabilityUnit: unit,
      cppDisabilityAmount: converted,
    });
  }

  function setDesiredIncomeUnit(unit: IncomeUnit): void {
    const converted = convertIncomeUnitText(
      draft.assumptions.desiredAfterTaxIncome,
      draft.assumptions.desiredIncomeUnit,
      unit,
    );
    setRoundingNote(
      "assumptions.desiredIncomeUnit",
      "annual",
      incomeAnnualValue(
        draft.assumptions.desiredAfterTaxIncome,
        draft.assumptions.desiredIncomeUnit,
      ),
      incomeAnnualValue(converted, unit),
    );
    updateAssumptions({
      desiredIncomeUnit: unit,
      desiredAfterTaxIncome: converted,
    });
  }

  function setPensionUnit(index: number, unit: IncomeUnit): void {
    const pension = draft.pensions[index];
    if (!pension) return;
    const converted = convertIncomeUnitText(
      pension.benefitAmount,
      pension.pensionUnit,
      unit,
    );
    setRoundingNote(
      `pensions.${index}.pensionUnit`,
      "annual",
      incomeAnnualValue(pension.benefitAmount, pension.pensionUnit),
      incomeAnnualValue(converted, unit),
    );
    updatePension(index, {
      pensionUnit: unit,
      benefitAmount: converted,
      bridgeTo65: convertIncomeUnitText(
        pension.bridgeTo65,
        pension.pensionUnit,
        unit,
      ),
    });
  }

  function setProvincialSupportUnit(
    index: number,
    unit: IncomeUnit,
  ): void {
    const support = draft.provincialDisabilitySupports[index];
    if (!support) return;
    const converted = convertIncomeUnitText(
      support.benefitAmount,
      support.benefitUnit,
      unit,
    );
    setRoundingNote(
      `provincialDisabilitySupports.${index}.benefitUnit`,
      "annual",
      incomeAnnualValue(support.benefitAmount, support.benefitUnit),
      incomeAnnualValue(converted, unit),
    );
    updateProvincialSupport(index, {
      benefitUnit: unit,
      benefitAmount: converted,
    });
  }

  function setSalaryFrequency(
    index: number,
    frequency: SalaryFrequency,
  ): void {
    const account = draft.accounts[index];
    if (!account) return;
    clearRoundingNote(`accounts.${index}.contributionBasis`);
    const converted = convertSalaryFrequencyText(
      account.pensionableEarnings,
      account.salaryFrequency,
      frequency,
    );
    setRoundingNote(
      `accounts.${index}.salaryFrequency`,
      "annual",
      salaryAnnualValue(
        account.pensionableEarnings,
        account.salaryFrequency,
      ),
      salaryAnnualValue(converted, frequency),
    );
    updateAccount(index, {
      salaryFrequency: frequency,
      pensionableEarnings: converted,
    });
  }

  function setTopUpFrequency(frequency: PaymentFrequency): void {
    const converted = convertSalaryFrequencyText(
      draft.debts.topUpAmount,
      draft.debts.topUpFrequency,
      frequency,
    );
    setRoundingNote(
      "debts.topUpFrequency",
      "monthly",
      contributionMonthly(
        draft.debts.topUpAmount,
        draft.debts.topUpFrequency,
      ),
      contributionMonthly(converted, frequency),
    );
    updateDebts({
      topUpFrequency: frequency,
      topUpAmount: converted,
    });
  }

  function setContributionBasis(
    index: number,
    basis: "Dollars" | "Percent",
  ): void {
    const account = draft.accounts[index];
    if (!account || account.contributionBasis === basis) return;
    const flows = dcContributionPreview(account);
    const key = `accounts.${index}.contributionBasis`;
    if (!flows) {
      clearRoundingNote(key);
      updateAccount(index, { contributionBasis: basis });
      return;
    }

    const annualSalary =
      salaryAnnualValue(
        account.pensionableEarnings,
        account.salaryFrequency,
      ) ?? 0;
    const previousMonthly = flows.employeeMonthly + flows.employerMonthly;

    if (basis === "Percent") {
      if (annualSalary <= 0) {
        clearRoundingNote(key);
        updateAccount(index, {
          contributionBasis: "Percent",
          employeeContributionPercent: "",
          employerContributionPercent: "",
        });
        return;
      }
      const employeeText = percentInputText(
        (flows.employeeMonthly * 12) / annualSalary,
      );
      const employerText = percentInputText(
        (flows.employerMonthly * 12) / annualSalary,
      );
      const currentMonthly =
        (annualSalary * (Number(employeeText) / 100)) / 12 +
        (annualSalary * (Number(employerText) / 100)) / 12;
      setRoundingNote(
        key,
        "monthly",
        previousMonthly,
        currentMonthly,
      );
      updateAccount(index, {
        contributionBasis: "Percent",
        employeeContributionPercent: employeeText,
        employerContributionPercent: employerText,
      });
      return;
    }

    const payments = paymentsPerYear(account.contributionFrequency);
    const employeeText = moneyInputText(
      (flows.employeeMonthly * 12) / payments,
    );
    const employerText = moneyInputText(
      (flows.employerMonthly * 12) / payments,
    );
    const currentMonthly =
      (contributionMonthly(
        employeeText,
        account.contributionFrequency,
      ) ?? 0) +
      (contributionMonthly(
        employerText,
        account.contributionFrequency,
      ) ?? 0);
    setRoundingNote(key, "monthly", previousMonthly, currentMonthly);
    updateAccount(index, {
      contributionBasis: "Dollars",
      contributionAmount: employeeText,
      employerContributionAmount: employerText,
    });
  }

  function updateOneOffExpense(
    index: number,
    patch: Partial<OneOffExpenseDraft>,
  ): void {
    update({
      ...draft,
      oneOffExpenses: draft.oneOffExpenses.map((expense, expenseIndex) =>
        expenseIndex === index ? { ...expense, ...patch } : expense,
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

  function updateTransfer(index: number, patch: Partial<TransferDraft>): void {
    update({
      ...draft,
      transfers: draft.transfers.map((transfer, transferIndex) =>
        transferIndex === index ? { ...transfer, ...patch } : transfer,
      ),
    });
  }

  function updateHomePurchase(
    index: number,
    patch: Partial<HomePurchaseDraft>,
  ): void {
    update({
      ...draft,
      homePurchases: draft.homePurchases.map((purchase, purchaseIndex) => {
        if (purchaseIndex !== index) return purchase;
        const next = { ...purchase, ...patch };
        if (patch.program && patch.program !== purchase.program) {
          const options =
            patch.program === "HBP"
              ? draft.accounts.filter((account) => account.type === "RRSP")
              : draft.accounts.filter((account) => account.type === "FHSA");
          next.account = options[0]?.id ?? "";
          next.repaymentAccount = "";
        }
        return next;
      }),
    });
  }

  function addTransfer(): void {
    const accounts = draft.accounts;
    if (accounts.length === 0) return;
    const id = nextDraftId(
      "t",
      draft.transfers.map((transfer) => transfer.id),
    );
    const from =
      accounts.find(
        (account) => account.type === "FHSA" || account.type === "RRSP",
      ) ?? accounts[0];
    if (!from) return;
    const to =
      accounts.find(
        (account) =>
          account.id !== from.id &&
          (account.type === "RRSP" ||
            account.type === "RRIF" ||
            account.type === "FHSA"),
      ) ?? from;
    update({
      ...draft,
      transfers: [
        ...draft.transfers,
        { ...newTransferDraft(id, from.id), toAccount: to.id },
      ],
    });
    setOpen((previous) => ({ ...previous, home: true }));
  }

  function addHomePurchase(program: "HBP" | "FHSA"): void {
    const options =
      program === "HBP"
        ? draft.accounts.filter((account) => account.type === "RRSP")
        : draft.accounts.filter((account) => account.type === "FHSA");
    const account = options[0];
    if (!account) return;
    const id = nextDraftId(
      "h",
      draft.homePurchases.map((purchase) => purchase.id),
    );
    update({
      ...draft,
      homePurchases: [
        ...draft.homePurchases,
        newHomePurchaseDraft(id, program, account.id),
      ],
    });
    setOpen((previous) => ({ ...previous, home: true }));
  }

  function addAccount(): void {
    const id = nextDraftId(
      "a",
      draft.accounts.map((account) => account.id),
    );
    update({ ...draft, accounts: [...draft.accounts, newAccountDraft(id)] });
    setOpen((previous) => ({ ...previous, accounts: true }));
  }

  function confirmPending(): void {
    const action = pendingConfirm;
    setPendingConfirm(null);
    action?.onConfirm();
  }

  function removeAccount(index: number): void {
    const account = draft.accounts[index];
    if (!account) return;
    const result = removeAccountFromDraft(draft, account.id);
    const apply = (): void => {
      update(result.draft);
      setTouched(new Set());
    };

    if (result.removedEvents > 0 || result.rolloverReset) {
      const linked = [
        result.removedEvents > 0
          ? copy.linkedDated(result.removedEvents)
          : "",
        result.rolloverReset ? copy.rolloverTarget : "",
      ]
        .filter(Boolean)
        .join(copy.joinAnd);
      setPendingConfirm({
        title: copy.removeAccountTitle,
        description: copy.removeAccountConfirm(linked),
        confirmLabel: copy.removeAccountAction,
        onConfirm: apply,
      });
      return;
    }

    apply();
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
    const apply = (): void => {
      update(removeLoanFromDraft(draft, loan.id));
      setTouched(new Set());
    };

    if (targeted > 0) {
      setPendingConfirm({
        title: copy.removeLoanTitle,
        description: copy.removeLoanConfirm(targeted),
        confirmLabel: copy.removeLoanAction,
        onConfirm: apply,
      });
      return;
    }

    apply();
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

  function addProvincialSupport(): void {
    const id = nextDraftId(
      "s",
      draft.provincialDisabilitySupports.map((support) => support.id),
    );
    update({
      ...draft,
      provincialDisabilitySupports: [
        ...draft.provincialDisabilitySupports,
        newProvincialSupportDraft(id),
      ],
    });
    setOpen((previous) => ({ ...previous, disability: true }));
  }

  function addOneOffExpense(): void {
    const id = nextDraftId(
      "x",
      draft.oneOffExpenses.map((expense) => expense.id),
    );
    update({
      ...draft,
      oneOffExpenses: [
        ...draft.oneOffExpenses,
        newOneOffExpenseDraft(id),
      ],
    });
    setOpen((previous) => ({ ...previous, expenses: true }));
  }

  function addEvent(): void {
    const account = draft.household.province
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

  const hasPartner = draft.household.persons.length > 1;
  const horizonHasError = evaluation.errors.some(
    (error) =>
      error.path === "assumptions.horizon.length" ||
      error.path === "assumptions.horizon.unit",
  );
  const showProjectionLength = !draftHasDrawdown(draft) || horizonHasError;
  const hasAnyRrsp = draft.accounts.some(
    (account) => account.type === "RRSP",
  );
  const partnerAssets = partnerAssetCounts(draft);
  const personAccounts = (ownerId: string) =>
    draft.accounts.filter((account) => account.owner === ownerId);
  const personHasRrsp = (ownerId: string) =>
    personAccounts(ownerId).some((account) => account.type === "RRSP");
  const personShowLiraTiming = (person: PersonDraft) =>
    personAccounts(person.id).some(
      (account) =>
        account.type === "LIRA" ||
        account.type === "LIF" ||
        (account.type === "DC" && account.conversion === "LIF"),
    ) || (Number(person.liraUnlockPercent) || 0) > 0;

  const provinceOptions = PROVINCE_CODES.map((code) => ({
    value: code,
    label: `${messages.provinces[code]} (${code})`,
  }));
  const jurisdictionOptions = LIF_JURISDICTIONS.map((code) => ({
    value: code,
    label:
      code === "FED"
        ? copy.federal
        : `${messages.provinces[code]} (${code})`,
  }));
  const personOptions = draft.household.persons.map((person, index) => ({
    value: person.id,
    label: index === 0 ? copy.people.you : copy.people.partner,
  }));
  const survivorDraft = draft.household.survivor ?? {
    spendingPercent: "70",
    cppSurvivorPercent: "0",
  };

  function renderPersonFields(
    person: PersonDraft,
    index: number,
    options: { readonly includeProvince: boolean },
  ): ReactNode {
    const path = (field: string) =>
      `household.persons.${index}.${field}`;
    const label = (text: string) =>
      index === 0 ? text : `${copy.people.partner} · ${text}`;
    const hasRrsp = personHasRrsp(person.id);
    const showLira = personShowLiraTiming(person);

    return (
      <>
        <div className={styles.row}>
          <TextField
            path={path("birthDate")}
            label={label(copy.fields.birthDate)}
            required
            type="date"
            min="1920-01-01"
            max="2150-12-31"
            value={person.birthDate}
            onChange={(value) => updatePerson(index, { birthDate: value })}
            onBlur={() => markTouched(path("birthDate"))}
            error={errorFor(path("birthDate"))}
            hint={copy.hints.birthDate}
          />
          {options.includeProvince ? (
            <SelectField
              path="household.province"
              label={copy.fields.province}
              required
              value={draft.household.province}
              placeholder={copy.placeholders.province}
              options={provinceOptions}
              onChange={(value) => updateProvince(value as ProvinceCode)}
              onBlur={() => markTouched("household.province")}
              error={errorFor("household.province")}
              hint={copy.hints.province}
            />
          ) : (
            <SelectField
              path={path("lifJurisdiction")}
              label={label(copy.fields.lifJurisdiction)}
              required
              value={person.lifJurisdiction}
              placeholder={copy.placeholders.jurisdiction}
              options={jurisdictionOptions}
              onChange={(value) =>
                updatePerson(index, {
                  lifJurisdiction: value as LifJurisdiction,
                })
              }
              onBlur={() => markTouched(path("lifJurisdiction"))}
              error={errorFor(path("lifJurisdiction"))}
              hint={copy.hints.lifJurisdiction}
            />
          )}
        </div>

        {options.includeProvince ? (
          <div className={styles.row}>
            <SelectField
              path={path("lifJurisdiction")}
              label={label(copy.fields.lifJurisdiction)}
              required
              value={person.lifJurisdiction}
              placeholder={copy.placeholders.jurisdiction}
              options={jurisdictionOptions}
              onChange={(value) =>
                updatePerson(index, {
                  lifJurisdiction: value as LifJurisdiction,
                })
              }
              onBlur={() => markTouched(path("lifJurisdiction"))}
              error={errorFor(path("lifJurisdiction"))}
              hint={copy.hints.lifJurisdiction}
            />
            <TextField
              path={path("liraUnlockPercent")}
              label={label(copy.fields.liraUnlock)}
              value={person.liraUnlockPercent}
              inputMode="decimal"
              onChange={(value) =>
                updatePerson(index, { liraUnlockPercent: value })
              }
              onBlur={() => markTouched(path("liraUnlockPercent"))}
              error={errorFor(path("liraUnlockPercent"))}
              hint={copy.hints.liraUnlock}
            />
          </div>
        ) : (
          <div className={`${styles.row} ${styles.rowSingle}`}>
            <TextField
              path={path("liraUnlockPercent")}
              label={label(copy.fields.liraUnlock)}
              value={person.liraUnlockPercent}
              inputMode="decimal"
              onChange={(value) =>
                updatePerson(index, { liraUnlockPercent: value })
              }
              onBlur={() => markTouched(path("liraUnlockPercent"))}
              error={errorFor(path("liraUnlockPercent"))}
              hint={copy.hints.liraUnlock}
            />
          </div>
        )}

        <div className={styles.row}>
          <TextField
            path={path("planStartAge")}
            label={label(copy.fields.planStartAge)}
            required
            value={person.planStartAge}
            inputMode="numeric"
            onChange={(value) =>
              updatePerson(index, { planStartAge: value })
            }
            onBlur={() => markTouched(path("planStartAge"))}
            error={errorFor(path("planStartAge"))}
            hint={copy.hints.planStartAge}
          />
          <TextField
            path={path("planEndAge")}
            label={label(copy.fields.planEndAge)}
            required
            value={person.planEndAge}
            inputMode="numeric"
            onChange={(value) => updatePerson(index, { planEndAge: value })}
            onBlur={() => markTouched(path("planEndAge"))}
            error={errorFor(path("planEndAge"))}
            hint={copy.hints.planEndAge}
          />
        </div>

        {hasRrsp || showLira ? (
          <div className={styles.row}>
            {hasRrsp ? (
              <TextField
                path={path("rrspConversionAge")}
                label={label(copy.fields.rrspConversionAge)}
                required
                value={person.rrspConversionAge}
                inputMode="numeric"
                onChange={(value) =>
                  updatePerson(index, { rrspConversionAge: value })
                }
                onBlur={() => markTouched(path("rrspConversionAge"))}
                error={errorFor(path("rrspConversionAge"))}
                hint={copy.hints.rrspConversion}
              />
            ) : null}
            {showLira ? (
              <TextField
                path={path("liraConversionAge")}
                label={label(copy.fields.liraConversionAge)}
                required
                value={person.liraConversionAge}
                inputMode="numeric"
                onChange={(value) =>
                  updatePerson(index, { liraConversionAge: value })
                }
                onBlur={() => markTouched(path("liraConversionAge"))}
                error={errorFor(path("liraConversionAge"))}
                hint={copy.hints.liraConversion}
              />
            ) : null}
          </div>
        ) : null}
      </>
    );
  }
  const lockedRolloverTarget = draft.accounts.find(
    (account) =>
      account.id === draft.debts.rollover.account &&
      account.type === "DC" &&
      account.conversion === "LIF",
  );
  const hasDebts =
    draft.debts.loans.length > 0 ||
    draft.debts.lumpSums.length > 0 ||
    draft.debts.rollover.enabled ||
    (Number(draft.debts.topUpAmount) || 0) > 0;
  const desiredIncomeAnnual = incomeAnnualValue(
    draft.assumptions.desiredAfterTaxIncome,
    draft.assumptions.desiredIncomeUnit,
  );
  const hasPensions = draft.pensions.length > 0;
  const hasSupports = draft.provincialDisabilitySupports.length > 0;
  const hasExpenses = draft.oneOffExpenses.length > 0;
  const hasEvents = draft.events.length > 0;
  const hasFhsa = draft.accounts.some((account) => account.type === "FHSA");
  const hasHome =
    hasFhsa ||
    draft.homePurchases.length > 0 ||
    draft.transfers.length > 0;

  const navSections: Array<{
    id: FormSectionId;
    label: string;
    count?: string;
  }> = [
    {
      id: "identity",
      label: hasPartner ? copy.nav.youPartner : copy.nav.you,
    },
    { id: "assumptions", label: copy.nav.assumptions },
    {
      id: "accounts",
      label: copy.nav.accounts,
      count: draft.accounts.length > 0 ? String(draft.accounts.length) : "",
    },
    ...(hasDebts
      ? [
          {
            id: "debts" as const,
            label: copy.nav.debts,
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
            label: copy.nav.pensions,
            count: String(draft.pensions.length),
          },
        ]
      : []),
    ...(hasSupports
      ? [
          {
            id: "disability" as const,
            label: copy.nav.disability,
            count: String(draft.provincialDisabilitySupports.length),
          },
        ]
      : []),
    ...(hasExpenses
      ? [
          {
            id: "expenses" as const,
            label: copy.nav.expenses,
            count: String(draft.oneOffExpenses.length),
          },
        ]
      : []),
    ...(hasEvents
      ? [
          {
            id: "events" as const,
            label: copy.nav.datedAmounts,
            count: String(draft.events.length),
          },
        ]
      : []),
    ...(hasHome
      ? [
          {
            id: "home" as const,
            label: copy.nav.home,
            count: String(
              draft.homePurchases.length + draft.transfers.length,
            ),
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
      skipLabel={copy.skipToForm}
      primaryNav={primaryNav}
      onOpenAbout={onOpenAbout}
      actions={
        <FileActions
          onExport={onExport}
          onImport={onImport}
          exportDisabled={evaluation.errors.length > 0}
          exportHint={evaluation.errors.length > 0 ? copy.exportHint : undefined}
        />
      }
    >
      <section className={styles.hero} aria-labelledby="page-title">
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <h1 id="page-title" className={styles.title}>
          {copy.title}
        </h1>
        <p className={styles.lede}>{copy.lede}</p>
        <div className={styles.heroMeta}>
          <ul>
            <li>{copy.today(today)}</li>
            <li>{draft.household.province || copy.provinceNotSet}</li>
            <li>{copy.accountCount(draft.accounts.length)}</li>
          </ul>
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
        label={copy.navLabel}
        screenOnly
        actions={
          <>
            <Button
              small
              variant="quiet"
              aria-label={copy.backToSamples}
              onClick={onBackToGallery}
            >
              <span className={styles.backFull}>{copy.backToSamples}</span>
              <span className={styles.backCompact} aria-hidden="true">
                ← {messages.nav.samples}
              </span>
            </Button>
            <Button
              small
              variant="primary"
              type="submit"
              form="plan-form"
            >
              {copy.viewResults}
            </Button>
          </>
        }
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
            {copy.errorsHeading(visibleErrors.length)}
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
                  <strong>{fieldLabel(error.path, draft, messages)}</strong>:{" "}
                  {problemDetail(error, messages)}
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
            {copy.warningsHeading(evaluation.warnings.length)}
          </h2>
          <p>{copy.warningsIntro}</p>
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
                  <strong>{fieldLabel(warning.path, draft, messages)}</strong>:{" "}
                  {problemDetail(warning, messages)}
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
          title={
            hasPartner
              ? copy.sections.identity.titlePartner
              : copy.sections.identity.title
          }
          description={
            hasPartner
              ? copy.sections.identity.descriptionPartner
              : copy.sections.identity.description
          }
          summary={copy.sections.identity.summary(
            draft.household.province || copy.provinceNotSet,
            draft.household.persons[0]?.planStartAge || "—",
          )}
          open={open.identity}
          onToggle={() =>
            setOpen((previous) => ({ ...previous, identity: !previous.identity }))
          }
        >
          <div className={`${styles.row} ${styles.rowSingle}`}>
            <TextField
              path="name"
              label={copy.fields.planName}
              value={draft.name}
              onChange={(value) => updatePlan({ name: value })}
              onBlur={() => markTouched("name")}
              error={errorFor("name")}
              hint={copy.hints.planName}
              placeholder={copy.placeholders.planName}
              maxLength={80}
              spellCheck
            />
          </div>

          <div className={`${styles.row} ${styles.rowSingle}`}>
            <TextField
              path="tagline"
              label={copy.fields.planTagline}
              value={draft.tagline}
              onChange={(value) => updatePlan({ tagline: value })}
              onBlur={() => markTouched("tagline")}
              error={errorFor("tagline")}
              hint={copy.hints.planTagline}
              placeholder={copy.placeholders.planTagline}
              maxLength={TAGLINE_MAX_LENGTH}
              spellCheck
            />
          </div>

          {hasPartner ? (
            <>
              <div className={`${styles.row} ${styles.rowSingle}`}>
                <SelectField
                  path="household.province"
                  label={copy.fields.province}
                  required
                  value={draft.household.province}
                  placeholder={copy.placeholders.province}
                  options={provinceOptions}
                  onChange={(value) =>
                    updateProvince(value as ProvinceCode)
                  }
                  onBlur={() => markTouched("household.province")}
                  error={errorFor("household.province")}
                  hint={copy.hints.province}
                />
              </div>

              <div className={styles.items}>
                {draft.household.persons.map((person, index) => (
                  <article
                    key={person.id}
                    className={styles.item}
                    aria-labelledby={`person-${index}-heading`}
                  >
                    <header className={styles.itemHeader}>
                      <div className={styles.itemTitle}>
                        <h3 id={`person-${index}-heading`}>
                          {index === 0
                            ? copy.people.you
                            : copy.people.partner}
                        </h3>
                      </div>
                      {index === 1 &&
                      partnerAssets.accounts === 0 &&
                      partnerAssets.pensions === 0 ? (
                        <Button
                          small
                          variant="quiet"
                          onClick={removePartner}
                          aria-label={copy.buttons.removePartner}
                        >
                          Remove
                        </Button>
                      ) : null}
                    </header>
                    {renderPersonFields(person, index, {
                      includeProvince: false,
                    })}
                    {index === 1 &&
                    (partnerAssets.accounts > 0 ||
                      partnerAssets.pensions > 0) ? (
                      <p className={styles.inlineNote}>
                        {copy.hints.partnerOwnsAssets(
                          partnerAssets.accounts,
                          partnerAssets.pensions,
                        )}
                      </p>
                    ) : null}
                  </article>
                ))}

                <div className={styles.item}>
                  <header className={styles.itemHeader}>
                    <div className={styles.itemTitle}>
                      <h3>{copy.fields.pensionSplitTitle}</h3>
                    </div>
                  </header>
                  <CheckboxField
                    path="household.pensionSplit.enabled"
                    label={copy.fields.pensionSplit}
                    checked={draft.household.pensionSplit.enabled}
                    onChange={(checked) =>
                      updateHousehold({
                        pensionSplit: {
                          ...draft.household.pensionSplit,
                          enabled: checked,
                        },
                      })
                    }
                    hint={copy.hints.pensionSplit}
                  />
                  {draft.household.pensionSplit.enabled ? (
                    <>
                      <div className={styles.row}>
                        <SelectField
                          path="household.pensionSplit.fromPersonId"
                          label={copy.fields.pensionSplitFrom}
                          value={draft.household.pensionSplit.fromPersonId}
                          options={personOptions}
                          onChange={(value) => {
                            const other =
                              draft.household.persons.find(
                                (person) => person.id !== value,
                              )?.id ?? value;
                            updateHousehold({
                              pensionSplit: {
                                ...draft.household.pensionSplit,
                                fromPersonId: value,
                                toPersonId:
                                  draft.household.pensionSplit.toPersonId ===
                                  value
                                    ? other
                                    : draft.household.pensionSplit.toPersonId,
                              },
                            });
                          }}
                          onBlur={() =>
                            markTouched(
                              "household.pensionSplit.fromPersonId",
                            )
                          }
                          error={errorFor(
                            "household.pensionSplit.fromPersonId",
                          )}
                        />
                        <SelectField
                          path="household.pensionSplit.toPersonId"
                          label={copy.fields.pensionSplitTo}
                          value={draft.household.pensionSplit.toPersonId}
                          options={personOptions.filter(
                            (option) =>
                              option.value !==
                              draft.household.pensionSplit.fromPersonId,
                          )}
                          onChange={(value) =>
                            updateHousehold({
                              pensionSplit: {
                                ...draft.household.pensionSplit,
                                toPersonId: value,
                              },
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              "household.pensionSplit.toPersonId",
                            )
                          }
                          error={errorFor(
                            "household.pensionSplit.toPersonId",
                          )}
                        />
                      </div>
                      <div className={`${styles.row} ${styles.rowSingle}`}>
                        <TextField
                          path="household.pensionSplit.percent"
                          label={copy.fields.pensionSplitPercent}
                          required
                          value={draft.household.pensionSplit.percent}
                          inputMode="decimal"
                          onChange={(value) =>
                            updateHousehold({
                              pensionSplit: {
                                ...draft.household.pensionSplit,
                                percent: value,
                              },
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              "household.pensionSplit.percent",
                            )
                          }
                          error={errorFor(
                            "household.pensionSplit.percent",
                          )}
                          hint={copy.hints.pensionSplit}
                        />
                      </div>
                    </>
                  ) : null}
                </div>

                <div className={styles.item}>
                  <header className={styles.itemHeader}>
                    <div className={styles.itemTitle}>
                      <h3>{copy.fields.survivorTitle}</h3>
                    </div>
                  </header>
                  <div className={styles.row}>
                    <TextField
                      path="household.survivor.spendingPercent"
                      label={copy.fields.survivorSpending}
                      required
                      value={survivorDraft.spendingPercent}
                      inputMode="decimal"
                      onChange={(value) =>
                        updateHousehold({
                          survivor: {
                            ...survivorDraft,
                            spendingPercent: value,
                          },
                        })
                      }
                      onBlur={() =>
                        markTouched(
                          "household.survivor.spendingPercent",
                        )
                      }
                      error={errorFor(
                        "household.survivor.spendingPercent",
                      )}
                    />
                    <TextField
                      path="household.survivor.cppSurvivorPercent"
                      label={copy.fields.cppSurvivor}
                      required
                      value={survivorDraft.cppSurvivorPercent}
                      inputMode="decimal"
                      onChange={(value) =>
                        updateHousehold({
                          survivor: {
                            ...survivorDraft,
                            cppSurvivorPercent: value,
                          },
                        })
                      }
                      onBlur={() =>
                        markTouched(
                          "household.survivor.cppSurvivorPercent",
                        )
                      }
                      error={errorFor(
                        "household.survivor.cppSurvivorPercent",
                      )}
                    />
                  </div>
                  <p className={styles.inlineNote}>
                    {copy.hints.survivor}
                  </p>
                </div>
              </div>
            </>
          ) : (
            renderPersonFields(draft.household.persons[0]!, 0, {
              includeProvince: true,
            })
          )}

          {!hasPartner ? (
            <>
              <div className={styles.addRow}>
                <Button onClick={addPartner}>
                  {copy.buttons.addPartner}
                </Button>
              </div>
              <p className={styles.inlineNote}>{copy.hints.addPartner}</p>
            </>
          ) : null}
        </FormSection>

        <FormSection
          id="assumptions"
          title={copy.sections.assumptions.title}
          description={copy.sections.assumptions.description}
          summary={copy.sections.assumptions.summary(
            draft.assumptions.inflationRate || "—",
            desiredIncomeAnnual === null
              ? "—"
              : format.money(desiredIncomeAnnual),
          )}
          open={open.assumptions}
          onToggle={() =>
            setOpen((previous) => ({
              ...previous,
              assumptions: !previous.assumptions,
            }))
          }
        >
          <div className={`${styles.row} ${styles.rowSingle}`}>
            <TextField
              path="assumptions.inflationRate"
              label={copy.fields.inflationRate}
              required
              value={draft.assumptions.inflationRate}
              inputMode="decimal"
              onChange={(value) =>
                updateAssumptions({ inflationRate: value })
              }
              onBlur={() => markTouched("assumptions.inflationRate")}
              error={errorFor("assumptions.inflationRate")}
              hint={copy.hints.inflation}
            />
          </div>
          <div className={styles.row}>
            <TextField
              path="assumptions.desiredAfterTaxIncome"
              label={copy.fields.desiredIncome}
              required
              value={draft.assumptions.desiredAfterTaxIncome}
              inputMode="decimal"
              onChange={(value) => {
                clearRoundingNote("assumptions.desiredIncomeUnit");
                updateAssumptions({ desiredAfterTaxIncome: value });
              }}
              onBlur={() =>
                markTouched("assumptions.desiredAfterTaxIncome")
              }
              error={errorFor("assumptions.desiredAfterTaxIncome")}
              hint={copy.hints.desiredIncome}
            />
            <SelectField
              path="assumptions.desiredIncomeUnit"
              label={copy.fields.desiredIncomeUnit}
              value={draft.assumptions.desiredIncomeUnit}
              options={incomeUnitOptions}
              onChange={(value) =>
                setDesiredIncomeUnit(value as IncomeUnit)
              }
              onBlur={() => markTouched("assumptions.desiredIncomeUnit")}
              error={errorFor("assumptions.desiredIncomeUnit")}
              hint={roundingHint(
                "assumptions.desiredIncomeUnit",
                incomeAnnualValue(
                  draft.assumptions.desiredAfterTaxIncome,
                  draft.assumptions.desiredIncomeUnit,
                ) === null
                  ? ""
                  : copy.hints.annualEquivalent(
                      format.moneyExact(
                        incomeAnnualValue(
                          draft.assumptions.desiredAfterTaxIncome,
                          draft.assumptions.desiredIncomeUnit,
                        ) ?? 0,
                      ),
                    ),
              )}
            />
          </div>

          {showProjectionLength ? (
            <div className={styles.row}>
              <TextField
                path="assumptions.horizon.length"
                label={copy.fields.horizon}
                required
                value={draft.assumptions.horizonLength}
                inputMode="numeric"
                onChange={(value) =>
                  updateAssumptions({ horizonLength: value })
                }
                onBlur={() => markTouched("assumptions.horizon.length")}
                error={errorFor("assumptions.horizon.length")}
                hint={copy.hints.horizon}
              />
              <SelectField
                path="assumptions.horizon.unit"
                label={copy.fields.horizonUnit}
                value={draft.assumptions.horizonUnit}
                options={[
                  { value: "Years", label: copy.options.years },
                  { value: "Months", label: copy.options.months },
                ]}
                onChange={(value) =>
                  updateAssumptions({
                    horizonUnit: value === "Months" ? "Months" : "Years",
                  })
                }
                onBlur={() => markTouched("assumptions.horizon.unit")}
                error={errorFor("assumptions.horizon.unit")}
              />
            </div>
          ) : (
            <div className={`${styles.row} ${styles.rowSingle}`}>
              <div className={styles.note}>
                <span className={styles.noteLabel}>
                  {copy.fields.horizon}
                </span>
                <p className={styles.hint}>{copy.hints.horizonNotUsed}</p>
              </div>
            </div>
          )}

          {draft.household.persons.map((person, index) => {
            const path = (field: string) =>
              `household.persons.${index}.${field}`;
            const schemaPath = (
              field: "cpp" | "oas" | "cppDisability",
              leaf:
                | "baseAt65"
                | "startAge"
                | "unit"
                | "benefitAmount"
                | "benefitUnit",
            ) => `household.persons.${index}.${field}.${leaf}`;
            const label = (text: string) =>
              index === 0 ? text : `${copy.people.partner} · ${text}`;
            const cppAnnual = incomeAnnualValue(
              person.cppBaseAt65,
              person.cppUnit,
            );
            const oasAnnual = incomeAnnualValue(
              person.oasBaseAt65,
              person.oasUnit,
            );
            const cppDisabilityAnnual = incomeAnnualValue(
              person.cppDisabilityAmount,
              person.cppDisabilityUnit,
            );
            const cppCompanion =
              cppAnnual === null
                ? ""
                : person.cppUnit === "Annual"
                  ? copy.hints.monthlyEquivalent(
                      format.moneyExact(cppAnnual / 12),
                    )
                  : copy.hints.annualEquivalent(
                      format.moneyExact(cppAnnual),
                    );
            const oasCompanion =
              oasAnnual === null
                ? ""
                : person.oasUnit === "Annual"
                  ? copy.hints.monthlyEquivalent(
                      format.moneyExact(oasAnnual / 12),
                    )
                  : copy.hints.annualEquivalent(
                      format.moneyExact(oasAnnual),
                    );
            const cppDisabilityCompanion =
              cppDisabilityAnnual === null
                ? ""
                : person.cppDisabilityUnit === "Annual"
                  ? copy.hints.monthlyEquivalent(
                      format.moneyExact(cppDisabilityAnnual / 12),
                    )
                  : copy.hints.annualEquivalent(
                      format.moneyExact(cppDisabilityAnnual),
                    );
            return (
              <div key={person.id}>
                {hasPartner ? (
                  <h3 className={styles.groupHeading}>
                    {index === 0 ? copy.people.you : copy.people.partner}
                  </h3>
                ) : null}
                <div className={styles.row}>
                  <TextField
                    path={path("cppBaseAt65")}
                    label={label(copy.fields.cppAt65)}
                    value={person.cppBaseAt65}
                    inputMode="decimal"
                    onChange={(value) => {
                      clearRoundingNote(path("cppUnit"));
                      updatePerson(index, { cppBaseAt65: value });
                    }}
                    onBlur={() =>
                      markTouched(schemaPath("cpp", "baseAt65"))
                    }
                    error={errorFor(schemaPath("cpp", "baseAt65"))}
                    hint={copy.hints.cppMaximum(
                      format.moneyExact(CPP_QPP_MAX_2026.annual),
                      format.moneyExact(CPP_QPP_MAX_2026.monthly),
                    )}
                  />
                  <SelectField
                    path={path("cppUnit")}
                    label={label(copy.fields.cppUnit)}
                    value={person.cppUnit}
                    options={incomeUnitOptions}
                    onChange={(value) =>
                      setIncomeUnit(index, "cpp", value as IncomeUnit)
                    }
                    onBlur={() => markTouched(schemaPath("cpp", "unit"))}
                    hint={roundingHint(path("cppUnit"), cppCompanion)}
                    error={errorFor(schemaPath("cpp", "unit"))}
                  />
                </div>
                <div className={styles.row}>
                  <TextField
                    path={path("oasBaseAt65")}
                    label={label(copy.fields.oasAt65)}
                    value={person.oasBaseAt65}
                    inputMode="decimal"
                    onChange={(value) => {
                      clearRoundingNote(path("oasUnit"));
                      updatePerson(index, { oasBaseAt65: value });
                    }}
                    onBlur={() =>
                      markTouched(schemaPath("oas", "baseAt65"))
                    }
                    error={errorFor(schemaPath("oas", "baseAt65"))}
                    hint={copy.hints.oasMaximum(
                      format.moneyExact(OAS_MAX_2026.annual),
                      format.moneyExact(OAS_MAX_2026.monthly),
                    )}
                  />
                  <SelectField
                    path={path("oasUnit")}
                    label={label(copy.fields.oasUnit)}
                    value={person.oasUnit}
                    options={incomeUnitOptions}
                    onChange={(value) =>
                      setIncomeUnit(index, "oas", value as IncomeUnit)
                    }
                    onBlur={() => markTouched(schemaPath("oas", "unit"))}
                    hint={roundingHint(path("oasUnit"), oasCompanion)}
                    error={errorFor(schemaPath("oas", "unit"))}
                  />
                </div>
                <div className={styles.row}>
                  <TextField
                    path={path("cppStartAge")}
                    label={label(copy.fields.cppStartAge)}
                    required
                    value={person.cppStartAge}
                    inputMode="numeric"
                    onChange={(value) =>
                      updatePerson(index, { cppStartAge: value })
                    }
                    onBlur={() => markTouched(schemaPath("cpp", "startAge"))}
                    error={errorFor(schemaPath("cpp", "startAge"))}
                    hint={copy.hints.cppStartAge}
                  />
                  <TextField
                    path={path("oasStartAge")}
                    label={label(copy.fields.oasStartAge)}
                    required
                    value={person.oasStartAge}
                    inputMode="numeric"
                    onChange={(value) =>
                      updatePerson(index, { oasStartAge: value })
                    }
                    onBlur={() => markTouched(schemaPath("oas", "startAge"))}
                    error={errorFor(schemaPath("oas", "startAge"))}
                    hint={copy.hints.oasStartAge}
                  />
                </div>
                <div className={styles.row}>
                  <TextField
                    path={path("cppDisabilityAmount")}
                    label={label(copy.fields.cppDisabilityAmount)}
                    value={person.cppDisabilityAmount}
                    inputMode="decimal"
                    onChange={(value) => {
                      clearRoundingNote(path("cppDisabilityUnit"));
                      updatePerson(index, { cppDisabilityAmount: value });
                    }}
                    onBlur={() =>
                      markTouched(
                        schemaPath("cppDisability", "benefitAmount"),
                      )
                    }
                    error={errorFor(
                      schemaPath("cppDisability", "benefitAmount"),
                    )}
                    hint={copy.hints.cppDisability}
                  />
                  <SelectField
                    path={path("cppDisabilityUnit")}
                    label={label(copy.fields.cppDisabilityUnit)}
                    value={person.cppDisabilityUnit}
                    options={incomeUnitOptions}
                    onChange={(value) =>
                      setCppDisabilityUnit(index, value as IncomeUnit)
                    }
                    onBlur={() =>
                      markTouched(
                        schemaPath("cppDisability", "benefitUnit"),
                      )
                    }
                    hint={roundingHint(
                      path("cppDisabilityUnit"),
                      cppDisabilityCompanion,
                    )}
                    error={errorFor(
                      schemaPath("cppDisability", "benefitUnit"),
                    )}
                  />
                </div>
                <div className={`${styles.row} ${styles.rowSingle}`}>
                  <TextField
                    path={path("cppDisabilityStartAge")}
                    label={label(copy.fields.cppDisabilityStartAge)}
                    value={person.cppDisabilityStartAge}
                    inputMode="numeric"
                    onChange={(value) =>
                      updatePerson(index, {
                        cppDisabilityStartAge: value,
                      })
                    }
                    onBlur={() =>
                      markTouched(
                        schemaPath("cppDisability", "startAge"),
                      )
                    }
                    error={errorFor(
                      schemaPath("cppDisability", "startAge"),
                    )}
                    hint={copy.hints.cppDisabilityStartAge}
                  />
                </div>
              </div>
            );
          })}
        </FormSection>

        <FormSection
          id="accounts"
          title={copy.sections.accounts.title}
          description={copy.sections.accounts.description}
          summary={copy.sections.accounts.summary(draft.accounts.length)}
          open={open.accounts}
          onToggle={() =>
            setOpen((previous) => ({ ...previous, accounts: !previous.accounts }))
          }
        >
          {draft.accounts.length === 0 ? (
            <div className={styles.empty}>
              <p>
                {copy.emptyAccounts}
              </p>
            </div>
          ) : null}

          <div className={styles.items}>
            {draft.accounts.map((account, index) => {
              const title = account.name.trim() || copy.item.account(index + 1);
              const preview = dcContributionPreview(account);
              const allocationPreview =
                retirementAllocationPreview(account);
              const capMonth =
                preview !== null && preview.employerAnnualCap !== null
                  ? dcCapReachedMonth(
                      projectionStartMonth(today),
                      preview.employerAnnualCap,
                      preview.employerMonthly,
                    )
                  : null;
              const needsSalary =
                account.type === "DC" &&
                (account.contributionBasis === "Percent" ||
                  account.employerCapBasis === "Percent");
              const employeeMonthly = accountAllowsContributions(
                account.type,
              )
                ? contributionMonthly(
                    account.contributionAmount,
                    account.contributionFrequency,
                  )
                : null;
              const salaryAnnual =
                account.type === "DC"
                  ? salaryAnnualValue(
                      account.pensionableEarnings,
                      account.salaryFrequency,
                    )
                  : null;
              const previewPayments =
                account.type === "DC"
                  ? account.contributionBasis === "Percent"
                    ? paymentsPerYear(account.salaryFrequency)
                    : paymentsPerYear(account.contributionFrequency)
                  : 0;
              const employerMonthly =
                account.type === "DC" &&
                account.contributionBasis !== "Percent"
                  ? contributionMonthly(
                      account.employerContributionAmount,
                      account.contributionFrequency,
                    )
                  : null;
              const combinedMonthly =
                employeeMonthly === null
                  ? null
                  : employeeMonthly + (employerMonthly ?? 0);
              return (
                <article key={`${account.id}-${index}`} className={styles.item}>
                  <ItemHeader
                    title={title}
                    badge={account.type || copy.typeRequired}
                    onRemove={() => removeAccount(index)}
                    removeLabel={copy.buttons.removeAccount(title)}
                  />
                  <div className={styles.row}>
                    <SelectField
                      path={`accounts.${index}.type`}
                      label={copy.fields.accountType}
                      required
                      value={account.type}
                      placeholder={copy.placeholders.accountType}
                      options={ACCOUNT_TYPES.map((type) => ({
                        value: type,
                        label: type,
                      }))}
                      onChange={(value) => {
                        const type = value as AccountType | "";
                        const contributes =
                          type !== "" &&
                          accountAllowsContributions(type);
                        const retirement =
                          type === "TFSA" ? true : account.retirement;
                        const enters =
                          type !== "" &&
                          draftAccountEntersDrawdown({
                            type,
                            retirement,
                          });
                        updateAccount(index, {
                          type,
                          contributionAmount: contributes
                            ? account.contributionAmount
                            : "0",
                          contributionFrequency: contributes
                            ? account.contributionFrequency
                            : "Monthly",
                          retirement,
                          retirementAllocationShare: enters
                            ? account.retirementAllocationShare
                            : "",
                          retirementAllocationReturn: enters
                            ? account.retirementAllocationReturn
                            : "",
                          retirementAllocationVehicle: enters
                            ? account.retirementAllocationVehicle
                            : "",
                          conversion:
                            type === "DC" ? account.conversion : "",
                          contributor:
                            type === "RRSP" ? account.contributor : "",
                        });
                      }}
                      onBlur={() => markTouched(`accounts.${index}.type`)}
                      error={errorFor(`accounts.${index}.type`)}
                      hint={
                        account.type
                          ? copy.accountTypeHints[account.type]
                          : copy.accountLegalHint
                      }
                    />
                    <TextField
                      path={`accounts.${index}.name`}
                      label={copy.fields.accountName}
                      required
                      value={account.name}
                      onChange={(value) =>
                        updateAccount(index, { name: value })
                      }
                      onBlur={() => markTouched(`accounts.${index}.name`)}
                      error={errorFor(`accounts.${index}.name`)}
                    />
                  </div>

                  {hasPartner ? (
                    <div
                      className={`${styles.row} ${
                        account.type === "RRSP" ? "" : styles.rowSingle
                      }`}
                    >
                      <SelectField
                        path={`accounts.${index}.owner`}
                        label={copy.fields.owner}
                        value={account.owner}
                        options={personOptions}
                        onChange={(value) =>
                          updateAccount(index, {
                            owner: value,
                            contributor:
                              account.contributor === value
                                ? ""
                                : account.contributor,
                          })
                        }
                        onBlur={() =>
                          markTouched(`accounts.${index}.owner`)
                        }
                        error={errorFor(`accounts.${index}.owner`)}
                      />
                      {account.type === "RRSP" ? (
                        <SelectField
                          path={`accounts.${index}.contributor`}
                          label={copy.fields.contributor}
                          value={account.contributor}
                          options={[
                            {
                              value: "",
                              label: copy.options.sameAsOwner,
                            },
                            ...personOptions,
                          ]}
                          onChange={(value) =>
                            updateAccount(index, { contributor: value })
                          }
                          onBlur={() =>
                            markTouched(`accounts.${index}.contributor`)
                          }
                          error={errorFor(
                            `accounts.${index}.contributor`,
                          )}
                          hint={copy.hints.contributor}
                        />
                      ) : null}
                    </div>
                  ) : null}

                  <div className={styles.row}>
                    <TextField
                      path={`accounts.${index}.vehicle`}
                      label={copy.fields.vehicle}
                      value={account.vehicle}
                      onChange={(value) =>
                        updateAccount(index, { vehicle: value })
                      }
                      onBlur={() => markTouched(`accounts.${index}.vehicle`)}
                      error={errorFor(`accounts.${index}.vehicle`)}
                      hint={copy.hints.vehicle}
                    />
                    <TextField
                      path={`accounts.${index}.startBalance`}
                      label={copy.fields.startBalance}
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

                  <div className={`${styles.row} ${styles.rowSingle}`}>
                    <TextField
                      path={`accounts.${index}.annualReturn`}
                      label={copy.fields.annualReturn}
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

                  {account.type !== "RDSP" &&
                  draftAccountEntersDrawdown(account) ? (
                    <div
                      className={styles.allocationGroup}
                      role="group"
                      aria-label={copy.fields.retirementAllocation}
                    >
                      <div className={styles.row}>
                        <TextField
                          path={`accounts.${index}.retirementAllocationShare`}
                          label={copy.fields.retirementAllocationShare}
                          value={account.retirementAllocationShare}
                          inputMode="decimal"
                          onChange={(value) =>
                            updateAccount(index, {
                              retirementAllocationShare: value,
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              `accounts.${index}.retirementAllocationShare`,
                            )
                          }
                          error={errorFor(
                            `accounts.${index}.retirementAllocationShare`,
                          )}
                          hint={copy.hints.retirementAllocationShare}
                        />
                        <TextField
                          path={`accounts.${index}.retirementAllocationReturn`}
                          label={copy.fields.retirementAllocationReturn}
                          value={account.retirementAllocationReturn}
                          inputMode="decimal"
                          onChange={(value) =>
                            updateAccount(index, {
                              retirementAllocationReturn: value,
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              `accounts.${index}.retirementAllocationReturn`,
                            )
                          }
                          error={errorFor(
                            `accounts.${index}.retirementAllocationReturn`,
                          )}
                          hint={copy.hints.retirementAllocationReturn}
                        />
                      </div>
                      <div
                        className={`${styles.row} ${styles.rowSingle}`}
                      >
                        <TextField
                          path={`accounts.${index}.retirementAllocationVehicle`}
                          label={copy.fields.retirementAllocationVehicle}
                          value={account.retirementAllocationVehicle}
                          onChange={(value) =>
                            updateAccount(index, {
                              retirementAllocationVehicle: value,
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              `accounts.${index}.retirementAllocationVehicle`,
                            )
                          }
                          error={errorFor(
                            `accounts.${index}.retirementAllocationVehicle`,
                          )}
                          hint={copy.hints.retirementAllocationVehicle}
                        />
                      </div>
                      {allocationPreview ? (
                        <p className={styles.hint}>
                          {copy.fields.retirementAllocationBlend(
                            format.percent(allocationPreview.blended),
                          )}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  {accountAllowsContributions(account.type) &&
                  account.type !== "DC" ? (
                    <>
                      <div className={styles.row}>
                        <TextField
                          path={`accounts.${index}.contributionAmount`}
                          label={copy.fields.contributionAmount}
                          value={account.contributionAmount}
                          inputMode="decimal"
                          onChange={(value) =>
                            updateAccount(index, {
                              contributionAmount: value,
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              `accounts.${index}.contributionAmount`,
                            )
                          }
                          error={errorFor(
                            `accounts.${index}.contributionAmount`,
                          )}
                          hint={copy.hints.contributionAmount}
                        />
                        <SelectField
                          path={`accounts.${index}.contributionFrequency`}
                          label={copy.fields.contributionFrequency}
                          value={account.contributionFrequency}
                          options={paymentFrequencyOptions}
                          onChange={(value) =>
                            updateAccount(index, {
                              contributionFrequency: value as PaymentFrequency,
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              `accounts.${index}.contributionFrequency`,
                            )
                          }
                          error={errorFor(
                            `accounts.${index}.contributionFrequency`,
                          )}
                          hint={
                            employeeMonthly === null
                              ? ""
                              : copy.hints.contributionFrequency(
                                  format.moneyExact(employeeMonthly),
                                  format.moneyExact(employeeMonthly * 12),
                                  paymentsPerYear(
                                    account.contributionFrequency,
                                  ),
                                )
                          }
                        />
                      </div>
                    </>
                  ) : null}

                  {account.type === "RDSP" ? (
                    <>
                      <div
                        className={`${styles.row} ${styles.rowSingle}`}
                      >
                        <TextField
                          path={`accounts.${index}.startingContributionBasis`}
                          label={copy.fields.startingContributionBasis}
                          value={account.startingContributionBasis}
                          inputMode="decimal"
                          onChange={(value) =>
                            updateAccount(index, {
                              startingContributionBasis: value,
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              `accounts.${index}.startingContributionBasis`,
                            )
                          }
                          error={errorFor(
                            `accounts.${index}.startingContributionBasis`,
                          )}
                          hint={copy.hints.startingContributionBasis}
                        />
                      </div>
                      <div className={styles.row}>
                        <TextField
                          path={`accounts.${index}.annualGrantAmount`}
                          label={copy.fields.annualGrantAmount}
                          value={account.annualGrantAmount}
                          inputMode="decimal"
                          onChange={(value) =>
                            updateAccount(index, {
                              annualGrantAmount: value,
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              `accounts.${index}.annualGrantAmount`,
                            )
                          }
                          error={errorFor(
                            `accounts.${index}.annualGrantAmount`,
                          )}
                          hint={copy.hints.annualGrantAmount}
                        />
                        <TextField
                          path={`accounts.${index}.annualBondAmount`}
                          label={copy.fields.annualBondAmount}
                          value={account.annualBondAmount}
                          inputMode="decimal"
                          onChange={(value) =>
                            updateAccount(index, {
                              annualBondAmount: value,
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              `accounts.${index}.annualBondAmount`,
                            )
                          }
                          error={errorFor(
                            `accounts.${index}.annualBondAmount`,
                          )}
                          hint={copy.hints.annualBondAmount}
                        />
                      </div>
                      <p className={styles.inlineNote}>{copy.hints.rdsp}</p>
                    </>
                  ) : null}

                  {account.type === "DC" ? (
                    <>
                      <div
                        className={`${styles.row} ${
                          needsSalary ? "" : styles.rowSingle
                        }`}
                      >
                        <SelectField
                          path={`accounts.${index}.contributionBasis`}
                          label={copy.fields.contributionBasis}
                          value={account.contributionBasis}
                          options={contributionBasisOptions}
                          onChange={(value) =>
                            setContributionBasis(
                              index,
                              value as "Dollars" | "Percent",
                            )
                          }
                          onBlur={() =>
                            markTouched(
                              `accounts.${index}.contributionBasis`,
                            )
                          }
                          hint={roundingHint(
                            `accounts.${index}.contributionBasis`,
                            copy.hints.contributionBasis,
                          )}
                        />
                        {needsSalary ? (
                          <TextField
                            path={`accounts.${index}.pensionableEarnings`}
                            label={copy.fields.pensionableEarnings}
                            value={account.pensionableEarnings}
                            inputMode="decimal"
                            onChange={(value) => {
                              clearRoundingNote(
                                `accounts.${index}.salaryFrequency`,
                              );
                              clearRoundingNote(
                                `accounts.${index}.contributionBasis`,
                              );
                              updateAccount(index, {
                                pensionableEarnings: value,
                              });
                            }}
                            onBlur={() =>
                              markTouched(
                                `accounts.${index}.pensionableEarnings`,
                              )
                            }
                            error={errorFor(
                              `accounts.${index}.pensionableEarnings`,
                            )}
                            hint={copy.hints.pensionableEarnings}
                          />
                        ) : null}
                      </div>
                      {needsSalary ? (
                        <div
                          className={`${styles.row} ${styles.rowSingle}`}
                        >
                          <SelectField
                            path={`accounts.${index}.salaryFrequency`}
                            label={copy.fields.salaryFrequency}
                            value={account.salaryFrequency}
                            options={salaryFrequencyOptions}
                            onChange={(value) =>
                              setSalaryFrequency(
                                index,
                                value as SalaryFrequency,
                              )
                            }
                            onBlur={() =>
                              markTouched(
                                `accounts.${index}.salaryFrequency`,
                              )
                            }
                            error={errorFor(
                              `accounts.${index}.salaryFrequency`,
                            )}
                            hint={roundingHint(
                              `accounts.${index}.salaryFrequency`,
                              salaryAnnual === null
                                ? ""
                                : copy.hints.annualEquivalent(
                                    format.moneyExact(salaryAnnual),
                                  ),
                            )}
                          />
                        </div>
                      ) : null}
                      {account.contributionBasis === "Percent" ? null : (
                        <div
                          className={`${styles.row} ${styles.rowSingle}`}
                        >
                          <SelectField
                            path={`accounts.${index}.contributionFrequency`}
                            label={copy.fields.contributionFrequency}
                            value={account.contributionFrequency}
                            options={paymentFrequencyOptions}
                            onChange={(value) => {
                              clearRoundingNote(
                                `accounts.${index}.contributionBasis`,
                              );
                              updateAccount(index, {
                                contributionFrequency:
                                  value as PaymentFrequency,
                              });
                            }}
                            onBlur={() =>
                              markTouched(
                                `accounts.${index}.contributionFrequency`,
                              )
                            }
                            error={errorFor(
                              `accounts.${index}.contributionFrequency`,
                            )}
                            hint={
                              combinedMonthly === null
                                ? ""
                                : copy.hints.contributionFrequency(
                                    format.moneyExact(combinedMonthly),
                                    format.moneyExact(combinedMonthly * 12),
                                    paymentsPerYear(
                                      account.contributionFrequency,
                                    ),
                                  )
                            }
                          />
                        </div>
                      )}
                      <div className={styles.row}>
                        {account.contributionBasis === "Percent" ? (
                          <TextField
                            path={`accounts.${index}.employeeContributionPercent`}
                            label={copy.fields.employeeContributionPercent}
                            value={account.employeeContributionPercent}
                            inputMode="decimal"
                            onChange={(value) => {
                              clearRoundingNote(
                                `accounts.${index}.contributionBasis`,
                              );
                              updateAccount(index, {
                                employeeContributionPercent: value,
                              });
                            }}
                            onBlur={() =>
                              markTouched(
                                `accounts.${index}.employeeContributionPercent`,
                              )
                            }
                            error={errorFor(
                              `accounts.${index}.employeeContributionPercent`,
                            )}
                            hint={copy.hints.employeeContributionPercent}
                          />
                        ) : (
                          <TextField
                            path={`accounts.${index}.contributionAmount`}
                            label={copy.fields.employeeContribution}
                            value={account.contributionAmount}
                            inputMode="decimal"
                            onChange={(value) => {
                              clearRoundingNote(
                                `accounts.${index}.contributionBasis`,
                              );
                              updateAccount(index, {
                                contributionAmount: value,
                              });
                            }}
                            onBlur={() =>
                              markTouched(
                                `accounts.${index}.contributionAmount`,
                              )
                            }
                            error={errorFor(
                              `accounts.${index}.contributionAmount`,
                            )}
                            hint={copy.hints.employeeContribution}
                          />
                        )}
                        {account.contributionBasis === "Percent" ? (
                          <TextField
                            path={`accounts.${index}.employerContributionPercent`}
                            label={copy.fields.employerContributionPercent}
                            value={account.employerContributionPercent}
                            inputMode="decimal"
                            onChange={(value) => {
                              clearRoundingNote(
                                `accounts.${index}.contributionBasis`,
                              );
                              updateAccount(index, {
                                employerContributionPercent: value,
                              });
                            }}
                            onBlur={() =>
                              markTouched(
                                `accounts.${index}.employerContributionPercent`,
                              )
                            }
                            error={errorFor(
                              `accounts.${index}.employerContributionPercent`,
                            )}
                            hint={copy.hints.employerContributionPercent}
                          />
                        ) : (
                          <TextField
                            path={`accounts.${index}.employerContributionAmount`}
                            label={copy.fields.employerContribution}
                            value={account.employerContributionAmount}
                            inputMode="decimal"
                            onChange={(value) => {
                              clearRoundingNote(
                                `accounts.${index}.contributionBasis`,
                              );
                              updateAccount(index, {
                                employerContributionAmount: value,
                              });
                            }}
                            onBlur={() =>
                              markTouched(
                                `accounts.${index}.employerContributionAmount`,
                              )
                            }
                            error={errorFor(
                              `accounts.${index}.employerContributionAmount`,
                            )}
                            hint={copy.hints.employerContribution}
                          />
                        )}
                      </div>
                      <div className={styles.row}>
                        <SelectField
                          path={`accounts.${index}.employerCapBasis`}
                          label={copy.fields.employerCapBasis}
                          value={account.employerCapBasis}
                          options={contributionBasisOptions}
                          onChange={(value) =>
                            updateAccount(index, {
                              employerCapBasis:
                                value as "Dollars" | "Percent",
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              `accounts.${index}.employerCapBasis`,
                            )
                          }
                          hint={copy.hints.employerCapBasis}
                        />
                        {account.employerCapBasis === "Percent" ? (
                          <TextField
                            path={`accounts.${index}.employerAnnualCapPercent`}
                            label={copy.fields.employerAnnualCapPercent}
                            value={account.employerAnnualCapPercent}
                            inputMode="decimal"
                            onChange={(value) =>
                              updateAccount(index, {
                                employerAnnualCapPercent: value,
                              })
                            }
                            onBlur={() =>
                              markTouched(
                                `accounts.${index}.employerAnnualCapPercent`,
                              )
                            }
                            error={errorFor(
                              `accounts.${index}.employerAnnualCapPercent`,
                            )}
                            hint={copy.hints.employerAnnualCapPercent}
                          />
                        ) : (
                          <TextField
                            path={`accounts.${index}.employerAnnualCap`}
                            label={copy.fields.employerAnnualCap}
                            value={account.employerAnnualCap}
                            inputMode="decimal"
                            onChange={(value) =>
                              updateAccount(index, {
                                employerAnnualCap: value,
                              })
                            }
                            onBlur={() =>
                              markTouched(
                                `accounts.${index}.employerAnnualCap`,
                              )
                            }
                            error={errorFor(
                              `accounts.${index}.employerAnnualCap`,
                            )}
                            hint={copy.hints.employerAnnualCap}
                          />
                        )}
                      </div>
                      <div
                        className={`${styles.row} ${styles.rowSingle}`}
                      >
                        <SelectField
                          path={`accounts.${index}.conversion`}
                          label={copy.fields.dcConversion}
                          required
                          value={account.conversion}
                          placeholder={copy.placeholders.dcConversion}
                          options={[
                            {
                              value: "LIF",
                              label: copy.options.dcLif,
                            },
                            {
                              value: "RRSP",
                              label: copy.options.dcRrsp,
                            },
                          ]}
                          onChange={(value) =>
                            updateAccount(index, {
                              conversion: value as "LIF" | "RRSP" | "",
                            })
                          }
                          onBlur={() =>
                            markTouched(`accounts.${index}.conversion`)
                          }
                          error={errorFor(`accounts.${index}.conversion`)}
                          hint={copy.hints.dcConversion}
                        />
                      </div>
                      {preview ? (
                        <p className={styles.hint}>
                          {copy.accountPreview.dc(
                            format.moneyExact(preview.employeeMonthly),
                            format.moneyExact(preview.employerMonthly),
                          )}
                          {preview.employerAnnualCap === null
                            ? ""
                            : capMonth
                              ? ` ${copy.accountPreview.dcCapReached(
                                  format.yearMonth(capMonth),
                                )}`
                              : ` ${copy.accountPreview.dcCapNotReached}`}
                        </p>
                      ) : null}
                      {preview && previewPayments > 12 ? (
                        <p className={styles.hint}>
                          {copy.accountPreview.dcPerPayment(
                            format.moneyExact(
                              (preview.employeeMonthly * 12) /
                                previewPayments,
                            ),
                            format.moneyExact(
                              (preview.employerMonthly * 12) /
                                previewPayments,
                            ),
                            previewPayments,
                          )}
                        </p>
                      ) : null}
                    </>
                  ) : null}

                  {account.type === "FHSA" ? (
                    <MonthField
                      path={`accounts.${index}.openedOn`}
                      label={copy.fields.openedOn}
                      value={account.openedOn}
                      onChange={(value) =>
                        updateAccount(index, { openedOn: value })
                      }
                      onBlur={() =>
                        markTouched(`accounts.${index}.openedOn`)
                      }
                      error={errorFor(`accounts.${index}.openedOn`)}
                      hint={copy.hints.openedOn}
                    />
                  ) : null}

                  {account.type === "TFSA" ? (
                    <CheckboxField
                      path={`accounts.${index}.retirement`}
                      label={copy.fields.tfsaRetirement}
                      checked={account.retirement}
                      onChange={(checked) =>
                        updateAccount(index, { retirement: checked })
                      }
                      hint={copy.hints.tfsaRetirement}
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
            <Button onClick={addAccount}>{copy.buttons.addAccount}</Button>
          </div>
        </FormSection>

        {(!hasDebts || !hasPensions || !hasSupports || !hasExpenses || !hasEvents || !hasHome) ? (
          <aside className={styles.modules} aria-label={copy.modules.label}>
            <div>
              <p className={styles.modulesTitle}>{copy.modules.title}</p>
              <p className={styles.modulesCopy}>{copy.modules.copy}</p>
            </div>
            <div className={styles.moduleActions}>
              {!hasDebts ? (
                <Button small onClick={addLoan}>
                  {copy.buttons.addDebt}
                </Button>
              ) : null}
              {!hasPensions ? (
                <Button small onClick={addPension}>
                  {copy.buttons.addDefinedBenefit}
                </Button>
              ) : null}
              {!hasSupports ? (
                <Button small onClick={addProvincialSupport}>
                  {copy.buttons.addProvincialSupport}
                </Button>
              ) : null}
              {!hasExpenses ? (
                <Button small onClick={addOneOffExpense}>
                  {copy.buttons.addExpense}
                </Button>
              ) : null}
              {!hasEvents ? (
                <Button
                  small
                  onClick={addEvent}
                  disabled={draft.accounts.length === 0}
                >
                  {copy.buttons.addDatedAmount}
                </Button>
              ) : null}
              {!hasHome ? (
                <Button
                  small
                  onClick={() =>
                    addHomePurchase(hasAnyRrsp ? "HBP" : "FHSA")
                  }
                  disabled={!hasAnyRrsp && !hasFhsa}
                >
                  {copy.buttons.addHomePurchase}
                </Button>
              ) : null}
              {!hasHome ? (
                <Button
                  small
                  onClick={addTransfer}
                  disabled={draft.accounts.length < 2}
                >
                  {copy.buttons.addTransfer}
                </Button>
              ) : null}
            </div>
            {!hasEvents && draft.accounts.length === 0 ? (
              <p className={styles.moduleHint}>{copy.modules.hint}</p>
            ) : null}
          </aside>
        ) : null}

        {hasDebts ? (
          <FormSection
            id="debts"
            title={copy.sections.debts.title}
            description={copy.sections.debts.description}
            summary={copy.sections.debts.summary(
              draft.debts.loans.length,
              draft.debts.strategy,
            )}
            open={open.debts}
            onToggle={() =>
              setOpen((previous) => ({ ...previous, debts: !previous.debts }))
            }
          >
            <div className={styles.row}>
              <SelectField
                path="debts.strategy"
                label={copy.fields.debtStrategy}
                value={draft.debts.strategy}
                options={[
                  { value: "Avalanche", label: copy.options.avalanche },
                  { value: "Snowball", label: copy.options.snowball },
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
                path="debts.topUpAmount"
                label={copy.fields.topUpAmount}
                value={draft.debts.topUpAmount}
                inputMode="decimal"
                onChange={(value) => {
                  clearRoundingNote("debts.topUpFrequency");
                  updateDebts({ topUpAmount: value });
                }}
                onBlur={() => markTouched("debts.topUpAmount")}
                error={errorFor("debts.topUpAmount")}
                hint={copy.hints.topUpAmount}
              />
            </div>
            <div className={`${styles.row} ${styles.rowSingle}`}>
              <SelectField
                path="debts.topUpFrequency"
                label={copy.fields.topUpFrequency}
                value={draft.debts.topUpFrequency}
                options={paymentFrequencyOptions}
                onChange={(value) =>
                  setTopUpFrequency(value as PaymentFrequency)
                }
                onBlur={() => markTouched("debts.topUpFrequency")}
                error={errorFor("debts.topUpFrequency")}
                hint={roundingHint(
                  "debts.topUpFrequency",
                  contributionMonthly(
                    draft.debts.topUpAmount,
                    draft.debts.topUpFrequency,
                  ) === null
                    ? ""
                    : copy.hints.topUpFrequency(
                        format.moneyExact(
                          contributionMonthly(
                            draft.debts.topUpAmount,
                            draft.debts.topUpFrequency,
                          ) ?? 0,
                        ),
                        format.moneyExact(
                          (contributionMonthly(
                            draft.debts.topUpAmount,
                            draft.debts.topUpFrequency,
                          ) ?? 0) * 12,
                        ),
                        paymentsPerYear(draft.debts.topUpFrequency),
                      ),
                )}
              />
            </div>

            <CheckboxField
              path="debts.rollover.enabled"
              label={copy.fields.rolloverEnabled}
              checked={draft.debts.rollover.enabled}
              onChange={(checked) =>
                updateDebts({
                  rollover: { ...draft.debts.rollover, enabled: checked },
                })
              }
              hint={copy.hints.rolloverPayment}
            />

            {draft.debts.rollover.enabled ? (
              <div className={styles.row}>
                <SelectField
                  path="debts.rollover.account"
                  label={copy.fields.rolloverTarget}
                  value={draft.debts.rollover.account}
                  options={[
                    {
                      value: "Proportional",
                      label: copy.options.proportional,
                    },
                    ...draft.accounts
                      .filter(
                        (account) =>
                          !(
                            account.type === "DC" &&
                            account.conversion === "LIF"
                          ),
                      )
                      .map((account) => ({
                        value: account.id,
                        label: account.name.trim() || account.id,
                      })),
                    ...(lockedRolloverTarget
                      ? [
                          {
                            value: lockedRolloverTarget.id,
                            label: `${lockedRolloverTarget.name.trim() || lockedRolloverTarget.id} — ${copy.options.lockedRolloverTarget}`,
                          },
                        ]
                      : []),
                    ...(draft.debts.rollover.account !== "Proportional" &&
                    !draft.accounts.some(
                      (account) =>
                        account.id === draft.debts.rollover.account,
                    )
                      ? [
                          {
                            value: draft.debts.rollover.account,
                            label: copy.unknownAccount(draft.debts.rollover.account),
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
                  hint={copy.hints.rolloverTarget}
                />
                <TextField
                  path="debts.rollover.vehicle"
                  label={copy.fields.rolloverVehicle}
                  value={draft.debts.rollover.vehicle}
                  onChange={(value) =>
                    updateDebts({
                      rollover: { ...draft.debts.rollover, vehicle: value },
                    })
                  }
                  onBlur={() => markTouched("debts.rollover.vehicle")}
                  error={errorFor("debts.rollover.vehicle")}
                  hint={copy.hints.rolloverVehicle}
                />
              </div>
            ) : null}

            <h3 className={styles.subheading}>{copy.loans}</h3>
            {draft.debts.loans.length > 0 ? (
              <p className={styles.inlineNote}>{copy.loanRecyclingNote}</p>
            ) : null}
            {draft.debts.loans.length === 0 ? (
              <p className={styles.inlineNote}>{copy.noLoans}</p>
            ) : null}
            <div className={styles.items}>
              {draft.debts.loans.map((loan, index) => {
                const title = loan.name.trim() || copy.item.loan(index + 1);
                const perPayment = loanPreviewPayment(loan);
                const monthly =
                  perPayment === null
                    ? null
                    : monthlyPaymentEquivalent(
                        perPayment,
                        loan.paymentFrequency,
                      );
                const derived = loanDerivedPayment(loan);
                return (
                  <article key={`${loan.id}-${index}`} className={styles.item}>
                    <ItemHeader
                      title={title}
                      badge="Loan"
                      onRemove={() => removeLoan(index)}
                      removeLabel={copy.buttons.removeLoan(title)}
                    />
                    <div className={styles.row}>
                      <TextField
                        path={`debts.loans.${index}.name`}
                        label={copy.fields.loanName}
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
                        label={copy.fields.balance}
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
                      <SelectField
                        path={`debts.loans.${index}.paymentMode`}
                        label={copy.fields.paymentMode}
                        value={loan.paymentMode}
                        options={paymentModeOptions}
                        onChange={(value) =>
                          setLoanPaymentMode(
                            index,
                            value as "Payment" | "Term",
                          )
                        }
                        onBlur={() =>
                          markTouched(`debts.loans.${index}.paymentMode`)
                        }
                        error={errorFor(`debts.loans.${index}.paymentMode`)}
                        hint={copy.hints.paymentMode}
                      />
                      <SelectField
                        path={`debts.loans.${index}.paymentFrequency`}
                        label={copy.fields.paymentFrequency}
                        value={loan.paymentFrequency}
                        options={paymentFrequencyOptions}
                        onChange={(value) =>
                          updateLoan(index, {
                            paymentFrequency: value as PaymentFrequency,
                          })
                        }
                        onBlur={() =>
                          markTouched(
                            `debts.loans.${index}.paymentFrequency`,
                          )
                        }
                        error={errorFor(
                          `debts.loans.${index}.paymentFrequency`,
                        )}
                        hint={
                          monthly === null
                            ? ""
                            : copy.hints.paymentFrequency(
                                format.moneyExact(monthly),
                                format.moneyExact(monthly * 12),
                                paymentsPerYear(loan.paymentFrequency),
                              )
                        }
                      />
                    </div>
                    {loan.paymentMode === "Term" ? (
                      <>
                        <div className={styles.row}>
                          <TextField
                            path={`debts.loans.${index}.amortizationTerm`}
                            label={copy.fields.amortizationTerm}
                            required
                            value={loan.amortizationTerm}
                            inputMode="decimal"
                            onChange={(value) =>
                              updateLoan(index, {
                                amortizationTerm: value,
                              })
                            }
                            onBlur={() =>
                              markTouched(
                                `debts.loans.${index}.amortizationTerm`,
                              )
                            }
                            error={errorFor(
                              `debts.loans.${index}.amortizationTerm`,
                            )}
                            hint={copy.hints.amortizationTerm}
                          />
                          <SelectField
                            path={`debts.loans.${index}.termUnit`}
                            label={copy.fields.termUnit}
                            value={loan.termUnit}
                            options={termUnitOptions}
                            onChange={(value) =>
                              setLoanTermUnit(
                                index,
                                value as "Years" | "Months",
                              )
                            }
                            onBlur={() =>
                              markTouched(
                                `debts.loans.${index}.termUnit`,
                              )
                            }
                            error={errorFor(
                              `debts.loans.${index}.termUnit`,
                            )}
                          />
                        </div>
                        {derived === null || monthly === null ? null : (
                          <p className={styles.inlineNote}>
                            {copy.hints.derivedLoanPayment(
                              format.moneyExact(derived),
                              format.moneyExact(monthly),
                              format.moneyExact(monthly * 12),
                              paymentsPerYear(loan.paymentFrequency),
                            )}
                          </p>
                        )}
                      </>
                    ) : (
                      <div className={`${styles.row} ${styles.rowSingle}`}>
                        <TextField
                          path={`debts.loans.${index}.paymentAmount`}
                          label={copy.fields.paymentAmount}
                          value={loan.paymentAmount}
                          inputMode="decimal"
                          onChange={(value) =>
                            updateLoan(index, { paymentAmount: value })
                          }
                          onBlur={() =>
                            markTouched(
                              `debts.loans.${index}.paymentAmount`,
                            )
                          }
                          error={errorFor(
                            `debts.loans.${index}.paymentAmount`,
                          )}
                        />
                      </div>
                    )}
                    <div className={`${styles.row} ${styles.rowSingle}`}>
                      <TextField
                        path={`debts.loans.${index}.rate`}
                        label={copy.fields.loanRate}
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
                    <CheckboxField
                      path={`debts.loans.${index}.recycleFreedPayment`}
                      label={copy.fields.loanRecycleFreedPayment}
                      checked={loan.recycleFreedPayment}
                      onChange={(checked) =>
                        updateLoan(index, { recycleFreedPayment: checked })
                      }
                    />
                  </article>
                );
              })}
            </div>
            <div className={styles.addRow}>
              <Button onClick={addLoan}>{copy.buttons.addLoan}</Button>
            </div>

            <h3 className={styles.subheading}>{copy.lumpSums}</h3>
            {draft.debts.lumpSums.length === 0 ? (
              <p className={styles.inlineNote}>{copy.noLumpSums}</p>
            ) : null}
            <div className={styles.items}>
              {draft.debts.lumpSums.map((lumpSum, index) => (
                <article key={`${lumpSum.id}-${index}`} className={styles.item}>
                  <ItemHeader
                    title={copy.item.lumpSum(index + 1)}
                    badge={lumpSum.date || copy.dateRequired}
                    onRemove={() =>
                      updateDebts({
                        lumpSums: draft.debts.lumpSums.filter(
                          (_, lumpIndex) => lumpIndex !== index,
                        ),
                      })
                    }
                    removeLabel={copy.buttons.removeLumpSum(index + 1)}
                  />
                  <div className={styles.row}>
                    <TextField
                      path={`debts.lumpSums.${index}.date`}
                      label={copy.fields.date}
                      required
                      type="date"
                      min="1920-01-01"
                      max="2150-12-31"
                      value={lumpSum.date}
                      onChange={(value) =>
                        updateLumpSum(index, { date: value })
                      }
                      onBlur={() =>
                        markTouched(`debts.lumpSums.${index}.date`)
                      }
                      error={errorFor(`debts.lumpSums.${index}.date`)}
                      hint={copy.hints.date}
                    />
                    <TextField
                      path={`debts.lumpSums.${index}.amount`}
                      label={copy.fields.amount}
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
                    label={copy.fields.applyTo}
                    value={lumpSum.target ?? ""}
                    options={[
                      { value: "", label: copy.options.allDebts },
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
                              label: copy.unknownLoan(lumpSum.target),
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
              <Button onClick={addLumpSum}>{copy.buttons.addLumpSum}</Button>
            </div>
          </FormSection>
        ) : null}

        {hasPensions ? (
          <FormSection
            id="pensions"
            title={copy.sections.pensions.title}
            description={copy.sections.pensions.description}
            summary={copy.sections.pensions.summary(draft.pensions.length)}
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
                  pension.name.trim() || copy.item.pension(index + 1);
                const pensionAnnual = incomeAnnualValue(
                  pension.benefitAmount,
                  pension.pensionUnit,
                );
                return (
                  <article key={`${pension.id}-${index}`} className={styles.item}>
                    <ItemHeader
                      title={title}
                      badge={copy.definedBenefit}
                      onRemove={() =>
                        update({
                          ...draft,
                          pensions: draft.pensions.filter(
                            (_, pensionIndex) => pensionIndex !== index,
                          ),
                        })
                      }
                      removeLabel={copy.buttons.removePension(title)}
                    />
                    <div className={styles.row}>
                      <TextField
                        path={`pensions.${index}.name`}
                        label={copy.fields.pensionName}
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
                        label={copy.fields.pensionStartAge}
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

                    {hasPartner ? (
                      <div className={`${styles.row} ${styles.rowSingle}`}>
                        <SelectField
                          path={`pensions.${index}.owner`}
                          label={copy.fields.owner}
                          value={pension.owner}
                          options={personOptions}
                          onChange={(value) =>
                            updatePension(index, { owner: value })
                          }
                          onBlur={() =>
                            markTouched(`pensions.${index}.owner`)
                          }
                          error={errorFor(`pensions.${index}.owner`)}
                        />
                      </div>
                    ) : null}
                    <div className={styles.row}>
                      <TextField
                        path={`pensions.${index}.benefitAmount`}
                        label={copy.fields.benefitAmount}
                        required
                        value={pension.benefitAmount}
                        inputMode="decimal"
                        onChange={(value) => {
                          clearRoundingNote(
                            `pensions.${index}.pensionUnit`,
                          );
                          updatePension(index, { benefitAmount: value });
                        }}
                        onBlur={() =>
                          markTouched(`pensions.${index}.benefitAmount`)
                        }
                        error={errorFor(`pensions.${index}.benefitAmount`)}
                      />
                      <SelectField
                        path={`pensions.${index}.pensionUnit`}
                        label={copy.fields.pensionUnit}
                        value={pension.pensionUnit}
                        options={incomeUnitOptions}
                        onChange={(value) =>
                          setPensionUnit(index, value as IncomeUnit)
                        }
                        onBlur={() =>
                          markTouched(`pensions.${index}.pensionUnit`)
                        }
                        error={errorFor(`pensions.${index}.pensionUnit`)}
                        hint={roundingHint(
                          `pensions.${index}.pensionUnit`,
                          pensionAnnual === null
                            ? ""
                            : copy.hints.annualEquivalent(
                                format.moneyExact(pensionAnnual),
                              ),
                        )}
                      />
                    </div>
                    <div className={`${styles.row} ${styles.rowSingle}`}>
                      <TextField
                        path={`pensions.${index}.bridgeTo65`}
                        label={copy.fields.bridge}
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
                    <div
                      className={
                        hasPartner
                          ? styles.row
                          : `${styles.row} ${styles.rowSingle}`
                      }
                    >
                      <TextField
                        path={`pensions.${index}.indexingShare`}
                        label={copy.fields.indexingShare}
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
                      {hasPartner ? (
                        <TextField
                          path={`pensions.${index}.survivorPercent`}
                          label={copy.fields.survivorPercent}
                          required
                          value={pension.survivorPercent}
                          inputMode="decimal"
                          onChange={(value) =>
                            updatePension(index, {
                              survivorPercent: value,
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              `pensions.${index}.survivorPercent`,
                            )
                          }
                          error={errorFor(
                            `pensions.${index}.survivorPercent`,
                          )}
                          hint={copy.hints.survivorPercent}
                        />
                      ) : null}
                    </div>
                  </article>
                );
              })}
            </div>
            <div className={styles.addRow}>
              <Button onClick={addPension}>{copy.buttons.addPension}</Button>
            </div>
          </FormSection>
        ) : null}

        {hasSupports ? (
          <FormSection
            id="disability"
            title={copy.sections.disability.title}
            description={copy.sections.disability.description}
            summary={copy.sections.disability.summary(
              draft.provincialDisabilitySupports.length,
            )}
            open={open.disability}
            onToggle={() =>
              setOpen((previous) => ({
                ...previous,
                disability: !previous.disability,
              }))
            }
          >
            <div className={styles.items}>
              {draft.provincialDisabilitySupports.map((support, index) => {
                const title =
                  support.name.trim() ||
                  copy.item.provincialSupport(index + 1);
                const supportAnnual = incomeAnnualValue(
                  support.benefitAmount,
                  support.benefitUnit,
                );
                const supportCompanion =
                  supportAnnual === null
                    ? ""
                    : support.benefitUnit === "Annual"
                      ? copy.hints.monthlyEquivalent(
                          format.moneyExact(supportAnnual / 12),
                        )
                      : copy.hints.annualEquivalent(
                          format.moneyExact(supportAnnual),
                        );
                return (
                  <article
                    key={`${support.id}-${index}`}
                    className={styles.item}
                  >
                    <ItemHeader
                      title={title}
                      badge={copy.nav.disability}
                      onRemove={() =>
                        update({
                          ...draft,
                          provincialDisabilitySupports:
                            draft.provincialDisabilitySupports.filter(
                              (_, supportIndex) => supportIndex !== index,
                            ),
                        })
                      }
                      removeLabel={copy.buttons.removeProvincialSupport(
                        index + 1,
                      )}
                    />
                    <div
                      className={
                        hasPartner
                          ? styles.row
                          : `${styles.row} ${styles.rowSingle}`
                      }
                    >
                      <TextField
                        path={`provincialDisabilitySupports.${index}.name`}
                        label={copy.fields.supportName}
                        required
                        value={support.name}
                        onChange={(value) =>
                          updateProvincialSupport(index, { name: value })
                        }
                        onBlur={() =>
                          markTouched(
                            `provincialDisabilitySupports.${index}.name`,
                          )
                        }
                        error={errorFor(
                          `provincialDisabilitySupports.${index}.name`,
                        )}
                        hint={copy.hints.supportName}
                      />
                      {hasPartner ? (
                        <SelectField
                          path={`provincialDisabilitySupports.${index}.owner`}
                          label={copy.fields.owner}
                          value={support.owner}
                          options={personOptions}
                          onChange={(value) =>
                            updateProvincialSupport(index, {
                              owner: value,
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              `provincialDisabilitySupports.${index}.owner`,
                            )
                          }
                          error={errorFor(
                            `provincialDisabilitySupports.${index}.owner`,
                          )}
                        />
                      ) : null}
                    </div>
                    <div className={styles.row}>
                      <TextField
                        path={`provincialDisabilitySupports.${index}.benefitAmount`}
                        label={copy.fields.supportBenefitAmount}
                        required
                        value={support.benefitAmount}
                        inputMode="decimal"
                        onChange={(value) => {
                          clearRoundingNote(
                            `provincialDisabilitySupports.${index}.benefitUnit`,
                          );
                          updateProvincialSupport(index, {
                            benefitAmount: value,
                          });
                        }}
                        onBlur={() =>
                          markTouched(
                            `provincialDisabilitySupports.${index}.benefitAmount`,
                          )
                        }
                        error={errorFor(
                          `provincialDisabilitySupports.${index}.benefitAmount`,
                        )}
                        hint={copy.hints.supportBenefit}
                      />
                      <SelectField
                        path={`provincialDisabilitySupports.${index}.benefitUnit`}
                        label={copy.fields.supportUnit}
                        value={support.benefitUnit}
                        options={incomeUnitOptions}
                        onChange={(value) =>
                          setProvincialSupportUnit(
                            index,
                            value as IncomeUnit,
                          )
                        }
                        onBlur={() =>
                          markTouched(
                            `provincialDisabilitySupports.${index}.benefitUnit`,
                          )
                        }
                        error={errorFor(
                          `provincialDisabilitySupports.${index}.benefitUnit`,
                        )}
                        hint={roundingHint(
                          `provincialDisabilitySupports.${index}.benefitUnit`,
                          supportCompanion,
                        )}
                      />
                    </div>
                    <div className={styles.row}>
                      <TextField
                        path={`provincialDisabilitySupports.${index}.startAge`}
                        label={copy.fields.supportStartAge}
                        required
                        value={support.startAge}
                        inputMode="numeric"
                        onChange={(value) =>
                          updateProvincialSupport(index, {
                            startAge: value,
                          })
                        }
                        onBlur={() =>
                          markTouched(
                            `provincialDisabilitySupports.${index}.startAge`,
                          )
                        }
                        error={errorFor(
                          `provincialDisabilitySupports.${index}.startAge`,
                        )}
                        hint={copy.hints.supportStartAge}
                      />
                      <TextField
                        path={`provincialDisabilitySupports.${index}.endAge`}
                        label={copy.fields.supportEndAge}
                        required
                        value={support.endAge}
                        inputMode="numeric"
                        onChange={(value) =>
                          updateProvincialSupport(index, { endAge: value })
                        }
                        onBlur={() =>
                          markTouched(
                            `provincialDisabilitySupports.${index}.endAge`,
                          )
                        }
                        error={errorFor(
                          `provincialDisabilitySupports.${index}.endAge`,
                        )}
                        hint={copy.hints.supportEndAge}
                      />
                    </div>
                    <div
                      className={`${styles.row} ${styles.rowSingle}`}
                    >
                      <TextField
                        path={`provincialDisabilitySupports.${index}.indexingShare`}
                        label={copy.fields.supportIndexingShare}
                        value={support.indexingShare}
                        inputMode="decimal"
                        onChange={(value) =>
                          updateProvincialSupport(index, {
                            indexingShare: value,
                          })
                        }
                        onBlur={() =>
                          markTouched(
                            `provincialDisabilitySupports.${index}.indexingShare`,
                          )
                        }
                        error={errorFor(
                          `provincialDisabilitySupports.${index}.indexingShare`,
                        )}
                        hint={copy.hints.supportIndexingShare}
                      />
                    </div>
                  </article>
                );
              })}
            </div>
            <div className={styles.addRow}>
              <Button onClick={addProvincialSupport}>
                {copy.buttons.addProvincialSupport}
              </Button>
            </div>
          </FormSection>
        ) : null}

        {hasExpenses ? (
          <FormSection
            id="expenses"
            title={copy.sections.expenses.title}
            description={copy.sections.expenses.description}
            summary={copy.sections.expenses.summary(
              draft.oneOffExpenses.length,
            )}
            open={open.expenses}
            onToggle={() =>
              setOpen((previous) => ({
                ...previous,
                expenses: !previous.expenses,
              }))
            }
          >
            <div className={styles.items}>
              {draft.oneOffExpenses.map((expense, index) => (
                <article key={`${expense.id}-${index}`} className={styles.item}>
                  <ItemHeader
                    title={
                      expense.label.trim() || copy.item.expense(index + 1)
                    }
                    badge={expense.date || copy.dateRequired}
                    onRemove={() =>
                      update({
                        ...draft,
                        oneOffExpenses: draft.oneOffExpenses.filter(
                          (_, expenseIndex) => expenseIndex !== index,
                        ),
                      })
                    }
                    removeLabel={copy.buttons.removeExpense(index + 1)}
                  />
                  <div className={styles.row}>
                    <TextField
                      path={`oneOffExpenses.${index}.date`}
                      label={copy.fields.date}
                      required
                      type="date"
                      min="1920-01-01"
                      max="2150-12-31"
                      value={expense.date}
                      onChange={(value) =>
                        updateOneOffExpense(index, { date: value })
                      }
                      onBlur={() =>
                        markTouched(`oneOffExpenses.${index}.date`)
                      }
                      error={errorFor(`oneOffExpenses.${index}.date`)}
                      hint={copy.hints.date}
                    />
                    <TextField
                      path={`oneOffExpenses.${index}.amount`}
                      label={copy.fields.amount}
                      required
                      value={expense.amount}
                      inputMode="decimal"
                      onChange={(value) =>
                        updateOneOffExpense(index, { amount: value })
                      }
                      onBlur={() =>
                        markTouched(`oneOffExpenses.${index}.amount`)
                      }
                      error={errorFor(`oneOffExpenses.${index}.amount`)}
                    />
                  </div>
                  <TextField
                    path={`oneOffExpenses.${index}.label`}
                    label={copy.fields.expenseLabel}
                    value={expense.label}
                    onChange={(value) =>
                      updateOneOffExpense(index, { label: value })
                    }
                    onBlur={() =>
                      markTouched(`oneOffExpenses.${index}.label`)
                    }
                    error={errorFor(`oneOffExpenses.${index}.label`)}
                    hint={copy.hints.expenseLabel}
                  />
                </article>
              ))}
            </div>
            <div className={styles.addRow}>
              <Button onClick={addOneOffExpense}>
                {copy.buttons.addExpense}
              </Button>
            </div>
          </FormSection>
        ) : null}

        {hasHome ? (
          <FormSection
            id="home"
            title={copy.sections.home.title}
            description={copy.sections.home.description}
            summary={copy.sections.home.summary(
              draft.homePurchases.length,
              draft.transfers.length,
            )}
            open={open.home}
            onToggle={() =>
              setOpen((previous) => ({ ...previous, home: !previous.home }))
            }
          >
            <h3 className={styles.subheading}>{copy.homePurchases}</h3>
            {draft.homePurchases.length === 0 ? (
              <p className={styles.inlineNote}>{copy.noHomePurchases}</p>
            ) : null}
            <div className={styles.items}>
              {draft.homePurchases.map((purchase, index) => {
                const sourceOptions = (
                  purchase.program === "HBP"
                    ? draft.accounts.filter(
                        (account) => account.type === "RRSP",
                      )
                    : draft.accounts.filter(
                        (account) => account.type === "FHSA",
                      )
                ).map((account) => ({
                  value: account.id,
                  label: account.name.trim() || account.id,
                }));
                const repaymentOptions = draft.accounts
                  .filter((account) => account.type === "RRSP")
                  .map((account) => ({
                    value: account.id,
                    label: account.name.trim() || account.id,
                  }));
                return (
                  <article
                    key={`${purchase.id}-${index}`}
                    className={styles.item}
                  >
                    <ItemHeader
                      title={copy.item.homePurchase(index + 1)}
                      badge={purchase.date || copy.dateRequired}
                      onRemove={() =>
                        update({
                          ...draft,
                          homePurchases: draft.homePurchases.filter(
                            (_, purchaseIndex) => purchaseIndex !== index,
                          ),
                        })
                      }
                      removeLabel={copy.buttons.removeHomePurchase(index + 1)}
                    />
                    <div className={styles.row}>
                      <TextField
                        path={`homePurchases.${index}.date`}
                        label={copy.fields.date}
                        required
                        type="date"
                        min="1920-01-01"
                        max="2150-12-31"
                        value={purchase.date}
                        onChange={(value) =>
                          updateHomePurchase(index, { date: value })
                        }
                        onBlur={() =>
                          markTouched(`homePurchases.${index}.date`)
                        }
                        error={errorFor(`homePurchases.${index}.date`)}
                        hint={copy.hints.date}
                      />
                      <SelectField
                        path={`homePurchases.${index}.program`}
                        label={copy.fields.homeProgram}
                        value={purchase.program}
                        options={[
                          { value: "HBP", label: copy.options.hbp },
                          { value: "FHSA", label: copy.options.fhsa },
                        ]}
                        onChange={(value) =>
                          updateHomePurchase(index, {
                            program: value === "FHSA" ? "FHSA" : "HBP",
                          })
                        }
                        onBlur={() =>
                          markTouched(`homePurchases.${index}.program`)
                        }
                        error={errorFor(`homePurchases.${index}.program`)}
                      />
                    </div>
                    <div className={styles.row}>
                      <SelectField
                        path={`homePurchases.${index}.account`}
                        label={copy.fields.account}
                        value={purchase.account}
                        placeholder={copy.placeholders.account}
                        options={sourceOptions}
                        onChange={(value) =>
                          updateHomePurchase(index, { account: value })
                        }
                        onBlur={() =>
                          markTouched(`homePurchases.${index}.account`)
                        }
                        error={errorFor(`homePurchases.${index}.account`)}
                      />
                      <TextField
                        path={`homePurchases.${index}.amount`}
                        label={copy.fields.amount}
                        required
                        value={purchase.amount}
                        inputMode="decimal"
                        onChange={(value) =>
                          updateHomePurchase(index, { amount: value })
                        }
                        onBlur={() =>
                          markTouched(`homePurchases.${index}.amount`)
                        }
                        error={errorFor(`homePurchases.${index}.amount`)}
                        hint={copy.hints.homePurchase}
                      />
                    </div>
                    {purchase.program === "HBP" ? (
                      <>
                        <div className={styles.row}>
                          <SelectField
                            path={`homePurchases.${index}.repayment.mode`}
                            label={copy.fields.repaymentMode}
                            value={purchase.repaymentMode}
                            options={[
                              {
                                value: "minimum",
                                label: copy.options.minimum,
                              },
                              { value: "custom", label: copy.options.custom },
                              { value: "none", label: copy.options.none },
                            ]}
                            onChange={(value) =>
                              updateHomePurchase(index, {
                                repaymentMode:
                                  value === "custom"
                                    ? "custom"
                                    : value === "none"
                                      ? "none"
                                      : "minimum",
                              })
                            }
                            onBlur={() =>
                              markTouched(
                                `homePurchases.${index}.repayment.mode`,
                              )
                            }
                            error={errorFor(
                              `homePurchases.${index}.repayment.mode`,
                            )}
                            hint={copy.hints.repayment}
                          />
                          {purchase.repaymentMode === "custom" ? (
                            <TextField
                              path={`homePurchases.${index}.repayment.annualAmount`}
                              label={copy.fields.annualAmount}
                              required
                              value={purchase.annualAmount}
                              inputMode="decimal"
                              onChange={(value) =>
                                updateHomePurchase(index, {
                                  annualAmount: value,
                                })
                              }
                              onBlur={() =>
                                markTouched(
                                  `homePurchases.${index}.repayment.annualAmount`,
                                )
                              }
                              error={errorFor(
                                `homePurchases.${index}.repayment.annualAmount`,
                              )}
                            />
                          ) : null}
                        </div>
                        <SelectField
                          path={`homePurchases.${index}.repaymentAccount`}
                          label={copy.fields.repaymentAccount}
                          value={purchase.repaymentAccount}
                          options={[
                            {
                              value: "",
                              label: copy.options.sameAsSource,
                            },
                            ...repaymentOptions,
                          ]}
                          onChange={(value) =>
                            updateHomePurchase(index, {
                              repaymentAccount: value,
                            })
                          }
                          onBlur={() =>
                            markTouched(
                              `homePurchases.${index}.repaymentAccount`,
                            )
                          }
                          error={errorFor(
                            `homePurchases.${index}.repaymentAccount`,
                          )}
                        />
                      </>
                    ) : null}
                  </article>
                );
              })}
            </div>
            <div className={styles.addRow}>
              <Button
                small
                onClick={() => addHomePurchase("HBP")}
                disabled={
                  !draft.accounts.some(
                    (account) => account.type === "RRSP",
                  )
                }
              >
                {copy.buttons.addHomePurchase} (HBP)
              </Button>
              <Button
                small
                onClick={() => addHomePurchase("FHSA")}
                disabled={
                  !draft.accounts.some(
                    (account) => account.type === "FHSA",
                  )
                }
              >
                {copy.buttons.addHomePurchase} (FHSA)
              </Button>
            </div>

            <h3 className={styles.subheading}>{copy.transfers}</h3>
            {draft.transfers.length === 0 ? (
              <p className={styles.inlineNote}>{copy.noTransfers}</p>
            ) : null}
            <div className={styles.items}>
              {draft.transfers.map((transfer, index) => (
                <article
                  key={`${transfer.id}-${index}`}
                  className={styles.item}
                >
                  <ItemHeader
                    title={copy.item.transfer(index + 1)}
                    badge={transfer.date || copy.dateRequired}
                    onRemove={() =>
                      update({
                        ...draft,
                        transfers: draft.transfers.filter(
                          (_, transferIndex) => transferIndex !== index,
                        ),
                      })
                    }
                    removeLabel={copy.buttons.removeTransfer(index + 1)}
                  />
                  <div className={styles.row}>
                    <TextField
                      path={`transfers.${index}.date`}
                      label={copy.fields.date}
                      required
                      type="date"
                      min="1920-01-01"
                      max="2150-12-31"
                      value={transfer.date}
                      onChange={(value) =>
                        updateTransfer(index, { date: value })
                      }
                      onBlur={() =>
                        markTouched(`transfers.${index}.date`)
                      }
                      error={errorFor(`transfers.${index}.date`)}
                      hint={copy.hints.date}
                    />
                    <TextField
                      path={`transfers.${index}.amount`}
                      label={copy.fields.amount}
                      required
                      value={transfer.amount}
                      inputMode="decimal"
                      onChange={(value) =>
                        updateTransfer(index, { amount: value })
                      }
                      onBlur={() =>
                        markTouched(`transfers.${index}.amount`)
                      }
                      error={errorFor(`transfers.${index}.amount`)}
                      hint={copy.hints.transfer}
                    />
                  </div>
                  <div className={styles.row}>
                    <SelectField
                      path={`transfers.${index}.fromAccount`}
                      label={copy.fields.transferFrom}
                      value={transfer.fromAccount}
                      placeholder={copy.placeholders.account}
                      options={draft.accounts.map((account) => ({
                        value: account.id,
                        label: account.name.trim() || account.id,
                      }))}
                      onChange={(value) =>
                        updateTransfer(index, { fromAccount: value })
                      }
                      onBlur={() =>
                        markTouched(`transfers.${index}.fromAccount`)
                      }
                      error={errorFor(`transfers.${index}.fromAccount`)}
                    />
                    <SelectField
                      path={`transfers.${index}.toAccount`}
                      label={copy.fields.transferTo}
                      value={transfer.toAccount}
                      placeholder={copy.placeholders.account}
                      options={draft.accounts.map((account) => ({
                        value: account.id,
                        label: account.name.trim() || account.id,
                      }))}
                      onChange={(value) =>
                        updateTransfer(index, { toAccount: value })
                      }
                      onBlur={() =>
                        markTouched(`transfers.${index}.toAccount`)
                      }
                      error={errorFor(`transfers.${index}.toAccount`)}
                    />
                  </div>
                </article>
              ))}
            </div>
            <div className={styles.addRow}>
              <Button
                small
                onClick={addTransfer}
                disabled={draft.accounts.length < 2}
              >
                {copy.buttons.addTransfer}
              </Button>
            </div>
          </FormSection>
        ) : null}

        {hasEvents ? (
          <FormSection
            id="events"
            title={copy.sections.events.title}
            description={copy.sections.events.description}
            summary={copy.sections.events.summary(draft.events.length)}
            open={open.events}
            onToggle={() =>
              setOpen((previous) => ({ ...previous, events: !previous.events }))
            }
          >
            <div className={styles.items}>
              {draft.events.map((event, index) => (
                <article key={`${event.id}-${index}`} className={styles.item}>
                  <ItemHeader
                    title={copy.item.datedAmount(index + 1)}
                    badge={event.date || copy.dateRequired}
                    onRemove={() =>
                      update({
                        ...draft,
                        events: draft.events.filter(
                          (_, eventIndex) => eventIndex !== index,
                        ),
                      })
                    }
                    removeLabel={copy.buttons.removeDatedAmount(index + 1)}
                  />
                  <div className={styles.row}>
                    <TextField
                      path={`events.${index}.date`}
                      label={copy.fields.date}
                      required
                      type="date"
                      min="1920-01-01"
                      max="2150-12-31"
                      value={event.date}
                      onChange={(value) =>
                        updateEvent(index, { date: value })
                      }
                      onBlur={() =>
                        markTouched(`events.${index}.date`)
                      }
                      error={errorFor(`events.${index}.date`)}
                      hint={copy.hints.date}
                    />
                    <TextField
                      path={`events.${index}.amount`}
                      label={copy.fields.amount}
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
                      hint={copy.hints.eventAmount}
                    />
                  </div>
                  <SelectField
                    path={`events.${index}.account`}
                    label={copy.fields.account}
                    value={event.account}
                    placeholder={copy.placeholders.account}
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
                    hint={copy.hints.eventAccount}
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
      </form>
      {pendingConfirm ? (
        <ConfirmDialog
          title={pendingConfirm.title}
          description={pendingConfirm.description}
          confirmLabel={pendingConfirm.confirmLabel}
          cancelLabel={messages.common.cancel}
          onConfirm={confirmPending}
          onCancel={() => setPendingConfirm(null)}
        />
      ) : null}
    </AppShell>
  );
}
