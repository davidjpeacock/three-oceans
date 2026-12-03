/**
 * Phase 0 parity-corpus extractor.
 *
 * This script is deliberately temporary. It loads the frozen v0.8.2 Google
 * Apps Script engine, runs a deterministic set of scenarios through it, and
 * writes the labelled outputs to `corpus/`. It is committed with the corpus as
 * provenance and deleted together with the `.gs` sources in Phase 1.
 *
 * Usage:
 *   node corpus/extraction/extract.mjs          # regenerate corpus
 *   node corpus/extraction/extract.mjs --check  # compare, write nothing
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

// The old engine uses Utilities.formatDate / parseDate against the sheet
// timezone. Pin the process to the same zone before any Date is constructed so
// the extraction is deterministic on every machine.
const TIMEZONE = "America/Toronto";
process.env.TZ = TIMEZONE;

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const CORPUS_DIR = join(ROOT, "corpus");
const FULL_DIR = join(CORPUS_DIR, "cases", "full");
const DIGESTS_PATH = join(CORPUS_DIR, "digests.json");
const MANIFEST_PATH = join(CORPUS_DIR, "manifest.json");

const SOURCE = {
  tag: "sheets-final",
  version: "0.8.2",
  commit: "bad52e820aaf608fcc9d46b23da1e28ceee654bc",
  timezone: TIMEZONE,
  extractor: "corpus/extraction/extract.mjs",
};

const FIXED_UPDATED_AT = "2026-12-03T15:04:05-05:00";
const RANDOM_SEED = 20261203;
const RANDOM_CASE_COUNT = 280;

// ---------------------------------------------------------------------------
// Frozen engine loading
// ---------------------------------------------------------------------------

function formatDateInTimezone(date, timeZone, pattern) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type) => parts.find((entry) => entry.type === type)?.value ?? "";
  const ymd = `${part("year")}-${part("month")}-${part("day")}`;
  if (pattern === "yyyy-MM-dd") return ymd;
  if (pattern === "yyyy-MM") return ymd.slice(0, 7);
  return ymd;
}

function parseDateInTimezone(value, timeZone) {
  const match = String(value).match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}):(\d{2}))?$/,
  );
  if (!match) return new Date(Number.NaN);
  if (timeZone !== TIMEZONE) {
    throw new Error(`Unexpected timezone in Utilities.parseDate: ${timeZone}`);
  }
  return new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4] ?? 12),
    Number(match[5] ?? 0),
    Number(match[6] ?? 0),
  );
}

function loadEngine() {
  const fakeSpreadsheet = {
    getSpreadsheetTimeZone: () => TIMEZONE,
  };

  const sandbox = {
    console,
    SpreadsheetApp: {
      getActiveSpreadsheet: () => fakeSpreadsheet,
      flush: () => undefined,
    },
    Utilities: {
      formatDate: formatDateInTimezone,
      parseDate: (value, timeZone) => parseDateInTimezone(value, timeZone),
    },
    Session: {
      getScriptTimeZone: () => TIMEZONE,
    },
    Charts: {},
    LockService: {},
  };

  const context = vm.createContext(sandbox);
  const files = [
    "Main.gs",
    "AppConfig.gs",
    "SheetSupport.gs",
    "SetupSheet.gs",
    "ProjectionEngine.gs",
    "RetirementDrawdown.gs",
    "DebtPayoff.gs",
  ];
  const source = files
    .map((file) => readFileSync(join(ROOT, "src", file), "utf8"))
    .join("\n\n");
  vm.runInContext(source, context, { filename: "legacy-engine.gs" });

  for (const name of [
    "buildProjectionData",
    "buildDrawdownData",
    "computeDebtModel",
    "accountTaxCategory_",
  ]) {
    if (typeof context[name] !== "function") {
      throw new Error(`Legacy engine did not expose ${name}`);
    }
  }

  return context;
}

// ---------------------------------------------------------------------------
// Scenario builders
// ---------------------------------------------------------------------------

const PROVINCE_NAMES = {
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

const DEFAULT_YOU = {
  birthDate: "1970-06-15",
  province: "ON",
  lifJurisdiction: "ON",
  planStartAge: 65,
  planEndAge: 95,
  rrspConversionAge: 71,
  liraConversionAge: 71,
  liraUnlockPercent: 0,
};

const DEFAULT_ASSUMPTIONS = {
  inflationRate: 0.02,
  horizon: { length: 30, unit: "Years" },
  desiredAfterTaxIncome: 60000,
  cpp: { baseAt65: 14000, startAge: 65 },
  oas: { baseAt65: 8000, startAge: 65 },
};

const DEFAULT_ROLLOVER = {
  enabled: false,
  account: "Proportional",
  vehicle: "Any",
};

function makeScenario({
  you = {},
  assumptions = {},
  accounts = [],
  debts = {},
  pensions = [],
  events = [],
}) {
  return {
    schemaVersion: 1,
    updatedAt: FIXED_UPDATED_AT,
    settings: { currency: "CAD", locale: "en-CA" },
    you: { ...DEFAULT_YOU, ...you },
    assumptions: {
      ...DEFAULT_ASSUMPTIONS,
      ...assumptions,
      horizon: { ...DEFAULT_ASSUMPTIONS.horizon, ...(assumptions.horizon ?? {}) },
      cpp: { ...DEFAULT_ASSUMPTIONS.cpp, ...(assumptions.cpp ?? {}) },
      oas: { ...DEFAULT_ASSUMPTIONS.oas, ...(assumptions.oas ?? {}) },
    },
    accounts,
    debts: {
      loans: [],
      strategy: "Avalanche",
      monthlyTopUp: 0,
      rollover: { ...DEFAULT_ROLLOVER },
      lumpSums: [],
      ...debts,
      rollover: { ...DEFAULT_ROLLOVER, ...(debts.rollover ?? {}) },
    },
    pensions,
    events,
  };
}

function account(id, type, overrides = {}) {
  const result = {
    id,
    name: `Account ${id}`,
    vehicle: "VEQT",
    startBalance: 100000,
    monthlyContribution: 0,
    annualReturn: 0.06,
    type,
    ...overrides,
  };
  if (type === "TFSA" && result.retirement === undefined) {
    result.retirement = true;
  }
  return result;
}

function loan(id, overrides = {}) {
  return {
    id,
    name: `Loan ${id}`,
    balance: 5000,
    minPayment: 100,
    rate: 0.1,
    ...overrides,
  };
}

function pension(id, overrides = {}) {
  return {
    id,
    name: `Pension ${id}`,
    startAge: 65,
    annualBenefit: 30000,
    bridgeTo65: 0,
    indexingShare: 1,
    ...overrides,
  };
}

function event(id, overrides = {}) {
  return {
    id,
    date: "2027-01",
    amount: 10000,
    account: "a_1",
    ...overrides,
  };
}

function debtLumpSum(id, overrides = {}) {
  return {
    id,
    date: "2027-01",
    amount: 1000,
    target: null,
    ...overrides,
  };
}

function addCase(list, id, description, today, input) {
  list.push({ id, description, today, input });
}

// ---------------------------------------------------------------------------
// Hand-written corpus cases
// ---------------------------------------------------------------------------

function fullCases() {
  const cases = [];

  addCase(
    cases,
    "full-ontario-accumulator",
    "Ontario accumulator with two debts, targeted and untargeted debt lump sums, and account lump sums.",
    "2026-01-15",
    makeScenario({
      you: { birthDate: "1970-06-15", province: "ON", lifJurisdiction: "ON" },
      assumptions: {
        inflationRate: 0.02,
        horizon: { length: 25, unit: "Years" },
        desiredAfterTaxIncome: 60000,
        cpp: { baseAt65: 14000, startAge: 65 },
        oas: { baseAt65: 8000, startAge: 65 },
      },
      accounts: [
        account("a_1", "RRSP", {
          name: "Personal RRSP",
          vehicle: "VEQT",
          startBalance: 250000,
          monthlyContribution: 500,
          annualReturn: 0.07,
        }),
        account("a_2", "TFSA", {
          name: "Personal TFSA",
          vehicle: "VEQT",
          startBalance: 80000,
          monthlyContribution: 583.33,
          annualReturn: 0.06,
        }),
        account("a_3", "LIRA", {
          name: "Locked-In LIRA",
          vehicle: "VEQT",
          startBalance: 120000,
          monthlyContribution: 0,
          annualReturn: 0.065,
        }),
      ],
      events: [
        event("e_1", { date: "2028-06", amount: 15000, account: "a_1" }),
        event("e_2", { date: "2030-01", amount: -10000, account: "a_2" }),
      ],
      debts: {
        loans: [
          loan("l_1", { name: "Credit Card", balance: 8000, minPayment: 200, rate: 0.1999 }),
          loan("l_2", { name: "Line of Credit", balance: 15000, minPayment: 300, rate: 0.0845 }),
        ],
        strategy: "Avalanche",
        monthlyTopUp: 300,
        rollover: { enabled: true, account: "Proportional", vehicle: "Any" },
        lumpSums: [
          debtLumpSum("dl_1", { date: "2027-01", amount: 5000, target: "l_1" }),
          debtLumpSum("dl_2", { date: "2028-03", amount: 2000, target: null }),
        ],
      },
    }),
  );

  addCase(
    cases,
    "full-quebec-db-lif",
    "Quebec early retiree with a defined benefit pension, bridge benefit, LIF, RRSP, and TFSA.",
    "2026-01-15",
    makeScenario({
      you: {
        birthDate: "1966-03-02",
        province: "QC",
        lifJurisdiction: "QC",
        planStartAge: 60,
        planEndAge: 90,
      },
      assumptions: {
        inflationRate: 0.02,
        horizon: { length: 30, unit: "Years" },
        desiredAfterTaxIncome: 90000,
        cpp: { baseAt65: 12000, startAge: 60 },
        oas: { baseAt65: 7000, startAge: 65 },
      },
      accounts: [
        account("a_1", "LIF", {
          name: "LIF Account",
          vehicle: "XBAL",
          startBalance: 300000,
          annualReturn: 0.055,
        }),
        account("a_2", "RRSP", {
          name: "RRSP Account",
          vehicle: "XBAL",
          startBalance: 400000,
          annualReturn: 0.06,
        }),
        account("a_3", "TFSA", {
          name: "TFSA Account",
          vehicle: "XBAL",
          startBalance: 100000,
          annualReturn: 0.05,
        }),
      ],
      pensions: [
        pension("p_1", {
          name: "Public Service Pension",
          startAge: 60,
          annualBenefit: 45000,
          bridgeTo65: 12000,
          indexingShare: 1,
        }),
      ],
    }),
  );

  addCase(
    cases,
    "full-snowball-rollover",
    "Snowball payoff with a targeted rollover into a specific TFSA account and vehicle.",
    "2026-01-15",
    makeScenario({
      you: {
        birthDate: "1975-11-20",
        province: "BC",
        lifJurisdiction: "BC",
        planStartAge: 62,
      },
      assumptions: {
        inflationRate: 0.025,
        horizon: { length: 20, unit: "Years" },
        desiredAfterTaxIncome: 55000,
        cpp: { baseAt65: 13000, startAge: 67 },
        oas: { baseAt65: 7500, startAge: 70 },
      },
      accounts: [
        account("a_1", "RRSP", {
          name: "RRSP Main",
          vehicle: "XEQT",
          startBalance: 180000,
          monthlyContribution: 400,
          annualReturn: 0.07,
        }),
        account("a_2", "TFSA", {
          name: "TFSA Main",
          vehicle: "XEQT",
          startBalance: 60000,
          monthlyContribution: 300,
          annualReturn: 0.065,
        }),
      ],
      debts: {
        loans: [
          loan("l_1", { name: "Visa", balance: 4000, minPayment: 100, rate: 0.22 }),
          loan("l_2", { name: "Student Loan", balance: 12000, minPayment: 250, rate: 0.07 }),
          loan("l_3", { name: "Car Loan", balance: 9000, minPayment: 300, rate: 0.05 }),
        ],
        strategy: "Snowball",
        monthlyTopUp: 500,
        rollover: { enabled: true, account: "a_2", vehicle: "XEQT" },
        lumpSums: [
          debtLumpSum("dl_1", { date: "2026-06", amount: 3000, target: "l_1" }),
        ],
      },
    }),
  );

  addCase(
    cases,
    "full-tfsa-only-no-debt",
    "No debts and a TFSA-only portfolio, exercising the empty debt path and tax-free drawdown shield.",
    "2026-01-15",
    makeScenario({
      you: {
        birthDate: "1980-01-01",
        province: "AB",
        lifJurisdiction: "AB",
        planStartAge: 55,
        planEndAge: 90,
      },
      assumptions: {
        inflationRate: 0.02,
        horizon: { length: 30, unit: "Years" },
        desiredAfterTaxIncome: 45000,
        cpp: { baseAt65: 10000, startAge: 60 },
        oas: { baseAt65: 7000, startAge: 65 },
      },
      accounts: [
        account("a_1", "TFSA", {
          name: "TFSA Only",
          vehicle: "VGRO",
          startBalance: 500000,
          monthlyContribution: 1000,
          annualReturn: 0.06,
        }),
      ],
    }),
  );

  addCase(
    cases,
    "full-ontario-transitions",
    "Ontario boundary case: December 31 birthdate, January 1 today, a current-month lump sum, LIRA unlocking, and RRSP conversion.",
    "2026-01-01",
    makeScenario({
      you: {
        birthDate: "1955-12-31",
        province: "ON",
        lifJurisdiction: "ON",
        planStartAge: 65,
        planEndAge: 95,
        rrspConversionAge: 70,
        liraConversionAge: 65,
        liraUnlockPercent: 0.5,
      },
      assumptions: {
        inflationRate: 0.02,
        horizon: { length: 10, unit: "Years" },
        desiredAfterTaxIncome: 70000,
        cpp: { baseAt65: 12000, startAge: 65 },
        oas: { baseAt65: 8000, startAge: 65 },
      },
      accounts: [
        account("a_1", "RRSP", {
          name: "RRSP core",
          vehicle: "VEQT",
          startBalance: 500000,
          annualReturn: 0.06,
        }),
        account("a_2", "LIRA", {
          name: "LIRA core",
          vehicle: "VEQT",
          startBalance: 300000,
          annualReturn: 0.055,
        }),
        account("a_3", "TFSA", {
          name: "TFSA core",
          vehicle: "VEQT",
          startBalance: 100000,
          annualReturn: 0.05,
        }),
      ],
      events: [event("e_1", { date: "2026-01", amount: 10000, account: "a_1" })],
      debts: {
        loans: [
          loan("l_1", { name: "Card", balance: 5000, minPayment: 150, rate: 0.1999 }),
          loan("l_2", { name: "Line", balance: 10000, minPayment: 250, rate: 0.08 }),
        ],
        monthlyTopUp: 200,
        lumpSums: [
          debtLumpSum("dl_1", { date: "2026-01", amount: 2000, target: "l_1" }),
        ],
      },
    }),
  );

  addCase(
    cases,
    "full-oas-clawback",
    "High-income Ontario retiree whose OAS benefit is reduced by the clawback.",
    "2026-06-30",
    makeScenario({
      you: {
        birthDate: "1961-07-15",
        province: "ON",
        lifJurisdiction: "ON",
        planStartAge: 60,
        planEndAge: 90,
      },
      assumptions: {
        inflationRate: 0.025,
        horizon: { length: 30, unit: "Years" },
        desiredAfterTaxIncome: 95000,
        cpp: { baseAt65: 15000, startAge: 65 },
        oas: { baseAt65: 9000, startAge: 65 },
      },
      accounts: [
        account("a_1", "RRSP", {
          name: "RRSP large",
          vehicle: "VEQT",
          startBalance: 900000,
          annualReturn: 0.05,
        }),
        account("a_2", "RRIF", {
          name: "RRIF large",
          vehicle: "VEQT",
          startBalance: 300000,
          annualReturn: 0.045,
        }),
        account("a_3", "TFSA", {
          name: "TFSA large",
          vehicle: "VEQT",
          startBalance: 200000,
          annualReturn: 0.04,
        }),
      ],
      pensions: [
        pension("p_1", {
          startAge: 60,
          annualBenefit: 30000,
          bridgeTo65: 10000,
          indexingShare: 0.5,
        }),
      ],
    }),
  );

  addCase(
    cases,
    "full-lira-unlock",
    "Manitoba LIRA fully unlocked at age 65, split into locked and unlocked drawdown accounts.",
    "2026-01-15",
    makeScenario({
      you: {
        birthDate: "1966-05-15",
        province: "MB",
        lifJurisdiction: "MB",
        planStartAge: 65,
        planEndAge: 95,
        liraConversionAge: 65,
        liraUnlockPercent: 1,
      },
      assumptions: {
        inflationRate: 0.02,
        horizon: { length: 30, unit: "Years" },
        desiredAfterTaxIncome: 60000,
        cpp: { baseAt65: 12000, startAge: 65 },
        oas: { baseAt65: 7800, startAge: 65 },
      },
      accounts: [
        account("a_1", "LIRA", {
          name: "LIRA large",
          vehicle: "VEQT",
          startBalance: 400000,
          annualReturn: 0.055,
        }),
        account("a_2", "RRSP", {
          name: "RRSP large",
          vehicle: "VEQT",
          startBalance: 200000,
          annualReturn: 0.06,
        }),
        account("a_3", "TFSA", {
          name: "TFSA large",
          vehicle: "VEQT",
          startBalance: 100000,
          annualReturn: 0.05,
        }),
      ],
    }),
  );

  return cases;
}

function namedDigestCases() {
  const cases = [];
  const add = (id, description, today, input) =>
    addCase(cases, id, description, today, input);

  add(
    "boundary-birth-jan-1",
    "January 1 birthdate: no age turn in the drawdown start year.",
    "2026-01-15",
    makeScenario({
      you: { birthDate: "1970-01-01", planStartAge: 65, planEndAge: 90 },
      accounts: [account("a_1", "RRSP", { startBalance: 500000 })],
    }),
  );

  add(
    "boundary-birth-dec-31",
    "December 31 birthdate: the drawdown start year turns the age.",
    "2026-01-15",
    makeScenario({
      you: { birthDate: "1970-12-31", planStartAge: 65, planEndAge: 90 },
      accounts: [account("a_1", "RRSP", { startBalance: 500000 })],
    }),
  );

  add(
    "boundary-today-jan-1",
    "Today is January 1; the projection begins in February.",
    "2026-01-01",
    makeScenario({
      you: { birthDate: "1970-06-15", planStartAge: 65 },
      accounts: [account("a_1", "RRSP", { monthlyContribution: 500 })],
      events: [event("e_1", { date: "2026-01", amount: 1000, account: "a_1" })],
    }),
  );

  add(
    "boundary-today-dec-31",
    "Today is December 31; the projection begins next January.",
    "2026-12-31",
    makeScenario({
      you: { birthDate: "1970-06-15", planStartAge: 65 },
      accounts: [account("a_1", "RRSP", { monthlyContribution: 500 })],
      events: [event("e_1", { date: "2027-01", amount: 1000, account: "a_1" })],
    }),
  );

  add(
    "boundary-rrsp-conversion-current-year",
    "RRSP conversion occurs in the current drawdown year.",
    "2026-01-15",
    makeScenario({
      you: {
        birthDate: "1955-12-31",
        planStartAge: 65,
        planEndAge: 95,
        rrspConversionAge: 70,
      },
      assumptions: { horizon: { length: 5, unit: "Years" } },
      accounts: [account("a_1", "RRSP", { startBalance: 750000 })],
    }),
  );

  add(
    "boundary-lif-age-bands",
    "LIF covering ages 50 through 100 exercises every LIF maximum rate band.",
    "2026-01-15",
    makeScenario({
      you: {
        birthDate: "1976-01-01",
        province: "ON",
        lifJurisdiction: "ON",
        planStartAge: 50,
        planEndAge: 100,
      },
      assumptions: { horizon: { length: 5, unit: "Years" } },
      accounts: [account("a_1", "LIF", { startBalance: 1000000 })],
    }),
  );

  for (const [label, unlock] of [
    ["0", 0],
    ["50", 0.5],
    ["100", 1],
  ]) {
    add(
      `boundary-lira-unlock-${label}`,
      `LIRA unlock at ${label}% in Manitoba.`,
      "2026-01-15",
      makeScenario({
        you: {
          birthDate: "1960-05-15",
          province: "MB",
          lifJurisdiction: "MB",
          planStartAge: 65,
          planEndAge: 90,
          liraConversionAge: 65,
          liraUnlockPercent: unlock,
        },
        accounts: [account("a_1", "LIRA", { startBalance: 500000 })],
      }),
    );
  }

  add(
    "boundary-oas-clawback-onset",
    "Target income just above the OAS clawback threshold.",
    "2026-01-15",
    makeScenario({
      you: { birthDate: "1966-01-01", planStartAge: 65, planEndAge: 90 },
      assumptions: {
        desiredAfterTaxIncome: 96000,
        cpp: { baseAt65: 12000, startAge: 65 },
        oas: { baseAt65: 8000, startAge: 65 },
      },
      accounts: [
        account("a_1", "RRSP", { startBalance: 1000000, annualReturn: 0.05 }),
        account("a_2", "TFSA", { startBalance: 100000, annualReturn: 0.04 }),
      ],
    }),
  );

  add(
    "boundary-zero-balances",
    "Accounts exist but every balance and cash flow is zero.",
    "2026-01-15",
    makeScenario({
      accounts: [
        account("a_1", "RRSP", { startBalance: 0, monthlyContribution: 0 }),
        account("a_2", "TFSA", { startBalance: 0, monthlyContribution: 0 }),
      ],
    }),
  );

  add(
    "boundary-single-month-horizon",
    "A one-month horizon with drawdown already in the past.",
    "2026-01-15",
    makeScenario({
      you: { birthDate: "1975-01-01", planStartAge: 50, planEndAge: 80 },
      assumptions: { horizon: { length: 1, unit: "Months" } },
      accounts: [account("a_1", "RRSP", { startBalance: 100000 })],
    }),
  );

  add(
    "boundary-horizon-months",
    "A six-month horizon expressed in months.",
    "2026-06-15",
    makeScenario({
      assumptions: { horizon: { length: 6, unit: "Months" } },
      accounts: [account("a_1", "RRSP", { monthlyContribution: 250 })],
    }),
  );

  add(
    "boundary-horizon-one-year",
    "A one-year horizon.",
    "2026-06-15",
    makeScenario({
      assumptions: { horizon: { length: 1, unit: "Years" } },
      accounts: [account("a_1", "RRSP", { monthlyContribution: 250 })],
    }),
  );

  add(
    "boundary-lump-current-month",
    "A lump sum dated in the current month, before the projection's first row.",
    "2026-06-15",
    makeScenario({
      accounts: [account("a_1", "RRSP", { startBalance: 100000 })],
      events: [event("e_1", { date: "2026-06", amount: 50000, account: "a_1" })],
    }),
  );

  add(
    "boundary-negative-lump",
    "A negative event withdraws from an account.",
    "2026-06-15",
    makeScenario({
      accounts: [account("a_1", "RRSP", { startBalance: 100000 })],
      events: [event("e_1", { date: "2027-01", amount: -40000, account: "a_1" })],
    }),
  );

  add(
    "boundary-negative-return",
    "A negative annual return.",
    "2026-01-15",
    makeScenario({
      accounts: [account("a_1", "RRSP", { startBalance: 100000, annualReturn: -0.5 })],
    }),
  );

  add(
    "boundary-zero-return",
    "A zero annual return.",
    "2026-01-15",
    makeScenario({
      accounts: [account("a_1", "RRSP", { startBalance: 100000, annualReturn: 0 })],
    }),
  );

  add(
    "boundary-high-return",
    "A high annual return over a long horizon.",
    "2026-01-15",
    makeScenario({
      assumptions: { horizon: { length: 40, unit: "Years" } },
      accounts: [account("a_1", "RRSP", { startBalance: 500000, annualReturn: 0.2 })],
    }),
  );

  add(
    "boundary-tiny-balance",
    "A one-cent starting balance.",
    "2026-01-15",
    makeScenario({
      accounts: [account("a_1", "RRSP", { startBalance: 0.01 })],
    }),
  );

  add(
    "boundary-zero-inflation",
    "Zero inflation.",
    "2026-01-15",
    makeScenario({
      assumptions: { inflationRate: 0, desiredAfterTaxIncome: 60000 },
      accounts: [account("a_1", "RRSP", { startBalance: 500000 })],
    }),
  );

  add(
    "boundary-negative-inflation",
    "Negative inflation.",
    "2026-01-15",
    makeScenario({
      assumptions: { inflationRate: -0.02, desiredAfterTaxIncome: 60000 },
      accounts: [account("a_1", "RRSP", { startBalance: 500000 })],
    }),
  );

  add(
    "boundary-quebec-abatement",
    "Quebec federal abatement at a high income.",
    "2026-01-15",
    makeScenario({
      you: { birthDate: "1960-01-01", province: "QC", lifJurisdiction: "QC", planStartAge: 65 },
      assumptions: { desiredAfterTaxIncome: 150000 },
      accounts: [
        account("a_1", "RRSP", { startBalance: 1500000 }),
        account("a_2", "TFSA", { startBalance: 200000 }),
      ],
      pensions: [pension("p_1", { annualBenefit: 50000 })],
    }),
  );

  add(
    "boundary-mb-bpa-phaseout",
    "Manitoba basic personal amount phase-out at income above $200,000.",
    "2026-01-15",
    makeScenario({
      you: { birthDate: "1960-01-01", province: "MB", lifJurisdiction: "MB", planStartAge: 65 },
      assumptions: { desiredAfterTaxIncome: 250000 },
      accounts: [account("a_1", "RRSP", { startBalance: 2000000 })],
      pensions: [pension("p_1", { annualBenefit: 100000 })],
    }),
  );

  add(
    "boundary-ontario-surtax",
    "Ontario surtax and health premium at a high income.",
    "2026-01-15",
    makeScenario({
      you: { birthDate: "1960-01-01", province: "ON", lifJurisdiction: "ON", planStartAge: 65 },
      assumptions: { desiredAfterTaxIncome: 150000 },
      accounts: [
        account("a_1", "RRSP", { startBalance: 1500000 }),
        account("a_2", "TFSA", { startBalance: 100000 }),
      ],
      pensions: [pension("p_1", { annualBenefit: 50000 })],
    }),
  );

  add(
    "boundary-db-only",
    "A defined benefit pension with no investment accounts; drawdown is not empty.",
    "2026-01-15",
    makeScenario({
      you: { birthDate: "1960-01-01", planStartAge: 65, planEndAge: 90 },
      pensions: [pension("p_1", { annualBenefit: 60000 })],
    }),
  );

  add(
    "boundary-empty-portfolio",
    "No accounts and no pension; both projection and drawdown are empty.",
    "2026-01-15",
    makeScenario({}),
  );

  add(
    "boundary-rrif-direct",
    "A direct RRIF account.",
    "2026-01-15",
    makeScenario({
      you: { birthDate: "1955-01-01", planStartAge: 71, planEndAge: 95 },
      accounts: [account("a_1", "RRIF", { startBalance: 500000 })],
    }),
  );

  add(
    "boundary-lif-direct",
    "A direct LIF account in Ontario.",
    "2026-01-15",
    makeScenario({
      you: { birthDate: "1960-01-01", province: "ON", lifJurisdiction: "ON", planStartAge: 65 },
      accounts: [account("a_1", "LIF", { startBalance: 500000 })],
    }),
  );

  add(
    "boundary-debt-zero-balance",
    "A debt row with a zero balance.",
    "2026-01-15",
    makeScenario({
      debts: { loans: [loan("l_1", { balance: 0, minPayment: 100, rate: 0.2 })] },
    }),
  );

  add(
    "boundary-debt-360-cap",
    "A debt that cannot be paid off within the simulation's 360-month cap.",
    "2026-01-15",
    makeScenario({
      debts: {
        loans: [loan("l_1", { balance: 1000000, minPayment: 1, rate: 0.3 })],
      },
    }),
  );

  add(
    "boundary-debt-targeted-missing",
    "A targeted rollover that matches no account.",
    "2026-01-15",
    makeScenario({
      accounts: [account("a_1", "RRSP")],
      debts: {
        loans: [loan("l_1")],
        monthlyTopUp: 500,
        rollover: { enabled: true, account: "a_404", vehicle: "Any" },
      },
    }),
  );

  add(
    "boundary-debt-rollover-vehicle-only",
    "A rollover targeted by vehicle only.",
    "2026-01-15",
    makeScenario({
      accounts: [
        account("a_1", "RRSP", { vehicle: "VEQT", startBalance: 200000 }),
        account("a_2", "TFSA", { vehicle: "XEQT", startBalance: 100000 }),
      ],
      debts: {
        loans: [loan("l_1")],
        monthlyTopUp: 500,
        rollover: { enabled: true, account: "Proportional", vehicle: "VEQT" },
      },
    }),
  );

  add(
    "boundary-debt-lump-targeted",
    "A debt lump sum targeted at one loan.",
    "2026-01-15",
    makeScenario({
      accounts: [account("a_1", "TFSA", { vehicle: "VEQT" })],
      debts: {
        loans: [
          loan("l_1", { balance: 10000, minPayment: 200, rate: 0.2 }),
          loan("l_2", { balance: 20000, minPayment: 300, rate: 0.05 }),
        ],
        monthlyTopUp: 300,
        lumpSums: [
          debtLumpSum("dl_1", { date: "2027-01", amount: 5000, target: "l_1" }),
        ],
      },
    }),
  );

  add(
    "boundary-non-registered-only",
    "A non-registered account contributes to projection but not drawdown.",
    "2026-01-15",
    makeScenario({
      accounts: [
        account("a_1", "Non-Registered", {
          name: "Taxable portfolio",
          vehicle: "CASH.TO",
          startBalance: 500000,
        }),
      ],
    }),
  );

  add(
    "boundary-mixed-non-registered",
    "A registered account plus a non-registered account.",
    "2026-01-15",
    makeScenario({
      accounts: [
        account("a_1", "RRSP", { startBalance: 500000 }),
        account("a_2", "Non-Registered", {
          name: "Taxable portfolio",
          vehicle: "CASH.TO",
          startBalance: 500000,
        }),
      ],
    }),
  );

  add(
    "boundary-end-age-95",
    "Drawdown ends at age 95, the top of the CRA fixed minimum table.",
    "2026-01-15",
    makeScenario({
      you: { birthDate: "1960-01-01", planStartAge: 65, planEndAge: 95 },
      accounts: [account("a_1", "RRSP", { startBalance: 1000000 })],
    }),
  );

  add(
    "boundary-start-age-50",
    "Drawdown begins at age 50 with a LIF.",
    "2026-01-15",
    makeScenario({
      you: { birthDate: "1976-01-01", planStartAge: 50, planEndAge: 80 },
      accounts: [account("a_1", "LIF", { startBalance: 500000 })],
    }),
  );

  return cases;
}

// ---------------------------------------------------------------------------
// Deterministic random cases
// ---------------------------------------------------------------------------

function mulberry32(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function randomCases() {
  const random = mulberry32(RANDOM_SEED);
  const pick = (items) => items[Math.floor(random() * items.length)];
  const int = (min, max) => min + Math.floor(random() * (max - min + 1));
  const chance = (probability) => random() < probability;

  const todayOptions = [
    "2025-12-31",
    "2026-01-01",
    "2026-01-15",
    "2026-06-30",
    "2026-12-31",
    "2027-01-01",
    "2030-05-15",
  ];
  const types = ["RRSP", "RRSP", "TFSA", "LIRA", "LIF", "RRIF", "Non-Registered"];
  const provinces = Object.keys(PROVINCE_NAMES);
  const jurisdictions = [...provinces, "FED"];
  const vehicles = ["VEQT", "XEQT", "VGRO", "XBAL", "GIC", "CASH.TO"];
  const dates = [];
  for (let year = 2025; year <= 2036; year += 1) {
    for (let month = 1; month <= 12; month += 1) {
      dates.push(`${year}-${String(month).padStart(2, "0")}`);
    }
  }

  const cases = [];
  for (let index = 0; index < RANDOM_CASE_COUNT; index += 1) {
    const id = `random-${String(index + 1).padStart(4, "0")}`;
    const accountCount = chance(0.12) ? 0 : int(1, 4);
    const accounts = [];
    for (let a = 0; a < accountCount; a += 1) {
      const type = pick(types);
      accounts.push(
        account(`a_${a + 1}`, type, {
          name: `Account ${a + 1}`,
          vehicle: pick(vehicles),
          startBalance: pick([0, 1, 1000, 50000, 200000, 500000, 1500000]),
          monthlyContribution: pick([0, 0, 100, 500, 1000, 2500]),
          annualReturn: pick([-0.5, -0.2, 0, 0.02, 0.04, 0.06, 0.08, 0.12, 0.2]),
        }),
      );
    }

    const pensionCount = chance(0.35) ? int(1, 2) : 0;
    const pensions = [];
    for (let p = 0; p < pensionCount; p += 1) {
      pensions.push(
        pension(`p_${p + 1}`, {
          startAge: pick([55, 60, 62, 65, 70]),
          annualBenefit: pick([0, 10000, 30000, 50000, 80000]),
          bridgeTo65: pick([0, 5000, 12000]),
          indexingShare: pick([0, 0.5, 1]),
        }),
      );
    }

    const loanCount = chance(0.55) ? int(1, 3) : 0;
    const loans = [];
    for (let l = 0; l < loanCount; l += 1) {
      loans.push(
        loan(`l_${l + 1}`, {
          balance: pick([0, 100, 1000, 5000, 15000, 50000, 200000]),
          minPayment: pick([0, 25, 100, 250, 500, 1000]),
          rate: pick([0, 0.02, 0.05, 0.08, 0.12, 0.2, 0.3]),
        }),
      );
    }

    const rolloverAccount =
      accounts.length > 0 && chance(0.3)
        ? pick(accounts).id
        : "Proportional";
    const rolloverVehicle =
      accounts.length > 0 && chance(0.3)
        ? pick(accounts).vehicle ?? "Any"
        : "Any";

    const lumpSums = [];
    if (loanCount > 0 && chance(0.5)) {
      const lumpCount = int(1, 2);
      for (let d = 0; d < lumpCount; d += 1) {
        lumpSums.push(
          debtLumpSum(`dl_${d + 1}`, {
            date: pick(dates),
            amount: pick([500, 2000, 10000]),
            target: chance(0.5) ? pick(loans).id : null,
          }),
        );
      }
    }

    const events = [];
    if (accountCount > 0 && chance(0.5)) {
      const eventCount = int(1, 2);
      for (let e = 0; e < eventCount; e += 1) {
        events.push(
          event(`e_${e + 1}`, {
            date: pick(dates),
            amount: pick([-20000, -5000, 1000, 10000, 50000]),
            account: pick(accounts).id,
          }),
        );
      }
    }

    const startAge = pick([50, 55, 60, 62, 65, 67, 70, 71]);
    const endAge = Math.min(110, startAge + pick([5, 10, 20, 25, 30, 35, 40]));
    const horizonUnit = chance(0.8) ? "Years" : "Months";

    const scenario = makeScenario({
      you: {
        birthDate: `${int(1945, 1995)}-${String(int(1, 12)).padStart(2, "0")}-${String(int(1, 28)).padStart(2, "0")}`,
        province: pick(provinces),
        lifJurisdiction: pick(jurisdictions),
        planStartAge: startAge,
        planEndAge: endAge,
        rrspConversionAge: pick([55, 60, 65, 70, 71]),
        liraConversionAge: pick([55, 60, 65, 70, 71]),
        liraUnlockPercent: pick([0, 0, 0.5, 1]),
      },
      assumptions: {
        inflationRate: pick([-0.01, 0, 0.01, 0.02, 0.021, 0.025, 0.03]),
        horizon: {
          length: horizonUnit === "Years" ? int(1, 40) : int(1, 24),
          unit: horizonUnit,
        },
        desiredAfterTaxIncome: pick([0, 1000, 20000, 40000, 60000, 80000, 120000, 200000]),
        cpp: {
          baseAt65: pick([0, 5000, 12000, 15000, 20000]),
          startAge: pick([60, 65, 67, 70]),
        },
        oas: {
          baseAt65: pick([0, 3000, 7000, 8000, 10000]),
          startAge: pick([65, 67, 70]),
        },
      },
      accounts,
      pensions,
      events,
      debts: {
        loans,
        strategy: pick(["Avalanche", "Snowball"]),
        monthlyTopUp: pick([0, 0, 100, 300, 500, 1000]),
        rollover: {
          enabled: chance(0.5),
          account: rolloverAccount,
          vehicle: rolloverVehicle,
        },
        lumpSums,
      },
    });

    addCase(
      cases,
      id,
      "Deterministic pseudo-random scenario.",
      pick(todayOptions),
      scenario,
    );
  }

  return cases;
}

// ---------------------------------------------------------------------------
// Adapter: new scenario input -> old engine snapshot
// ---------------------------------------------------------------------------

function parseToday(value) {
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) throw new Error(`Invalid today: ${value}`);
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12);
}

function toSnapshot(input) {
  const [birthYear, birthMonth, birthDay] = input.you.birthDate
    .split("-")
    .map(Number);
  const provinceCode = input.you.province;
  const oldAccounts = input.accounts.map((entry) => ({
    name: `${entry.name} [${entry.id}] (${entry.type})`,
    vehicle: entry.vehicle ?? "",
    startBal: entry.startBalance,
    monthlyContrib: entry.monthlyContribution,
    annualReturn: entry.annualReturn,
    sourceRow: 2,
  }));

  const oldNameById = new Map();
  input.accounts.forEach((entry, index) => {
    oldNameById.set(entry.id, oldAccounts[index].name);
  });
  const loanNameById = new Map();
  input.debts.loans.forEach((entry) => loanNameById.set(entry.id, entry.name));

  const snapshot = {
    cfg: {
      projLength: input.assumptions.horizon.length,
      projUnit: input.assumptions.horizon.unit,
      projMonths:
        input.assumptions.horizon.unit === "Years"
          ? input.assumptions.horizon.length * 12
          : input.assumptions.horizon.length,
      provinceCode,
      provinceName: PROVINCE_NAMES[provinceCode],
      lifJurisdiction: input.you.lifJurisdiction,
      birthDate: input.you.birthDate,
      birthYear,
      birthMonth,
      birthDay,
      startAge: input.you.planStartAge,
      endAge: input.you.planEndAge,
      rrspConversionAge: input.you.rrspConversionAge,
      liraConversionAge: input.you.liraConversionAge,
      liraUnlockPercent: input.you.liraUnlockPercent,
      desiredAfterTaxIncome: input.assumptions.desiredAfterTaxIncome,
      cppBase65: input.assumptions.cpp.baseAt65,
      cppStartAge: input.assumptions.cpp.startAge,
      oasBase65: input.assumptions.oas.baseAt65,
      oasStartAge: input.assumptions.oas.startAge,
      inflationRate: input.assumptions.inflationRate,
    },
    accounts: oldAccounts,
    lumpEvents: input.events.map((entry) => ({
      ymStr: entry.date,
      amount: entry.amount,
      accountName: oldNameById.get(entry.account),
    })),
    dbPensions: input.pensions.map((entry) => ({
      name: entry.name,
      startAge: entry.startAge,
      annualBenefit: entry.annualBenefit,
      bridgeTo65: entry.bridgeTo65,
      indexingShare: entry.indexingShare,
    })),
    rawLoans: input.debts.loans
      .filter((entry) => entry.balance > 0.005)
      .map((entry) => ({
        name: entry.name,
        balance: entry.balance,
        minPayment: entry.minPayment,
        rate: entry.rate,
      })),
    strategy: input.debts.strategy,
    monthlyTopUp: input.debts.monthlyTopUp,
    rolloverEnabled: input.debts.rollover.enabled,
    rolloverAccount:
      input.debts.rollover.account === "Proportional"
        ? "Proportional"
        : oldNameById.get(input.debts.rollover.account),
    rolloverVehicle: input.debts.rollover.vehicle,
    lumpSumSchedule: input.debts.lumpSums.map((entry) => ({
      dateVal: entry.date,
      amountVal: entry.amount,
      targetVal:
        entry.target === null
          ? "Active Strategy"
          : loanNameById.get(entry.target) ?? "Active Strategy",
    })),
  };

  return snapshot;
}

function assertInferredTypes(engine, input, snapshot) {
  input.accounts.forEach((entry, index) => {
    const inferred = engine.accountTaxCategory_(snapshot.accounts[index]);
    const expected = entry.type === "Non-Registered" ? null : entry.type;
    if (inferred !== expected) {
      throw new Error(
        `Account ${entry.id} (${entry.type}) was inferred as ${String(inferred)}`,
      );
    }
  });
}

// ---------------------------------------------------------------------------
// Labelled output
// ---------------------------------------------------------------------------

const CANONICAL_DECIMALS = 6;

function canonicalNumber(value) {
  if (!Number.isFinite(value)) {
    throw new Error(`Cannot serialise non-finite number: ${value}`);
  }
  // Fixed absolute precision, not significant digits. Tiny cancellation noise
  // near zero can be a large *relative* difference (e.g. 6.608e-8 vs
  // 6.609e-8) and still be financially irrelevant. Six decimal places keeps
  // money to sub-cent precision and rates to 0.0001%, and makes the corpus
  // reproducible across V8 versions.
  return Number(value.toFixed(CANONICAL_DECIMALS));
}

function canonicalValue(value) {
  if (typeof value === "number") return canonicalNumber(value);
  return value;
}

function canonicalValues(values) {
  const result = {};
  Object.keys(values)
    .sort()
    .forEach((key) => {
      const value = values[key];
      if (value === "" || value === undefined || value === null) return;
      result[key] = canonicalValue(value);
    });
  return result;
}

function hashRow(values) {
  return createHash("sha256")
    .update(JSON.stringify(canonicalValues(values)))
    .digest("hex")
    .slice(0, 16);
}

function projectionOutput(projection, input) {
  if (!projection || projection.empty) {
    return {
      rows: [],
      scalars: { "projection.empty": true },
    };
  }

  const rows = projection.months.map((month) => {
    const values = {};
    projection.accounts.forEach((entry, index) => {
      const id = input.accounts[index].id;
      values[`account.${id}.balance`] = month.row[entry.startCol - 1];
      if (entry.hasCashFlowCol) {
        values[`account.${id}.netFlow`] = month.row[entry.startCol];
      }
      values[`account.${id}.growth`] = month.row[entry.growthCol - 1];
    });
    values["portfolio.balance"] = month.row[projection.totBalCol - 1];
    values["portfolio.netFlow"] = month.row[projection.chartContribCol - 1];
    values["portfolio.growth"] = month.row[projection.chartGrowthCol - 1];
    return { ym: month.ymKey, values };
  });

  return {
    rows,
    scalars: {
      "projection.empty": false,
      "projection.totalMonths": projection.totalMonths,
      "projection.monthsToDrawdown": projection.monthsToDrawdown,
      "projection.firstDrawdownYear": projection.firstDrawdownYear,
      "projection.matchingJanIndex": projection.matchingJanIndex,
    },
  };
}

function drawdownOutput(drawdown, input, snapshot) {
  if (!drawdown || drawdown.empty) {
    return {
      rows: [],
      scalars: { "drawdown.empty": true },
    };
  }

  const oldNameToId = new Map();
  snapshot.accounts.forEach((entry, index) => {
    oldNameToId.set(entry.name, input.accounts[index].id);
  });

  const accountIds = drawdown.accounts.map((entry) => {
    if (oldNameToId.has(entry.name)) return oldNameToId.get(entry.name);
    for (const [oldName, id] of oldNameToId) {
      if (entry.name === `${oldName} (Locked)`) return `${id}.locked`;
      if (entry.name === `${oldName} (Unlocked)`) return `${id}.unlocked`;
    }
    throw new Error(`Cannot label drawdown account ${entry.name}`);
  });

  const rows = drawdown.dataGrid.map((row) => {
    const values = {
      "timeline.year": row[0],
      "timeline.age": row[1],
      "gov.cpp": row[2],
      "gov.oas": row[3],
      "gov.total": row[4],
    };

    if (drawdown.hasDbPensions) {
      const column = drawdown.dbPensionStartColumn - 1;
      values["pension.lifetime"] = row[column];
      values["pension.bridge"] = row[column + 1];
      values["pension.total"] = row[column + 2];
    }

    drawdown.accounts.forEach((entry, index) => {
      const base = accountIds[index];
      const column = entry.startColumn - 1;
      if (entry.width === 8) {
        values[`account.${base}.startBalance`] = row[column];
        values[`account.${base}.craMinRate`] = row[column + 1];
        values[`account.${base}.lifMaxRate`] = row[column + 2];
        values[`account.${base}.minDraw`] = row[column + 3];
        values[`account.${base}.maxDraw`] = row[column + 4];
        values[`account.${base}.extraDraw`] = row[column + 5];
        values[`account.${base}.overflowDraw`] = row[column + 6];
        values[`account.${base}.endBalance`] = row[column + 7];
      } else if (entry.width === 6) {
        values[`account.${base}.startBalance`] = row[column];
        values[`account.${base}.craMinRate`] = row[column + 1];
        values[`account.${base}.craMin`] = row[column + 2];
        values[`account.${base}.extraDraw`] = row[column + 3];
        values[`account.${base}.overflowDraw`] = row[column + 4];
        values[`account.${base}.endBalance`] = row[column + 5];
      } else {
        values[`account.${base}.startBalance`] = row[column];
        values[`account.${base}.withdrawal`] = row[column + 1];
        values[`account.${base}.endBalance`] = row[column + 2];
      }
    });

    const summary = drawdown.summaryStartColumn - 1;
    values["summary.portfolioWithdrawal"] = row[summary];
    values["summary.totalGross"] = row[summary + 1];
    values["summary.tax"] = row[summary + 2];
    values["summary.netIncome"] = row[summary + 3];
    values["summary.totalEndBalance"] = row[summary + 4];

    const chart = drawdown.chartDataStartColumn - 1;
    if (drawdown.hasDbPensions) {
      values["series.government"] = row[chart + 1];
      values["series.dbPension"] = row[chart + 2];
      values["series.lifDraw"] = row[chart + 3];
      values["series.rrifDraw"] = row[chart + 4];
      values["series.rrspDraw"] = row[chart + 5];
      values["series.tfsaDraw"] = row[chart + 6];
      values["series.totalGross"] = row[chart + 7];
      values["series.tax"] = row[chart + 8];
      values["series.netIncome"] = row[chart + 9];
      values["series.targetNet"] = row[chart + 10];
      values["series.totalEndBalance"] = row[chart + 11];
      values["series.lifEndBalance"] = row[chart + 12];
      values["series.rrifEndBalance"] = row[chart + 13];
      values["series.rrspEndBalance"] = row[chart + 14];
      values["series.tfsaEndBalance"] = row[chart + 15];
    } else {
      values["series.government"] = row[chart + 1];
      values["series.lifDraw"] = row[chart + 2];
      values["series.rrifDraw"] = row[chart + 3];
      values["series.rrspDraw"] = row[chart + 4];
      values["series.tfsaDraw"] = row[chart + 5];
      values["series.totalGross"] = row[chart + 6];
      values["series.tax"] = row[chart + 7];
      values["series.netIncome"] = row[chart + 8];
      values["series.targetNet"] = row[chart + 9];
      values["series.totalEndBalance"] = row[chart + 10];
      values["series.lifEndBalance"] = row[chart + 11];
      values["series.rrifEndBalance"] = row[chart + 12];
      values["series.rrspEndBalance"] = row[chart + 13];
      values["series.tfsaEndBalance"] = row[chart + 14];
    }

    return { year: row[0], values };
  });

  return {
    rows,
    scalars: {
      "drawdown.empty": false,
      "drawdown.baseCalendarYear": drawdown.baseCalendarYear,
      "drawdown.firstDrawdownCalendarYear": drawdown.firstDrawdownCalendarYear,
      "drawdown.drawdownYearCount": drawdown.drawdownYearCount,
      "drawdown.hasDbPensions": drawdown.hasDbPensions,
      "drawdown.accountCount": drawdown.accounts.length,
    },
  };
}

function monthKey(startDate, index) {
  const date = new Date(
    startDate.getFullYear(),
    startDate.getMonth() + index,
    1,
  );
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function debtRows(simulation, input, now) {
  const loanIdByName = new Map();
  input.debts.loans.forEach((entry) => loanIdByName.set(entry.name, entry.id));
  const startDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  return simulation.rows.map((row, index) => {
    const values = {};
    row.perLoan.forEach((entry, loanIndex) => {
      const id = loanIdByName.get(simulation.loans[loanIndex].name);
      values[`debt.${id}.paid`] = entry.paid;
      values[`debt.${id}.principal`] = entry.princPaid;
      values[`debt.${id}.interest`] = entry.intPaid;
      values[`debt.${id}.endBalance`] = entry.endBal;
    });
    values["debt.total.payment"] = row.totalPayment;
    values["debt.total.principal"] = row.totalPrincipal;
    values["debt.total.interest"] = row.totalInterest;
    values["debt.total.cumulativeInterest"] = row.cumulativeInterest;
    values["debt.total.remainingDebt"] = row.remainingDebt;
    return { ym: monthKey(startDate, index), values };
  });
}

function baselineDebtRows(simulation, input, now) {
  const loanIdByName = new Map();
  input.debts.loans.forEach((entry) => loanIdByName.set(entry.name, entry.id));
  const startDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);

  return simulation.rows.map((row, index) => {
    const values = {};
    row.perLoan.forEach((entry, loanIndex) => {
      const id = loanIdByName.get(simulation.loans[loanIndex].name);
      values[`debtBaseline.${id}.paid`] = entry.paid;
      values[`debtBaseline.${id}.principal`] = entry.princPaid;
      values[`debtBaseline.${id}.interest`] = entry.intPaid;
      values[`debtBaseline.${id}.endBalance`] = entry.endBal;
    });
    values["debtBaseline.total.payment"] = row.totalPayment;
    values["debtBaseline.total.principal"] = row.totalPrincipal;
    values["debtBaseline.total.interest"] = row.totalInterest;
    values["debtBaseline.total.cumulativeInterest"] = row.cumulativeInterest;
    values["debtBaseline.total.remainingDebt"] = row.remainingDebt;
    return { ym: monthKey(startDate, index), values };
  });
}

function debtOutput(debtModel, input, now) {
  const sim = debtModel.sim;
  const baseline = debtModel.baselineSim;
  return {
    rows: debtRows(sim, input, now),
    baselineRows: baselineDebtRows(baseline, input, now),
    scalars: {
      "debt.empty": input.debts.loans.length === 0,
      "debt.monthsToPayoff": debtModel.monthsToPayoff,
      "debt.totalInterestPaid": debtModel.totalInterestPaid,
      "debt.interestSaved": debtModel.interestSaved,
      "debt.monthsSaved": debtModel.monthsSaved,
      "debt.totalMin": debtModel.totalMin,
      "debt.topUp": debtModel.topUp,
      "debt.effectiveBudget": debtModel.effectiveBudget,
      "debt.totalWindfallScheduled": debtModel.totalWindfallScheduled,
      "debt.paidOffMonthIdx": debtModel.paidOffMonthIdx,
      "debt.hasAnyRollover": debtModel.hasAnyRollover,
      "debt.rolloverMonths": Object.keys(debtModel.rolloverByYm).length,
      "debt.payoffDateLabel": debtModel.payoffDateLabel,
      "debtBaseline.monthsToPayoff": baseline.monthsToPayoff,
      "debtBaseline.totalInterestPaid": baseline.totalInterestPaid,
    },
  };
}

function evaluateCase(engine, scenarioCase) {
  const now = parseToday(scenarioCase.today);
  const snapshot = toSnapshot(scenarioCase.input);
  assertInferredTypes(engine, scenarioCase.input, snapshot);

  const debtModel = engine.computeDebtModel(snapshot, null, now);
  const projection = engine.buildProjectionData(snapshot, debtModel, now);
  const drawdown = engine.buildDrawdownData(
    snapshot.cfg,
    snapshot.accounts,
    snapshot.lumpEvents,
    snapshot.dbPensions,
    debtModel,
    projection,
  );

  const projectionPart = projectionOutput(projection, scenarioCase.input);
  const drawdownPart = drawdownOutput(drawdown, scenarioCase.input, snapshot);
  const debtPart = debtOutput(debtModel, scenarioCase.input, now);

  return {
    projection: projectionPart,
    drawdown: drawdownPart,
    debt: debtPart,
    scalars: {
      ...projectionPart.scalars,
      ...drawdownPart.scalars,
      ...debtPart.scalars,
    },
  };
}

function canonicalRows(rows) {
  return rows.map((row) => ({
    ...row,
    values: canonicalValues(row.values),
  }));
}

function fullCaseFile(scenarioCase, outputs) {
  return {
    formatVersion: 1,
    ...SOURCE,
    id: scenarioCase.id,
    description: scenarioCase.description,
    mode: "full",
    today: scenarioCase.today,
    updatedAt: scenarioCase.input.updatedAt,
    input: scenarioCase.input,
    outputs: {
      projection: { rows: canonicalRows(outputs.projection.rows) },
      drawdown: { rows: canonicalRows(outputs.drawdown.rows) },
      debt: {
        rows: canonicalRows(outputs.debt.rows),
        baselineRows: canonicalRows(outputs.debt.baselineRows),
      },
    },
    scalars: canonicalValues(outputs.scalars),
  };
}

function digestCaseFile(scenarioCase, outputs) {
  return {
    id: scenarioCase.id,
    description: scenarioCase.description,
    today: scenarioCase.today,
    updatedAt: scenarioCase.input.updatedAt,
    input: scenarioCase.input,
    digests: {
      projection: outputs.projection.rows.map((row) => ({
        ym: row.ym,
        hash: hashRow(row.values),
      })),
      drawdown: outputs.drawdown.rows.map((row) => ({
        year: row.year,
        hash: hashRow(row.values),
      })),
      debt: {
        rows: outputs.debt.rows.map((row) => ({
          ym: row.ym,
          hash: hashRow(row.values),
        })),
        baselineRows: outputs.debt.baselineRows.map((row) => ({
          ym: row.ym,
          hash: hashRow(row.values),
        })),
      },
    },
    // The digest is a hash, so it does not carry column names itself. Store the
    // column set per section so a future engine can add columns without
    // invalidating existing hashes. The harness hashes only these keys.
    columns: {
      projection: rowColumns(outputs.projection.rows),
      drawdown: rowColumns(outputs.drawdown.rows),
      debt: {
        rows: rowColumns(outputs.debt.rows),
        baselineRows: rowColumns(outputs.debt.baselineRows),
      },
    },
    scalars: canonicalValues(outputs.scalars),
  };
}

function rowColumns(rows) {
  const columns = new Set();
  rows.forEach((row) => {
    Object.keys(row.values).forEach((column) => columns.add(column));
  });
  return [...columns].sort();
}

// ---------------------------------------------------------------------------
// Corpus writing
// ---------------------------------------------------------------------------

function serialise(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function serialiseCompact(value) {
  return `${JSON.stringify(value)}\n`;
}

function buildCorpus(engine) {
  const full = fullCases();
  const digest = [...namedDigestCases(), ...randomCases()];
  const seen = new Set();
  for (const scenarioCase of [...full, ...digest]) {
    if (seen.has(scenarioCase.id)) {
      throw new Error(`Duplicate corpus case id: ${scenarioCase.id}`);
    }
    seen.add(scenarioCase.id);
  }

  const fullFiles = new Map();
  for (const scenarioCase of full) {
    const outputs = evaluateCase(engine, scenarioCase);
    fullFiles.set(scenarioCase.id, fullCaseFile(scenarioCase, outputs));
  }

  const digestCases = {};
  for (const scenarioCase of digest) {
    const outputs = evaluateCase(engine, scenarioCase);
    digestCases[scenarioCase.id] = digestCaseFile(scenarioCase, outputs);
  }

  const sortedDigest = {};
  Object.keys(digestCases)
    .sort()
    .forEach((id) => {
      sortedDigest[id] = digestCases[id];
    });

  const manifest = {
    formatVersion: 1,
    generatedFrom: SOURCE,
    fixedUpdatedAt: FIXED_UPDATED_AT,
    randomSeed: RANDOM_SEED,
    counts: {
      total: full.length + digest.length,
      full: full.length,
      digest: digest.length,
    },
    cases: [
      ...full.map((entry) => ({
        id: entry.id,
        mode: "full",
        description: entry.description,
      })),
      ...digest
        .map((entry) => ({
          id: entry.id,
          mode: "digest",
          description: entry.description,
        }))
        .sort((a, b) => a.id.localeCompare(b.id)),
    ],
  };

  return {
    manifest,
    full: fullFiles,
    digests: { formatVersion: 1, cases: sortedDigest },
  };
}

function writeCorpus(corpus) {
  mkdirSync(FULL_DIR, { recursive: true });

  const expectedFull = new Set();
  for (const [id, value] of corpus.full) {
    const file = join(FULL_DIR, `${id}.json`);
    expectedFull.add(`${id}.json`);
    writeFileSync(file, serialise(value));
  }
  for (const file of readdirSync(FULL_DIR)) {
    if (!expectedFull.has(file)) {
      rmSync(join(FULL_DIR, file));
    }
  }

  writeFileSync(DIGESTS_PATH, serialiseCompact(corpus.digests));
  writeFileSync(MANIFEST_PATH, serialise(corpus.manifest));
}

function checkCorpus(corpus) {
  const problems = [];
  const read = (path) => readFileSync(path, "utf8");

  for (const [id, value] of corpus.full) {
    const path = join(FULL_DIR, `${id}.json`);
    if (!existsSync(path)) {
      problems.push(`Missing ${path}`);
    } else if (read(path) !== serialise(value)) {
      problems.push(`Changed ${path}`);
    }
  }

  if (!existsSync(DIGESTS_PATH)) {
    problems.push(`Missing ${DIGESTS_PATH}`);
  } else if (read(DIGESTS_PATH) !== serialiseCompact(corpus.digests)) {
    problems.push(`Changed ${DIGESTS_PATH}`);
  }

  if (!existsSync(MANIFEST_PATH)) {
    problems.push(`Missing ${MANIFEST_PATH}`);
  } else if (read(MANIFEST_PATH) !== serialise(corpus.manifest)) {
    problems.push(`Changed ${MANIFEST_PATH}`);
  }

  const expectedFull = new Set(
    [...corpus.full.keys()].map((id) => `${id}.json`),
  );
  if (existsSync(FULL_DIR)) {
    for (const file of readdirSync(FULL_DIR)) {
      if (!expectedFull.has(file)) problems.push(`Unexpected ${join(FULL_DIR, file)}`);
    }
  }

  if (problems.length > 0) {
    console.error("Corpus check failed:");
    problems.forEach((problem) => console.error(`  - ${problem}`));
    process.exitCode = 1;
  } else {
    console.log(
      `Corpus is reproducible: ${corpus.manifest.counts.total} cases (${corpus.manifest.counts.full} full, ${corpus.manifest.counts.digest} digest).`,
    );
  }
}

function dumpCase(engine, id) {
  const allCases = [
    ...fullCases(),
    ...namedDigestCases(),
    ...randomCases(),
  ];
  const scenarioCase = allCases.find((entry) => entry.id === id);
  if (!scenarioCase) {
    throw new Error(`Unknown corpus case: ${id}`);
  }
  const outputs = evaluateCase(engine, scenarioCase);
  console.log(JSON.stringify(outputs, null, 2));
}

function main() {
  const check = process.argv.includes("--check");
  const dumpIndex = process.argv.indexOf("--dump");
  const engine = loadEngine();
  if (dumpIndex !== -1) {
    const id = process.argv[dumpIndex + 1];
    if (!id) throw new Error("--dump requires a case id");
    dumpCase(engine, id);
    return;
  }
  const corpus = buildCorpus(engine);
  if (check) {
    checkCorpus(corpus);
  } else {
    writeCorpus(corpus);
    console.log(
      `Wrote ${corpus.manifest.counts.total} cases (${corpus.manifest.counts.full} full, ${corpus.manifest.counts.digest} digest).`,
    );
  }
}

main();
