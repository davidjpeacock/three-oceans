import type {
  Account,
  AccountType,
  Person,
  Scenario,
} from "../schema/scenario";
import type { AnnualOutputRow, OutputValue } from "./output";
import {
  ageOnJanuaryFirst,
  inflationFactorForYear,
  turnedAgeForYear,
} from "./dates";
import { parseLocalDate, todayYearMonth } from "./parse";
import {
  annualCpp,
  annualDesiredIncome,
  annualOas,
  annualPensionBenefit,
  annualPensionBridge,
} from "./income";
import { entersDrawdown } from "./inclusion";
import {
  OAS_CLAWBACK_2026,
  liraUnlockCapFor,
} from "./tax-config";
import {
  computeCanadianTaxAndClawback,
  getCraMinimumRate,
  getLifMaxRateByJurisdiction,
  solveGrossNeededForNet,
} from "./tax";
import {
  projectionBalanceAt,
  type ProjectionResult,
} from "./projection";
import {
  householdProvince,
  householdSchedule,
  primaryPerson,
  type HouseholdSchedule,
} from "./household";
import { annualDebtPayments } from "./debt";
import {
  computeHouseholdTax,
  solveHouseholdGrossNeededForNet,
} from "./household-tax";
import { computeGis } from "./gis";
import {
  addContribution,
  consumeContribution,
  contributionRoom,
  spousalContributor,
} from "./spousal";

export type DrawdownAccountType = "RRSP" | "RRIF" | "LIRA" | "LIF" | "TFSA";
export type DrawdownQualifier = "locked" | "unlocked" | null;

export type DrawdownAccount = {
  /** Stable output key: the account id, plus `.locked`/`.unlocked` for a split source. */
  readonly key: string;
  /** The person who owns the source account. */
  readonly ownerId: string;
  /**
   * The person who reports attributed spousal withdrawals. Resolves to the
   * owner for a personal RRSP; null when the account has no contributor rule.
   */
  readonly contributorId: string | null;
  /** The legal account that supplied this balance. */
  readonly sourceAccountId: string;
  /** The legal account type; `type` is the drawdown behaviour. */
  readonly sourceType: AccountType;
  readonly qualifier: DrawdownQualifier;
  readonly name: string;
  readonly type: DrawdownAccountType;
  /** Optional instrument or product label, copied from the scenario account. */
  readonly vehicle?: string | undefined;
  /**
   * Effective annual return used during drawdown. When the account has a
   * retirement allocation this is the blended return, not the accumulation
   * return stored on the scenario account.
   */
  readonly annualReturn: number;
  readonly initialBalance: number;
  /** First calendar year the account is available to the household. */
  readonly entryYear: number;
  readonly conversionTurnAge: number | null;
  readonly availableFromTurnAge: number;
};

/** HBP repayments and deemed income supplied by the home-purchase model. */
export type DrawdownHomePlan = {
  /** Cash HBP repayments by calendar year; funded from net income. */
  readonly paymentsByYear: ReadonlyMap<number, number>;
  /** HBP contributions by calendar year and RRSP account id. */
  readonly contributionsByYear: ReadonlyMap<
    number,
    Readonly<Record<string, number>>
  >;
  /** HBP shortfalls and age-71 deemed amounts by calendar year. */
  readonly taxableIncomeByYear: ReadonlyMap<number, number>;
};

export const NO_DRAWDOWN_HOME: DrawdownHomePlan = {
  paymentsByYear: new Map(),
  contributionsByYear: new Map(),
  taxableIncomeByYear: new Map(),
};

export type DrawdownOneOffExpense = {
  readonly id: string;
  readonly label?: string;
  readonly amount: number;
};

export type DrawdownResult = {
  readonly empty: boolean;
  readonly accounts: readonly DrawdownAccount[];
  readonly rows: readonly AnnualOutputRow[];
  readonly scalars: Readonly<Record<string, OutputValue>>;
  /** Actual modelled debt payments by calendar year, or empty. */
  readonly debtPaymentsByYear: ReadonlyMap<number, number>;
  /** One-off expenses by drawdown year, in today's dollars. */
  readonly oneOffExpensesByYear: ReadonlyMap<
    number,
    readonly DrawdownOneOffExpense[]
  >;
  readonly baseCalendarYear: number;
  readonly firstDrawdownCalendarYear: number;
  readonly startAge: number;
  readonly endAge: number;
  readonly drawdownYearCount: number;
  readonly hasDbPensions: boolean;
  readonly retired: boolean;
  /** Last full calendar year both people are alive, or null. */
  readonly firstDeathCalendarYear: number | null;
  /** First calendar year with a survivor transition, or null. */
  readonly survivorStartCalendarYear: number | null;
  /** Person id of the survivor, or null. */
  readonly survivorPersonId: string | null;
  /** Attributed spousal RRSP income by calendar year and source account id. */
  readonly attributionByYear: ReadonlyMap<
    number,
    Readonly<Record<string, number>>
  >;
};

type DrawGroup = "LIF" | "RRIF" | "RRSP";

type AccountState = {
  readonly account: DrawdownAccount;
  readonly startingBalance: number;
  readonly available: boolean;
  readonly isLif: boolean;
  readonly isRrifAccount: boolean;
  readonly isRrspAccount: boolean;
  readonly isRrifIncome: boolean;
  readonly drawGroup: DrawGroup | null;
  readonly minimumRate: number;
  readonly minimumDraw: number;
  readonly maximumRate: number;
  readonly maximumDraw: number;
  readonly availableRoom: number;
  withdrawal: number;
  extraDraw: number;
  overflowDraw: number;
  attributedWithdrawal: number;
  endingBalance: number;
};

const DRAW_GROUPS: readonly DrawGroup[] = ["LIF", "RRIF", "RRSP"];

type SplitQualifiers = {
  readonly locked: DrawdownQualifier;
  readonly unlocked: DrawdownQualifier;
};

/**
 * The annual return drawdown uses for an account. A retirement allocation
 * blends the accumulation return with the post-switch return; absent means the
 * account keeps its accumulation return.
 */
export function drawdownAnnualReturn(account: Account): number {
  const allocation =
    "retirementAllocation" in account
      ? account.retirementAllocation
      : undefined;
  if (!allocation) return account.annualReturn;
  return (
    account.annualReturn +
    allocation.share * (allocation.annualReturn - account.annualReturn)
  );
}

/**
 * Split a locked source into a locked LIRA-style share and an unlocked
 * RRSP-style share. LIRA and DC pensions share this rule; only the conversion
 * ages and qualifiers differ.
 */
function splitLockedBalance(
  account: Account,
  ownerId: string,
  startingBalance: number,
  entryYear: number,
  unlockShare: number,
  availableFromTurnAge: number,
  lockedConversionTurnAge: number,
  unlockedConversionTurnAge: number,
  qualifiers: SplitQualifiers,
): DrawdownAccount[] {
  const accounts: DrawdownAccount[] = [];
  const lockedShare = 1 - unlockShare;
  if (lockedShare > 0) {
    accounts.push({
      key: `${account.id}.locked`,
      ownerId,
      contributorId: null,
      sourceAccountId: account.id,
      sourceType: account.type,
      qualifier: qualifiers.locked,
      name: `${account.name} (Locked)`,
      type: "LIRA",
      vehicle: account.vehicle,
      annualReturn: drawdownAnnualReturn(account),
      initialBalance: startingBalance * lockedShare,
      entryYear,
      conversionTurnAge: lockedConversionTurnAge,
      availableFromTurnAge,
    });
  }
  accounts.push({
    key: `${account.id}.unlocked`,
    ownerId,
    contributorId: null,
    sourceAccountId: account.id,
    sourceType: account.type,
    qualifier: qualifiers.unlocked,
    name: `${account.name} (Unlocked)`,
    type: "RRSP",
    vehicle: account.vehicle,
    annualReturn: drawdownAnnualReturn(account),
    initialBalance: startingBalance * unlockShare,
    entryYear,
    conversionTurnAge: unlockedConversionTurnAge,
    availableFromTurnAge,
  });
  return accounts;
}

