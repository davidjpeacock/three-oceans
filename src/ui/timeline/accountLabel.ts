/**
 * Display labels for drawdown accounts. The model carries the account name, its
 * legal type, and the optional vehicle; this module composes them at the UI
 * boundary. The account key, never this label, is the stable identity.
 */
const SEPARATOR = " · ";

/**
 * Account names are free text, so a name may state the legal type in English or
 * French. These pairs mirror the glossary in doc/I18N.md; matching only affects
 * whether the type token is repeated, never the text that is displayed.
 */
const LEGAL_TYPE_TERMS: Readonly<Record<string, readonly string[]>> = {
  RRSP: ["RRSP", "REER"],
  RRIF: ["RRIF", "FERR"],
  LIRA: ["LIRA", "CRI"],
  LIF: ["LIF", "FRV"],
  DC: ["DC", "CD"],
  TFSA: ["TFSA", "CELI"],
  RDSP: ["RDSP", "REEI"],
};

type AccountLabelInput = {
  readonly name: string;
  readonly type: string;
  /** The legal account that supplied the balance; defaults to `type`. */
  readonly sourceType?: string | undefined;
  readonly vehicle?: string | undefined;
};

function words(value: string): ReadonlySet<string> {
  return new Set(
    value
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean),
  );
}

function namesLegalType(name: string, type: string): boolean {
  const terms = LEGAL_TYPE_TERMS[type] ?? [type];
  const tokens = words(name);
  return terms.some((term) => tokens.has(term.toLowerCase()));
}

/**
 * `name`, the legal type when the name does not already name it, and the
 * vehicle when one is set, joined with the shared separator. The legal type
 * comes from `sourceType`, so an unlocked LIRA half keeps the LIRA wrapper even
 * though drawdown treats it as RRSP income.
 */
export function drawdownAccountLabel(account: AccountLabelInput): string {
  const wrapperType = account.sourceType ?? account.type;
  const parts = [account.name];
  if (!namesLegalType(account.name, wrapperType)) {
    parts.push(wrapperType);
  }
  const vehicle = account.vehicle?.trim();
  if (vehicle) parts.push(vehicle);
  return parts.join(SEPARATOR);
}