function accountState(
  account: DrawdownAccount,
  startingBalance: number,
  age: number,
  yearIndex: number,
  turnedAge: number,
  lifJurisdiction: string,
  previousStartingBalance: number,
  previousTotalDraw: number,
): AccountState {
  const available = turnedAge >= account.availableFromTurnAge;
  const isLira = account.type === "LIRA";
  const isLif = account.type === "LIF" || (isLira && available);
  const isRrifAccount = account.type === "RRIF";
  const isRrspAccount = account.type === "RRSP";
  const isRrifIncome =
    isRrifAccount ||
    (isRrspAccount &&
      account.conversionTurnAge !== null &&
      turnedAge > account.conversionTurnAge);
  const rrifMinimumApplies =
    available &&
    (isRrifIncome ||
      account.type === "LIF" ||
      (isLira &&
        account.conversionTurnAge !== null &&
        turnedAge > account.conversionTurnAge));

  const minimumRate = rrifMinimumApplies ? getCraMinimumRate(age) : 0;
  const minimumDraw = available
    ? Math.min(startingBalance, startingBalance * minimumRate)
    : 0;
  let maximumRate = available ? 1 : 0;
  let maximumDraw = available ? startingBalance : 0;

  if (isLif) {
    maximumRate = getLifMaxRateByJurisdiction(age, lifJurisdiction);
    maximumDraw = Math.min(startingBalance, startingBalance * maximumRate);
    const isFirstLifYear =
      (account.type === "LIF" && yearIndex === 0) ||
      (isLira && turnedAge === account.conversionTurnAge);
    if (!isFirstLifYear && maximumRate < 1) {
      const priorYearEarnings =
        Math.max(0, previousStartingBalance - previousTotalDraw) *
        account.annualReturn;
      maximumDraw = Math.min(
        startingBalance,
        Math.max(startingBalance * maximumRate, priorYearEarnings),
      );
    }
  }

  const drawGroup: DrawGroup | null = isLif
    ? "LIF"
    : isRrifAccount
      ? "RRIF"
      : isRrspAccount
        ? "RRSP"
        : null;
  const availableRoom = available
    ? Math.max(0, maximumDraw - minimumDraw)
    : 0;

  return {
    account,
    startingBalance,
    available,
    isLif,
    isRrifAccount,
    isRrspAccount,
    isRrifIncome,
    drawGroup,
    minimumRate,
    minimumDraw,
    maximumRate,
    maximumDraw,
    availableRoom,
    withdrawal: 0,
    extraDraw: 0,
    overflowDraw: 0,
    attributedWithdrawal: 0,
    endingBalance: 0,
  };
}

function buildDrawdownAccounts(
  scenario: Scenario,
  projection: ProjectionResult,
  schedule: HouseholdSchedule,
): DrawdownAccount[] {
  const personsById = new Map(
    scenario.household.persons.map((person) => [person.id, person]),
  );
  const scheduleById = new Map(
    schedule.persons.map((entry) => [entry.person.id, entry]),
  );
  const fallback = primaryPerson(scenario);
  const accounts: DrawdownAccount[] = [];

  scenario.accounts.forEach((account) => {
    if (!entersDrawdown(account)) return;
    const owner = personsById.get(account.owner) ?? fallback;
    const contributorId = spousalContributor(account);
    const ownerSchedule = scheduleById.get(owner.id);
    const entryYear = ownerSchedule?.firstYear ?? schedule.firstYear;
    const birthDate = parseLocalDate(owner.birthDate);
    if (!birthDate) {
      throw new Error(`Invalid birthDate: ${owner.birthDate}`);
    }
    const ownerStartAge = ageOnJanuaryFirst(birthDate, entryYear);
    const ownerFirstTurnedAge = turnedAgeForYear(birthDate, ownerStartAge);
    const rrspConversionAge = owner.rrspConversionAge;
    const liraConversionAge = owner.liraConversionAge;
    const rawUnlock = Math.min(1, Math.max(0, owner.liraUnlockPercent));
    const liraUnlock = Math.min(
      rawUnlock,
      liraUnlockCapFor(owner.lifJurisdiction, liraConversionAge),
    );
    const startingBalance =
      projectionBalanceAt(projection, account.id, `${entryYear}-01`) ??
      projection.openingBalances[account.id] ??
      account.startBalance;

    if (account.type === "LIRA" && liraUnlock > 0) {
      accounts.push(
        ...splitLockedBalance(
          account,
          owner.id,
          startingBalance,
          entryYear,
          liraUnlock,
          Math.max(ownerFirstTurnedAge, liraConversionAge),
          liraConversionAge,
          rrspConversionAge,
          { locked: "locked", unlocked: "unlocked" },
        ),
      );
      return;
    }

    if (account.type === "DC") {
      if (account.conversion === "LIF") {
        const dcUnlock = Math.min(
          rawUnlock,
          liraUnlockCapFor(owner.lifJurisdiction, ownerFirstTurnedAge),
        );
        if (dcUnlock > 0) {
          accounts.push(
            ...splitLockedBalance(
              account,
              owner.id,
              startingBalance,
              entryYear,
              dcUnlock,
              ownerFirstTurnedAge,
              ownerFirstTurnedAge,
              rrspConversionAge,
              { locked: null, unlocked: null },
            ),
          );
          return;
        }
        accounts.push({
          key: account.id,
          ownerId: owner.id,
          contributorId,
          sourceAccountId: account.id,
          sourceType: account.type,
          qualifier: null,
          name: account.name,
          type: "LIRA",
          vehicle: account.vehicle,
          annualReturn: drawdownAnnualReturn(account),
          initialBalance: startingBalance,
          entryYear,
          conversionTurnAge: ownerFirstTurnedAge,
          availableFromTurnAge: ownerFirstTurnedAge,
        });
        return;
      }

      accounts.push({
        key: account.id,
        ownerId: owner.id,
        contributorId,
        sourceAccountId: account.id,
        sourceType: account.type,
        qualifier: null,
        name: account.name,
        type: "RRSP",
        vehicle: account.vehicle,
        annualReturn: drawdownAnnualReturn(account),
        initialBalance: startingBalance,
        entryYear,
        conversionTurnAge: rrspConversionAge,
        availableFromTurnAge: ownerFirstTurnedAge,
      });
      return;
    }

    const type = account.type;
    if (
      type === "Non-Registered" ||
      type === "FHSA" ||
      type === "RDSP"
    ) {
      return;
    }
    const conversionTurnAge =
      type === "RRSP"
        ? rrspConversionAge
        : type === "LIRA"
          ? liraConversionAge
          : null;
    const availableFromTurnAge =
      type === "LIRA"
        ? Math.max(ownerFirstTurnedAge, liraConversionAge)
        : ownerFirstTurnedAge;

    accounts.push({
      key: account.id,
      ownerId: owner.id,
      contributorId,
      sourceAccountId: account.id,
      sourceType: account.type,
      qualifier: null,
      name: account.name,
      type,
      vehicle: account.vehicle,
      annualReturn: drawdownAnnualReturn(account),
      initialBalance: startingBalance,
      entryYear,
      conversionTurnAge,
      availableFromTurnAge,
    });
  });

  return accounts;
}



/**
 * Pure year-by-year retirement drawdown model. Opening balances come from the
 * in-memory projection by account id; no rendered grid rows or column offsets
 * are involved. `today` is required and defines the base calendar year.
 */
function buildHouseholdDrawdown(
  scenario: Scenario,
  today: string,
  projection: ProjectionResult,
  debtPayments?: ReadonlyMap<number, number>,
  home: DrawdownHomePlan = NO_DRAWDOWN_HOME,
): DrawdownResult {
  const baseCalendarYear = todayYearMonth(today).year;
  const household = householdSchedule(scenario, today);
  const firstYear = Math.min(
    ...household.persons.map((entry) => entry.firstYear),
  );
  const lastDrawdownYear = household.endYear;
  const drawdownYearCount = lastDrawdownYear - firstYear + 1;
  const primary = primaryPerson(scenario);
  const primaryBirthDate = parseLocalDate(primary.birthDate);
  if (!primaryBirthDate) {
    throw new Error(`Invalid birthDate: ${primary.birthDate}`);
  }
  const startAge = ageOnJanuaryFirst(primaryBirthDate, firstYear);
  const endAge = ageOnJanuaryFirst(primaryBirthDate, lastDrawdownYear);
  const accounts = buildDrawdownAccounts(scenario, projection, household);
  const hasUnlockedLira = accounts.some(
    (account) => account.qualifier === "unlocked",
  );
  const hasDbPensions = scenario.pensions.length > 0;
  const split = scenario.household.pensionSplit;
  const splitOption = split ? { split } : {};
  const survivorConfig = scenario.household.survivor;
  if (scenario.household.persons.length > 1 && !survivorConfig) {
    throw new Error("A two-person plan needs survivor settings.");
  }
  const survivorInfo = (() => {
    if (household.persons.length < 2) return null;
    const [first, second] = household.persons;
    if (!first || !second || first.endYear === second.endYear) return null;
    const survivor = first.endYear > second.endYear ? first : second;
    const deceased = first.endYear > second.endYear ? second : first;
    return {
      survivorId: survivor.person.id,
      deceasedId: deceased.person.id,
      firstDeathYear: deceased.endYear,
      survivorStartYear: deceased.endYear + 1,
    };
  })();
  const accountOwnerIds = accounts.map((account) => account.ownerId);
  let survivorRolloverDone = false;

  if (accounts.length === 0 && !hasDbPensions) {
    return {
      empty: true,
      accounts: [],
      rows: [],
      scalars: { "drawdown.empty": true },
      debtPaymentsByYear: new Map<number, number>(),
      oneOffExpensesByYear: new Map<number, readonly DrawdownOneOffExpense[]>(),
      baseCalendarYear,
      firstDrawdownCalendarYear: firstYear,
      startAge,
      endAge,
      drawdownYearCount,
      hasDbPensions,
      retired: household.retired,
      firstDeathCalendarYear: survivorInfo?.firstDeathYear ?? null,
      survivorStartCalendarYear: survivorInfo?.survivorStartYear ?? null,
      survivorPersonId: survivorInfo?.survivorId ?? null,
      attributionByYear: new Map(),
    };
  }

  const oneOffExpensesByYear = new Map<number, DrawdownOneOffExpense[]>();
  scenario.oneOffExpenses.forEach((expense) => {
    const year = Number(expense.date.slice(0, 4));
    if (year < firstYear || year > lastDrawdownYear || expense.amount <= 0.005) {
      return;
    }
    const entries = oneOffExpensesByYear.get(year) ?? [];
    entries.push({
      id: expense.id,
      ...(expense.label === undefined ? {} : { label: expense.label }),
      amount: expense.amount,
    });
    oneOffExpensesByYear.set(year, entries);
  });
  const debtPaymentsByYear =
    debtPayments ??
    (annualDesiredIncome(scenario.assumptions) > 0
      ? annualDebtPayments(scenario, today, lastDrawdownYear)
      : new Map<number, number>());
  const runningBalances = accounts.map((account) => account.initialBalance);
  const previousLifStartingBalances = accounts.map(() => 0);
  const previousLifTotalDraws = accounts.map(() => 0);
  const contributionHistories = accounts.map((account) => {
    if (
      account.sourceType !== "RRSP" ||
      account.key !== account.sourceAccountId
    ) {
      return null;
    }
    const history = projection.contributionsByAccountYear.get(
      account.sourceAccountId,
    );
    return history ? new Map(history) : new Map<number, number>();
  });
  const attributionByYear = new Map<number, Record<string, number>>();
  const rows: AnnualOutputRow[] = [];

  type PersonState = {
    readonly person: Person;
    readonly age: number;
    readonly turnedAge: number;
    readonly cpp: number;
    readonly oas: number;
    taxableIncome: number;
    eligiblePensionIncome: number;
    dbIncome: number;
    taxableWithdrawals: number;
    taxFreeWithdrawals: number;
    readonly deceased: boolean;
  };

  for (let yearIndex = 0; yearIndex < drawdownYearCount; yearIndex += 1) {
    const calendarYear = firstYear + yearIndex;
    const isSurvivorYear =
      survivorInfo !== null && calendarYear >= survivorInfo.survivorStartYear;
    if (isSurvivorYear && !survivorRolloverDone && survivorInfo) {
      accounts.forEach((account, index) => {
        if (account.ownerId === survivorInfo.deceasedId) {
          accountOwnerIds[index] = survivorInfo.survivorId;
        }
      });
      survivorRolloverDone = true;
    }
    const yearsFromBase = Math.max(0, calendarYear - baseCalendarYear);
    const inflationFactor = inflationFactorForYear(
      scenario.assumptions.inflationRate,
      calendarYear,
      baseCalendarYear,
    );
    const indexedLifestyleTarget =
      annualDesiredIncome(scenario.assumptions) *
      (isSurvivorYear ? (survivorConfig?.spendingPercent ?? 1) : 1) *
      inflationFactor;
    const yearSplitOption = isSurvivorYear ? {} : splitOption;
    const debtPayment = debtPaymentsByYear.get(calendarYear) ?? 0;
    const homePayment = home.paymentsByYear.get(calendarYear) ?? 0;
    const homeTaxableIncome =
      home.taxableIncomeByYear.get(calendarYear) ?? 0;
    const oneOffExpenses = oneOffExpensesByYear.get(calendarYear) ?? [];
    const oneOffExpenseTotal =
      oneOffExpenses.reduce((sum, expense) => sum + expense.amount, 0) *
      inflationFactor;
    const indexedTargetIncome =
      indexedLifestyleTarget + debtPayment + homePayment + oneOffExpenseTotal;
    const indexedClawbackThreshold =
      OAS_CLAWBACK_2026.threshold * inflationFactor;

    const deceasedPerson =
      survivorInfo !== null
        ? scenario.household.persons.find(
            (person) => person.id === survivorInfo.deceasedId,
          )
        : undefined;
    const personStates: PersonState[] = scenario.household.persons.map(
      (person) => {
        const birthDate = parseLocalDate(person.birthDate);
        if (!birthDate) {
          throw new Error(`Invalid birthDate: ${person.birthDate}`);
        }
        const age = ageOnJanuaryFirst(birthDate, calendarYear);
        const turnedAge = turnedAgeForYear(birthDate, age);
        const isDeceased =
          isSurvivorYear && survivorInfo?.deceasedId === person.id;
        const cppAdjustment =
          person.cpp.startAge < 65
            ? 1 - (65 - person.cpp.startAge) * 0.072
            : 1 + (person.cpp.startAge - 65) * 0.084;
        const oasAdjustment = 1 + (person.oas.startAge - 65) * 0.072;
        const ownCpp =
          age >= person.cpp.startAge
            ? annualCpp(person) * cppAdjustment * inflationFactor
            : 0;
        const oasBase =
          age >= person.oas.startAge
            ? annualOas(person) * oasAdjustment * inflationFactor
            : 0;
        const ownOas = age >= 75 ? oasBase * 1.1 : oasBase;
        const survivorCpp =
          isSurvivorYear &&
          survivorInfo?.survivorId === person.id &&
          survivorConfig &&
          deceasedPerson &&
          age >= person.cpp.startAge
            ? annualCpp(deceasedPerson) *
              survivorConfig.cppSurvivorPercent *
              inflationFactor
            : 0;
        const cpp = isDeceased ? 0 : ownCpp + survivorCpp;
        const oas = isDeceased ? 0 : ownOas;
        return {
          person,
          age,
          turnedAge,
          cpp,
          oas,
          taxableIncome: cpp + oas,
          eligiblePensionIncome: 0,
          dbIncome: 0,
          taxableWithdrawals: 0,
          taxFreeWithdrawals: 0,
          deceased: isDeceased,
        };
      },
    );

    const survivorState = survivorInfo
      ? personStates.find(
          (state) => state.person.id === survivorInfo.survivorId,
        )
      : undefined;

    accounts.forEach((account, index) => {
      const history = contributionHistories[index];
      if (!history) return;
      const amount =
        home.contributionsByYear.get(calendarYear)?.[
          account.sourceAccountId
        ] ?? 0;
      if (amount > 0) addContribution(history, calendarYear, amount);
    });
    let dbLifetimeTotal = 0;
    let dbBridgeTotal = 0;
    scenario.pensions.forEach((pension) => {
      const owner = personStates.find(
        (state) => state.person.id === pension.owner,
      );
      if (!owner) return;
      const effectiveInflationFactor = Math.pow(
        1 + scenario.assumptions.inflationRate * pension.indexingShare,
        yearsFromBase,
      );
      if (
        isSurvivorYear &&
        survivorInfo &&
        pension.owner === survivorInfo.deceasedId
      ) {
        if (owner.age < pension.startAge || !survivorState) return;
        const survivorLifetime =
          annualPensionBenefit(pension) *
          pension.survivorPercent *
          effectiveInflationFactor;
        dbLifetimeTotal += survivorLifetime;
        survivorState.taxableIncome += survivorLifetime;
        survivorState.eligiblePensionIncome += survivorLifetime;
        survivorState.dbIncome += survivorLifetime;
        return;
      }
      if (owner.age < pension.startAge) return;
      const lifetime = annualPensionBenefit(pension) * effectiveInflationFactor;
      const bridge =
        owner.age < 65 ? annualPensionBridge(pension) * effectiveInflationFactor : 0;
      dbLifetimeTotal += lifetime;
      dbBridgeTotal += bridge;
      owner.taxableIncome += lifetime + bridge;
      owner.eligiblePensionIncome += lifetime + bridge;
      owner.dbIncome += lifetime + bridge;
    });
    const totalDbPension = dbLifetimeTotal + dbBridgeTotal;

    const homeState =
      isSurvivorYear && survivorInfo
        ? personStates.find(
            (state) => state.person.id === survivorInfo.survivorId,
          )
        : personStates[0];
    if (homeState && homeTaxableIncome > 0) {
      homeState.taxableIncome += homeTaxableIncome;
    }

    const ownerStateFor = (index: number): PersonState =>
      personStates.find(
        (state) => state.person.id === accountOwnerIds[index],
      ) ?? personStates[0]!;

    const livingContributorFor = (index: number): PersonState | null => {
      const account = accounts[index];
      if (!account || account.contributorId === null) return null;
      if (account.contributorId === accountOwnerIds[index]) return null;
      const contributor = personStates.find(
        (state) => state.person.id === account.contributorId,
      );
      return contributor && !contributor.deceased ? contributor : null;
    };

    const remainingAttributionFor = (index: number): number =>
      contributionRoom(
        contributionHistories[index] ?? undefined,
        calendarYear,
      );

    const applyWithdrawal = (
      index: number,
      amount: number,
      eligibleSource: boolean,
    ): number => {
      if (amount <= 0) return 0;
      const owner = ownerStateFor(index);
      const contributor = livingContributorFor(index);
      const attributed = contributor
        ? consumeContribution(
            contributionHistories[index]!,
            calendarYear,
            amount,
          )
        : 0;
      const own = amount - attributed;
      owner.taxableIncome += own;
      if (eligibleSource && owner.turnedAge >= 65) {
        owner.eligiblePensionIncome += own;
      }
      if (contributor && attributed > 0) {
        contributor.taxableIncome += attributed;
        if (eligibleSource && contributor.turnedAge >= 65) {
          contributor.eligiblePensionIncome += attributed;
        }
        const account = accounts[index]!;
        const yearRecord = attributionByYear.get(calendarYear) ?? {};
        yearRecord[account.sourceAccountId] =
          (yearRecord[account.sourceAccountId] ?? 0) + attributed;
        attributionByYear.set(calendarYear, yearRecord);
      }
      return attributed;
    };

    const clawbackRoomFor = (
      index: number,
      threshold: number,
    ): number => {
      const owner = ownerStateFor(index);
      const ownerRoom =
        owner.oas > 0
          ? Math.max(0, threshold - owner.taxableIncome)
          : Infinity;
      const contributor = livingContributorFor(index);
      if (!contributor) return ownerRoom;
      const room = remainingAttributionFor(index);
      const contributorRoom =
        contributor.oas > 0
          ? Math.max(0, threshold - contributor.taxableIncome)
          : Infinity;
      if (contributorRoom < room) return contributorRoom;
      return Number.isFinite(ownerRoom) ? room + ownerRoom : Infinity;
    };

    const states = accounts.map((account, index) => {
      const annuitant =
        personStates.find((state) => state.person.id === account.ownerId) ??
        personStates[0]!;
      const pending = account.entryYear > calendarYear;
      const state = accountState(
        account,
        pending ? 0 : (runningBalances[index] ?? 0),
        annuitant.age,
        yearIndex,
        annuitant.turnedAge,
        annuitant.person.lifJurisdiction,
        previousLifStartingBalances[index] ?? 0,
        previousLifTotalDraws[index] ?? 0,
      );
      if (!pending) {
        state.attributedWithdrawal = applyWithdrawal(
          index,
          state.minimumDraw,
          state.isRrifIncome || state.isLif,
        );
      }
      return state;
    });

    const totalGovernmentBenefits = personStates.reduce(
      (sum, state) => sum + state.cpp + state.oas,
      0,
    );
    const taxPersons = () =>
      personStates
        .filter((state) => !state.deceased)
        .map((state) => ({
          id: state.person.id,
          age: state.age,
          netWorldIncome: state.taxableIncome,
          oasReceived: state.oas,
          eligiblePensionIncome: state.eligiblePensionIncome,
        }));

    if (indexedTargetIncome > 0) {
      DRAW_GROUPS.forEach((targetGroup) => {
        states.forEach((state, index) => {
          if (state.drawGroup !== targetGroup) return;
          const owner = ownerStateFor(index);
          const availableRoom = Math.max(
            0,
            state.availableRoom - state.extraDraw,
          );
          if (availableRoom <= 0) return;
          const clawbackRoom = clawbackRoomFor(
            index,
            indexedClawbackThreshold,
          );
          if (clawbackRoom <= 0) return;
          const eligibleSource = state.isRrifIncome || state.isLif;
          const eligibleWithdrawal =
            eligibleSource && owner.turnedAge >= 65;
          const contributor = livingContributorFor(index);
          const grossNeeded = solveHouseholdGrossNeededForNet({
            persons: taxPersons(),
            targetNet: indexedTargetIncome,
            taxFreeNet: 0,
            ownerId: owner.person.id,
            availableRoom,
            inflationFactor,
            provinceCode: householdProvince(scenario),
            ...yearSplitOption,
            eligibleWithdrawal,
            ...(contributor
              ? {
                  attribution: {
                    contributorId: contributor.person.id,
                    room: remainingAttributionFor(index),
                    eligible:
                      eligibleSource && contributor.turnedAge >= 65,
                  },
                }
              : {}),
            nonCashTaxableIncome: homeTaxableIncome,
            includeGis: true,
          });
          const withdrawalAmount = Math.min(
            availableRoom,
            clawbackRoom,
            grossNeeded,
          );
          state.extraDraw = withdrawalAmount;
          state.attributedWithdrawal += applyWithdrawal(
            index,
            withdrawalAmount,
            eligibleSource,
          );
        });
      });
    }

    let tfsaTotalWithdrawal = 0;
    if (indexedTargetIncome > 0) {
      states.forEach((state) => {
        if (state.account.type !== "TFSA") return;
        const currentTaxResult = computeHouseholdTax({
          persons: taxPersons(),
          inflationFactor,
          provinceCode: householdProvince(scenario),
          ...yearSplitOption,
          includeGis: true,
        });
        const currentNet =
          currentTaxResult.totalNetIncome -
          homeTaxableIncome +
          tfsaTotalWithdrawal;
        const netShortfall = Math.max(0, indexedTargetIncome - currentNet);
        const withdrawalAmount = Math.min(
          state.startingBalance,
          netShortfall,
        );
        state.withdrawal = withdrawalAmount;
        tfsaTotalWithdrawal += withdrawalAmount;
      });
    }

    if (indexedTargetIncome > 0) {
      DRAW_GROUPS.forEach((targetGroup) => {
        states.forEach((state, index) => {
          if (state.drawGroup !== targetGroup) return;
          const owner = ownerStateFor(index);
          const availableOverflow = Math.max(
            0,
            state.availableRoom - state.extraDraw - state.overflowDraw,
          );
          if (availableOverflow <= 0) return;
          const eligibleSource = state.isRrifIncome || state.isLif;
          const eligibleWithdrawal =
            eligibleSource && owner.turnedAge >= 65;
          const contributor = livingContributorFor(index);
          const grossNeeded = solveHouseholdGrossNeededForNet({
            persons: taxPersons(),
            targetNet: indexedTargetIncome,
            taxFreeNet: tfsaTotalWithdrawal,
            ownerId: owner.person.id,
            availableRoom: availableOverflow,
            inflationFactor,
            provinceCode: householdProvince(scenario),
            ...yearSplitOption,
            eligibleWithdrawal,
            ...(contributor
              ? {
                  attribution: {
                    contributorId: contributor.person.id,
                    room: remainingAttributionFor(index),
                    eligible:
                      eligibleSource && contributor.turnedAge >= 65,
                  },
                }
              : {}),
            nonCashTaxableIncome: homeTaxableIncome,
            includeGis: true,
          });
          const withdrawalAmount = Math.min(availableOverflow, grossNeeded);
          state.overflowDraw = withdrawalAmount;
          state.attributedWithdrawal += applyWithdrawal(
            index,
            withdrawalAmount,
            eligibleSource,
          );
        });
      });
    }

    let lifDrawTotal = 0;
    let rrifDrawTotal = 0;
    let rrspDrawTotal = 0;
    let unlockedLiraDrawTotal = 0;
    let lifEndingBalanceTotal = 0;
    let rrifEndingBalanceTotal = 0;
    let rrspEndingBalanceTotal = 0;
    let unlockedLiraEndingBalanceTotal = 0;
    let tfsaEndingBalanceTotal = 0;
    let totalEndingBalance = 0;

    const primaryState = personStates[0]!;
    const values: Record<string, OutputValue> = {
      "timeline.year": calendarYear,
      "timeline.age": primaryState.age,
      "gov.cpp": personStates.reduce((sum, state) => sum + state.cpp, 0),
      "gov.oas": personStates.reduce((sum, state) => sum + state.oas, 0),
      "gov.total": totalGovernmentBenefits,
    };

    if (hasDbPensions) {
      values["pension.lifetime"] = dbLifetimeTotal;
      values["pension.bridge"] = dbBridgeTotal;
      values["pension.total"] = totalDbPension;
    }

    const pendingSeen = new Set<string>();
    states.forEach((state, index) => {
      const base = `account.${state.account.key}`;
      if (state.account.entryYear > calendarYear) {
        if (!pendingSeen.has(state.account.sourceAccountId)) {
          pendingSeen.add(state.account.sourceAccountId);
          const startBalance =
            projectionBalanceAt(
              projection,
              state.account.sourceAccountId,
              `${calendarYear}-01`,
            ) ?? 0;
          const endBalance =
            projectionBalanceAt(
              projection,
              state.account.sourceAccountId,
              `${calendarYear}-12`,
            ) ?? startBalance;
          values[`${base}.startBalance`] = startBalance;
          values[`${base}.endBalance`] = endBalance;
          totalEndingBalance += endBalance;
        } else {
          values[`${base}.startBalance`] = 0;
          values[`${base}.endBalance`] = 0;
        }
        return;
      }
      const totalWithdrawal =
        state.minimumDraw + state.extraDraw + state.overflowDraw;
      const owner = ownerStateFor(index);
      if (state.account.type === "TFSA") {
        owner.taxFreeWithdrawals += state.withdrawal;
      } else {
        owner.taxableWithdrawals +=
          totalWithdrawal - state.attributedWithdrawal;
        const contributor = livingContributorFor(index);
        if (contributor && state.attributedWithdrawal > 0) {
          contributor.taxableWithdrawals += state.attributedWithdrawal;
        }
      }
      const homeContribution =
        state.account.sourceType === "RRSP" &&
        state.account.key === state.account.sourceAccountId
          ? (home.contributionsByYear.get(calendarYear)?.[
              state.account.sourceAccountId
            ] ?? 0)
          : 0;

      if (
        state.account.type === "RRSP" ||
        state.account.type === "RRIF"
      ) {
        state.endingBalance = Math.max(
          0,
          (state.startingBalance - totalWithdrawal + homeContribution) *
            (1 + state.account.annualReturn),
        );
        if (state.account.qualifier === "unlocked") {
          unlockedLiraDrawTotal += totalWithdrawal;
          unlockedLiraEndingBalanceTotal += state.endingBalance;
        } else if (state.isRrifIncome) {
          rrifDrawTotal += totalWithdrawal;
          rrifEndingBalanceTotal += state.endingBalance;
        } else {
          rrspDrawTotal += totalWithdrawal;
          rrspEndingBalanceTotal += state.endingBalance;
        }
        values[`${base}.startBalance`] = state.startingBalance;
        values[`${base}.craMinRate`] = state.minimumRate;
        values[`${base}.craMin`] = state.minimumDraw;
        values[`${base}.extraDraw`] = state.extraDraw;
        values[`${base}.overflowDraw`] = state.overflowDraw;
        values[`${base}.endBalance`] = state.endingBalance;
      } else if (
        state.account.type === "LIF" ||
        state.account.type === "LIRA"
      ) {
        state.endingBalance = Math.max(
          0,
          (state.startingBalance - totalWithdrawal) *
            (1 + state.account.annualReturn),
        );
        lifDrawTotal += totalWithdrawal;
        lifEndingBalanceTotal += state.endingBalance;
        previousLifStartingBalances[index] = state.startingBalance;
        previousLifTotalDraws[index] = totalWithdrawal;
        values[`${base}.startBalance`] = state.startingBalance;
        values[`${base}.craMinRate`] = state.minimumRate;
        values[`${base}.lifMaxRate`] = state.maximumRate;
        values[`${base}.minDraw`] = state.minimumDraw;
        values[`${base}.maxDraw`] = state.maximumDraw;
        values[`${base}.extraDraw`] = state.extraDraw;
        values[`${base}.overflowDraw`] = state.overflowDraw;
        values[`${base}.endBalance`] = state.endingBalance;
      } else {
        state.endingBalance = Math.max(
          0,
          (state.startingBalance - state.withdrawal) *
            (1 + state.account.annualReturn),
        );
        tfsaEndingBalanceTotal += state.endingBalance;
        values[`${base}.startBalance`] = state.startingBalance;
        values[`${base}.withdrawal`] = state.withdrawal;
        values[`${base}.endBalance`] = state.endingBalance;
      }

      runningBalances[index] = state.endingBalance;
      totalEndingBalance += state.endingBalance;
    });

    const portfolioWithdrawal =
      lifDrawTotal +
      rrifDrawTotal +
      rrspDrawTotal +
      unlockedLiraDrawTotal +
      tfsaTotalWithdrawal;
    const taxResult = computeHouseholdTax({
      persons: taxPersons(),
      inflationFactor,
      provinceCode: householdProvince(scenario),
      ...yearSplitOption,
      includeGis: true,
    });
    const totalGis = taxResult.totalGis;
    const totalGross =
      portfolioWithdrawal +
      totalGovernmentBenefits +
      totalDbPension +
      totalGis;
    const estimatedTax = taxResult.totalTax;
    const netIncome = totalGross - estimatedTax;

    values["gov.gis"] = totalGis;
    values["gov.total"] = totalGovernmentBenefits + totalGis;
    values["summary.portfolioWithdrawal"] = portfolioWithdrawal;
    values["summary.totalGross"] = totalGross;
    values["summary.tax"] = estimatedTax;
    values["summary.netIncome"] = netIncome;
    values["summary.totalEndBalance"] = totalEndingBalance;
    if (personStates.length > 1) {
      values["timeline.age.person2"] = personStates[1]?.age ?? 0;
      personStates.forEach((state, index) => {
        const personResult = taxResult.persons.find(
          (entry) => entry.id === state.person.id,
        );
        const personTax = personResult?.tax ?? 0;
        const personGis = personResult?.gis ?? 0;
        const personGross =
          state.cpp +
          state.oas +
          state.dbIncome +
          state.taxableWithdrawals +
          state.taxFreeWithdrawals;
        values[`person.${index + 1}.cpp`] = state.cpp;
        values[`person.${index + 1}.oas`] = state.oas;
        values[`person.${index + 1}.tax`] = personTax;
        values[`person.${index + 1}.netIncome`] =
          personGross + personGis - personTax;
      });
    }
    values["series.government"] = totalGovernmentBenefits + totalGis;
    if (hasDbPensions) {
      values["series.dbPension"] = totalDbPension;
    }
    values["series.lifDraw"] = lifDrawTotal;
    values["series.rrifDraw"] = rrifDrawTotal;
    values["series.rrspDraw"] = rrspDrawTotal;
    if (hasUnlockedLira) {
      values["series.unlockedLiraDraw"] = unlockedLiraDrawTotal;
    }
    values["series.tfsaDraw"] = tfsaTotalWithdrawal;
    values["series.totalGross"] = totalGross;
    values["series.tax"] = estimatedTax;
    values["series.netIncome"] = netIncome;
    values["series.targetNet"] = indexedTargetIncome;
    values["series.totalEndBalance"] = totalEndingBalance;
    values["series.lifEndBalance"] = lifEndingBalanceTotal;
    values["series.rrifEndBalance"] = rrifEndingBalanceTotal;
    values["series.rrspEndBalance"] = rrspEndingBalanceTotal;
    if (hasUnlockedLira) {
      values["series.unlockedLiraEndBalance"] =
        unlockedLiraEndingBalanceTotal;
    }
    values["series.tfsaEndBalance"] = tfsaEndingBalanceTotal;
    rows.push({ year: calendarYear, values });
  }

  return {
    empty: false,
    accounts,
    rows,
    scalars: {
      "drawdown.yearCount": rows.length,
      "drawdown.firstYear": firstYear,
      "drawdown.startAge": startAge,
      "drawdown.endAge": endAge,
      "drawdown.hasDbPensions": hasDbPensions,
      "drawdown.accountCount": accounts.length,
    },
    debtPaymentsByYear,
    oneOffExpensesByYear,
    baseCalendarYear,
    firstDrawdownCalendarYear: firstYear,
    startAge,
    endAge,
    drawdownYearCount,
    hasDbPensions,
    retired: household.retired,
    firstDeathCalendarYear: survivorInfo?.firstDeathYear ?? null,
    survivorStartCalendarYear: survivorInfo?.survivorStartYear ?? null,
    survivorPersonId: survivorInfo?.survivorId ?? null,
    attributionByYear,
  };
}

export function buildDrawdown(
  scenario: Scenario,
  today: string,
  projection: ProjectionResult,
  debtPayments?: ReadonlyMap<number, number>,
  home: DrawdownHomePlan = NO_DRAWDOWN_HOME,
): DrawdownResult {
  if (scenario.household.persons.length > 1) {
    return buildHouseholdDrawdown(
      scenario,
      today,
      projection,
      debtPayments,
      home,
    );
  }
  const baseCalendarYear = todayYearMonth(today).year;
  const person = primaryPerson(scenario);
  const birthDate = parseLocalDate(person.birthDate);
  if (!birthDate) {
    throw new Error(`Invalid birthDate: ${person.birthDate}`);
  }

  const household = householdSchedule(scenario, today);
  const firstYear = household.firstYear;
  const lastDrawdownYear = household.endYear;
  const drawdownYearCount = lastDrawdownYear - firstYear + 1;
  const startAge = ageOnJanuaryFirst(birthDate, firstYear);
  const endAge = ageOnJanuaryFirst(birthDate, lastDrawdownYear);
  const accounts = buildDrawdownAccounts(scenario, projection, household);
  const hasUnlockedLira = accounts.some(
    (account) => account.qualifier === "unlocked",
  );
  const hasDbPensions = scenario.pensions.length > 0;

  if (accounts.length === 0 && !hasDbPensions) {
    return {
      empty: true,
      accounts: [],
      rows: [],
      scalars: { "drawdown.empty": true },
      debtPaymentsByYear: new Map<number, number>(),
      oneOffExpensesByYear: new Map<number, readonly DrawdownOneOffExpense[]>(),
      baseCalendarYear,
      firstDrawdownCalendarYear: firstYear,
      startAge,
      endAge,
      drawdownYearCount,
      hasDbPensions,
      retired: household.retired,
      firstDeathCalendarYear: null,
      survivorStartCalendarYear: null,
      survivorPersonId: null,
      attributionByYear: new Map(),
    };
  }

  const oneOffExpensesByYear = new Map<number, DrawdownOneOffExpense[]>();
  scenario.oneOffExpenses.forEach((expense) => {
    const year = Number(expense.date.slice(0, 4));
    if (year < firstYear || year > lastDrawdownYear || expense.amount <= 0.005) {
      return;
    }
    const entries = oneOffExpensesByYear.get(year) ?? [];
    entries.push({
      id: expense.id,
      ...(expense.label === undefined ? {} : { label: expense.label }),
      amount: expense.amount,
    });
    oneOffExpensesByYear.set(year, entries);
  });
  const debtPaymentsByYear =
    debtPayments ??
    (annualDesiredIncome(scenario.assumptions) > 0
      ? annualDebtPayments(scenario, today, lastDrawdownYear)
      : new Map<number, number>());

  const cppAdjustmentFactor =
    person.cpp.startAge < 65
      ? 1 - (65 - person.cpp.startAge) * 0.072
      : 1 + (person.cpp.startAge - 65) * 0.084;
  const oasAdjustmentFactor = 1 + (person.oas.startAge - 65) * 0.072;

  const runningBalances = accounts.map((account) => account.initialBalance);
  const previousLifStartingBalances = accounts.map(() => 0);
  const previousLifTotalDraws = accounts.map(() => 0);
  const rows: AnnualOutputRow[] = [];

  for (let yearIndex = 0; yearIndex < drawdownYearCount; yearIndex += 1) {
    const calendarYear = firstYear + yearIndex;
    const age = startAge + yearIndex;
    const yearsFromBase = Math.max(0, calendarYear - baseCalendarYear);
    const inflationFactor = inflationFactorForYear(
      scenario.assumptions.inflationRate,
      calendarYear,
      baseCalendarYear,
    );

    const indexedLifestyleTarget =
      annualDesiredIncome(scenario.assumptions) * inflationFactor;
    const debtPayment = debtPaymentsByYear.get(calendarYear) ?? 0;
    const homePayment = home.paymentsByYear.get(calendarYear) ?? 0;
    const homeTaxableIncome =
      home.taxableIncomeByYear.get(calendarYear) ?? 0;
    const oneOffExpenses = oneOffExpensesByYear.get(calendarYear) ?? [];
    const oneOffExpenseTotal =
      oneOffExpenses.reduce((sum, expense) => sum + expense.amount, 0) *
      inflationFactor;
    const indexedTargetIncome =
      indexedLifestyleTarget + debtPayment + homePayment + oneOffExpenseTotal;
    const indexedClawbackThreshold =
      OAS_CLAWBACK_2026.threshold * inflationFactor;

    const cppBenefit =
      age >= person.cpp.startAge
        ? annualCpp(person) * cppAdjustmentFactor * inflationFactor
        : 0;
    const oasBase =
      age >= person.oas.startAge
        ? annualOas(person) * oasAdjustmentFactor * inflationFactor
        : 0;
    const oasBenefit = age >= 75 ? oasBase * 1.1 : oasBase;
    const totalGovernmentBenefits = cppBenefit + oasBenefit;

    let dbLifetimeTotal = 0;
    let dbBridgeTotal = 0;
    scenario.pensions.forEach((pension) => {
      if (age >= pension.startAge) {
        const effectiveInflationFactor = Math.pow(
          1 + scenario.assumptions.inflationRate * pension.indexingShare,
          yearsFromBase,
        );
        dbLifetimeTotal += annualPensionBenefit(pension) * effectiveInflationFactor;
        if (age < 65) {
          dbBridgeTotal += annualPensionBridge(pension) * effectiveInflationFactor;
        }
      }
    });
    const totalDbPension = dbLifetimeTotal + dbBridgeTotal;

    const turnedAge = turnedAgeForYear(birthDate, age);
    const gisAt = (taxable: number): number =>
      computeGis(
        [
          {
            id: person.id,
            age,
            oasReceived: oasBenefit,
            netWorldIncome: taxable,
          },
        ],
        inflationFactor,
      ).total;
    const states = accounts.map((account, index) =>
      accountState(
        account,
        runningBalances[index] ?? 0,
        age,
        yearIndex,
        turnedAge,
        person.lifJurisdiction,
        previousLifStartingBalances[index] ?? 0,
        previousLifTotalDraws[index] ?? 0,
      ),
    );

    let taxableIncome =
      totalGovernmentBenefits + totalDbPension + homeTaxableIncome;
    states.forEach((state) => {
      taxableIncome += state.minimumDraw;
    });

    if (indexedTargetIncome > 0) {
      DRAW_GROUPS.forEach((targetGroup) => {
        states.forEach((state) => {
          if (state.drawGroup !== targetGroup) return;
          const availableRoom = Math.max(
            0,
            state.availableRoom - state.extraDraw,
          );
          if (availableRoom <= 0) return;

          const clawbackRoom =
            oasBenefit > 0
              ? Math.max(0, indexedClawbackThreshold - taxableIncome)
              : availableRoom;
          if (clawbackRoom <= 0) return;

          const grossNeeded = solveGrossNeededForNet(
            taxableIncome,
            oasBenefit,
            indexedTargetIncome,
            0,
            inflationFactor,
            householdProvince(scenario),
            turnedAge,
            homeTaxableIncome,
            gisAt,
          );
          const withdrawalAmount = Math.min(
            availableRoom,
            clawbackRoom,
            grossNeeded,
          );
          state.extraDraw = withdrawalAmount;
          taxableIncome += withdrawalAmount;
        });
      });
    }

    let tfsaTotalWithdrawal = 0;
    if (indexedTargetIncome > 0) {
      states.forEach((state) => {
        if (state.account.type !== "TFSA") return;
        const currentTax = computeCanadianTaxAndClawback({
          netWorldIncome: taxableIncome,
          oasReceived: oasBenefit,
          inflationFactor,
          provinceCode: householdProvince(scenario),
          age: turnedAge,
        });
        const currentNet =
          taxableIncome -
          homeTaxableIncome -
          currentTax +
          tfsaTotalWithdrawal +
          gisAt(taxableIncome);
        const netShortfall = Math.max(0, indexedTargetIncome - currentNet);
        const withdrawalAmount = Math.min(
          state.startingBalance,
          netShortfall,
        );
        state.withdrawal = withdrawalAmount;
        tfsaTotalWithdrawal += withdrawalAmount;
      });
    }

    if (indexedTargetIncome > 0) {
      DRAW_GROUPS.forEach((targetGroup) => {
        states.forEach((state) => {
          if (state.drawGroup !== targetGroup) return;
          const availableOverflow = Math.max(
            0,
            state.availableRoom - state.extraDraw - state.overflowDraw,
          );
          if (availableOverflow <= 0) return;

          const grossNeeded = solveGrossNeededForNet(
            taxableIncome,
            oasBenefit,
            indexedTargetIncome,
            tfsaTotalWithdrawal,
            inflationFactor,
            householdProvince(scenario),
            turnedAge,
            homeTaxableIncome,
            gisAt,
          );
          const withdrawalAmount = Math.min(
            availableOverflow,
            grossNeeded,
          );
          state.overflowDraw = withdrawalAmount;
          taxableIncome += withdrawalAmount;
        });
      });
    }

    let lifDrawTotal = 0;
    let rrifDrawTotal = 0;
    let rrspDrawTotal = 0;
    let unlockedLiraDrawTotal = 0;
    let lifEndingBalanceTotal = 0;
    let rrifEndingBalanceTotal = 0;
    let rrspEndingBalanceTotal = 0;
    let unlockedLiraEndingBalanceTotal = 0;
    let tfsaEndingBalanceTotal = 0;
    let totalEndingBalance = 0;

    const values: Record<string, OutputValue> = {
      "timeline.year": calendarYear,
      "timeline.age": age,
      "gov.cpp": cppBenefit,
      "gov.oas": oasBenefit,
      "gov.total": totalGovernmentBenefits,
    };

    if (hasDbPensions) {
      values["pension.lifetime"] = dbLifetimeTotal;
      values["pension.bridge"] = dbBridgeTotal;
      values["pension.total"] = totalDbPension;
    }

    states.forEach((state, index) => {
      const base = `account.${state.account.key}`;
      const totalWithdrawal =
        state.minimumDraw + state.extraDraw + state.overflowDraw;
      const homeContribution =
        state.account.sourceType === "RRSP" &&
        state.account.key === state.account.sourceAccountId
          ? (home.contributionsByYear.get(calendarYear)?.[
              state.account.sourceAccountId
            ] ?? 0)
          : 0;

      if (
        state.account.type === "RRSP" ||
        state.account.type === "RRIF"
      ) {
        state.endingBalance = Math.max(
          0,
          (state.startingBalance - totalWithdrawal + homeContribution) *
            (1 + state.account.annualReturn),
        );
        if (state.account.qualifier === "unlocked") {
          unlockedLiraDrawTotal += totalWithdrawal;
          unlockedLiraEndingBalanceTotal += state.endingBalance;
        } else if (state.isRrifIncome) {
          rrifDrawTotal += totalWithdrawal;
          rrifEndingBalanceTotal += state.endingBalance;
        } else {
          rrspDrawTotal += totalWithdrawal;
          rrspEndingBalanceTotal += state.endingBalance;
        }

        values[`${base}.startBalance`] = state.startingBalance;
        values[`${base}.craMinRate`] = state.minimumRate;
        values[`${base}.craMin`] = state.minimumDraw;
        values[`${base}.extraDraw`] = state.extraDraw;
        values[`${base}.overflowDraw`] = state.overflowDraw;
        values[`${base}.endBalance`] = state.endingBalance;
      } else if (
        state.account.type === "LIF" ||
        state.account.type === "LIRA"
      ) {
        state.endingBalance = Math.max(
          0,
          (state.startingBalance - totalWithdrawal) *
            (1 + state.account.annualReturn),
        );
        lifDrawTotal += totalWithdrawal;
        lifEndingBalanceTotal += state.endingBalance;
        previousLifStartingBalances[index] = state.startingBalance;
        previousLifTotalDraws[index] = totalWithdrawal;

        values[`${base}.startBalance`] = state.startingBalance;
        values[`${base}.craMinRate`] = state.minimumRate;
        values[`${base}.lifMaxRate`] = state.maximumRate;
        values[`${base}.minDraw`] = state.minimumDraw;
        values[`${base}.maxDraw`] = state.maximumDraw;
        values[`${base}.extraDraw`] = state.extraDraw;
        values[`${base}.overflowDraw`] = state.overflowDraw;
        values[`${base}.endBalance`] = state.endingBalance;
      } else {
        state.endingBalance = Math.max(
          0,
          (state.startingBalance - state.withdrawal) *
            (1 + state.account.annualReturn),
        );
        tfsaEndingBalanceTotal += state.endingBalance;

        values[`${base}.startBalance`] = state.startingBalance;
        values[`${base}.withdrawal`] = state.withdrawal;
        values[`${base}.endBalance`] = state.endingBalance;
      }

      runningBalances[index] = state.endingBalance;
      totalEndingBalance += state.endingBalance;
    });

    const portfolioWithdrawal =
      lifDrawTotal +
      rrifDrawTotal +
      rrspDrawTotal +
      unlockedLiraDrawTotal +
      tfsaTotalWithdrawal;
    const gisBenefit = gisAt(taxableIncome);
    const totalGross =
      portfolioWithdrawal +
      totalGovernmentBenefits +
      totalDbPension +
      gisBenefit;
    const estimatedTax = computeCanadianTaxAndClawback({
      netWorldIncome: taxableIncome,
      oasReceived: oasBenefit,
      inflationFactor,
      provinceCode: householdProvince(scenario),
      age: turnedAge,
    });
    const netIncome = totalGross - estimatedTax;

    values["gov.gis"] = gisBenefit;
    values["gov.total"] = totalGovernmentBenefits + gisBenefit;
    values["summary.portfolioWithdrawal"] = portfolioWithdrawal;
    values["summary.totalGross"] = totalGross;
    values["summary.tax"] = estimatedTax;
    values["summary.netIncome"] = netIncome;
    values["summary.totalEndBalance"] = totalEndingBalance;

    values["series.government"] = totalGovernmentBenefits + gisBenefit;
    if (hasDbPensions) {
      values["series.dbPension"] = totalDbPension;
    }
    values["series.lifDraw"] = lifDrawTotal;
    values["series.rrifDraw"] = rrifDrawTotal;
    values["series.rrspDraw"] = rrspDrawTotal;
    if (hasUnlockedLira) {
      values["series.unlockedLiraDraw"] = unlockedLiraDrawTotal;
    }
    values["series.tfsaDraw"] = tfsaTotalWithdrawal;
    values["series.totalGross"] = totalGross;
    values["series.tax"] = estimatedTax;
    values["series.netIncome"] = netIncome;
    values["series.targetNet"] = indexedTargetIncome;
    values["series.totalEndBalance"] = totalEndingBalance;
    values["series.lifEndBalance"] = lifEndingBalanceTotal;
    values["series.rrifEndBalance"] = rrifEndingBalanceTotal;
    values["series.rrspEndBalance"] = rrspEndingBalanceTotal;
    if (hasUnlockedLira) {
      values["series.unlockedLiraEndBalance"] =
        unlockedLiraEndingBalanceTotal;
    }
    values["series.tfsaEndBalance"] = tfsaEndingBalanceTotal;

    rows.push({ year: calendarYear, values });
  }

  return {
    empty: false,
    accounts,
    rows,
    debtPaymentsByYear,
    oneOffExpensesByYear,
    scalars: {
      "drawdown.empty": false,
      "drawdown.baseCalendarYear": baseCalendarYear,
      "drawdown.firstDrawdownCalendarYear": firstYear,
      "drawdown.drawdownYearCount": drawdownYearCount,
      "drawdown.hasDbPensions": hasDbPensions,
      "drawdown.accountCount": accounts.length,
    },
    baseCalendarYear,
    firstDrawdownCalendarYear: firstYear,
    startAge,
    endAge,
    drawdownYearCount,
    hasDbPensions,
    retired: household.retired,
    firstDeathCalendarYear: null,
    survivorStartCalendarYear: null,
    survivorPersonId: null,
    attributionByYear: new Map(),
  };
}
