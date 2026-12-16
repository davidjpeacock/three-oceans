import { COLUMN_MESSAGES_EN } from "./columns";

export type SampleCopy = {
  readonly name: string;
  readonly description: string;
};

export const en = {
  samples: {
    "public-sector-pension": {
      name: "Public-sector pension",
      description:
        "A defined-benefit pension, registered savings, a locked-in plan, and two debts that clear in different orders.",
    },
    "renter-car-loan": {
      name: "Single renter with a car loan",
      description:
        "A modest portfolio, regular contributions, and a car loan to clear before retirement.",
    },
    "modest-income-renter": {
      name: "Modest-income renter",
      description:
        "A small RRSP and TFSA, CPP and OAS, and no home or debt; a frugal target the plan can meet.",
    },
    "tfsa-only-saver": {
      name: "TFSA-only saver",
      description:
        "Retires at 60 with a TFSA-only portfolio and bridges five years to CPP and OAS.",
    },
    "saver-only": {
      name: "Saver only",
      description:
        "A taxable index fund and a TFSA not earmarked for retirement; accumulation only, so the projection length sets the timeline.",
    },
    "early-retirement-bridge": {
      name: "Early-retirement bridge",
      description:
        "Retires at 58 and uses RRSP and TFSA withdrawals to bridge seven years to CPP and OAS.",
    },
    "debt-payoff-only": {
      name: "Debt payoff only",
      description:
        "No investments or pension — a high-rate credit card and a low-balance car loan that clear in different orders.",
    },
    "late-starter": {
      name: "Late starter, catch-up saver",
      description:
        "Starts in their early fifties with a small RRSP, a high monthly contribution, and no debt; the plan falls just short at the end.",
    },
    "lira-job-change": {
      name: "LIRA across a job change",
      description:
        "A locked-in pension from a former employer, a new RRSP, and a small TFSA; the target is not met and the report shows the gap.",
    },
    "workplace-dc-pension": {
      name: "Workplace DC pension",
      description:
        "A defined-contribution pension with percentage contributions, a salary-based employer cap, a small TFSA, and a locked LIF conversion at retirement.",
    },
    "quebec-qpp": {
      name: "Quebec QPP retirement",
      description:
        "A small RRSP and TFSA, QPP and OAS, and no home or debt; Quebec tax and a frugal target the plan can meet.",
    },
    "retiring-with-mortgage": {
      name: "Retiring with a mortgage",
      description:
        "A mortgage still being paid after retirement, so the target is higher until it clears.",
    },
    "visa-car-mortgage": {
      name: "Visa, car, and mortgage",
      description:
        "A small remaining mortgage, a car loan, and a card. Snowball clears the mortgage first; toggle its payment to see the other debts speed up or slow down.",
    },
    "already-retired": {
      name: "Already retired",
      description:
        "A RRIF, CPP, and OAS already in force, with drawdown starting from today's balances.",
    },
    "couple-retiring-together": {
      name: "Couple retiring together",
      description:
        "Two people, a spousal RRSP contributor, CPP and OAS, a DB pension, an explicit 50% pension split, and a survivor transition; household results.",
    },
    "couple-retiring-apart": {
      name: "Couple retiring apart",
      description:
        "One person retires first while the other keeps working and contributing; household results start at the first retirement.",
    },
    "staggered-retirement-allocation": {
      name: "Staggered growth to income",
      description:
        "A couple retires seven years apart; each RRSP moves part of its balance to a lower-return mix at its own drawdown start.",
    },
    "first-home-purchase": {
      name: "First home purchase",
      description:
        "An FHSA and an RRSP Home Buyers' Plan withdrawal fund a first home, with a small FHSA rollover and a 15-year HBP repayment schedule.",
    },
    "first-home-near-retirement": {
      name: "First home near retirement",
      description:
        "A late first home funded by an FHSA and a $60,000 HBP withdrawal; the repayments overlap an early retirement and the plan falls short.",
    },
    "rdsp-disability-income": {
      name: "RDSP and disability income",
      description:
        "An RDSP with grants and bonds, CPP/QPP disability, and provincial disability support bridging to retirement at 60.",
    },
  } as Readonly<Record<string, SampleCopy>>,
  meta: {
    title: "Three Oceans — Canadian Retirement & Debt Wayfinder",
    description:
      "Three Oceans models Canadian retirement income and debt payoff in your browser. Nothing is uploaded.",
  },
  language: {
    label: "Language",
    english: "English",
    french: "Français",
    switchToEnglish: "Switch to English",
    switchToFrench: "Switch to French",
    changed: (language: string) => `Language changed to ${language}.`,
  },
  common: {
    age: (age: number) => `Age ${Math.round(age)}`,
    cancel: "Cancel",
  },
  columns: COLUMN_MESSAGES_EN,
  shell: {
    skipLinks: "Skip links",
    skipToContent: "Skip to content",
    brandLabel: "Three Oceans — Canadian Retirement & Debt Wayfinder",
    brandTagline: "Canadian Retirement & Debt Wayfinder",
    more: "More",
  },
  nav: {
    planViews: "Plan views",
    plans: "Plans",
    samples: "Samples",
    fixOutstanding: "Fix the outstanding fields",
    yourSavedPlan: "Your saved plan",
    autosavedBrowser: "Autosaved in this browser",
    sampleScenarios: "Sample scenarios",
    debtPayoff: "debt payoff",
    retirementAt: (age: number) => `retirement at ${age}`,
    browseAll: "Browse all samples",
    browseMeta: "Compare starting points and continue a saved draft",
    newPlan: "New plan",
    newPlanMeta: "Begin with your own birthdate and province",
    backToResults: "Back to results",
  },
  files: {
    downloadJson: "Download JSON",
    importJson: "Import JSON",
    importAria: "Import a Three Oceans JSON file",
  },
  firstRun: {
    intro:
      "New here? Three Oceans is a Canadian retirement and debt model; everything runs in your browser.",
    dismiss: "Dismiss",
    dismissAria: "Dismiss introduction",
  },
  about: {
    title: "What Three Oceans does — and doesn't do",
    summary:
      "A Canadian retirement and debt-payoff model that runs in your browser. Educational modelling, not financial, tax, or legal advice.",
    intro: [
      "Three Oceans is a Canadian retirement and debt-payoff model for one or two people.",
      "It computes in your browser, stores nothing on a server, and makes no network request.",
      "This dialog lists what the model covers, what it leaves out, and what the words on the results screen mean.",
    ],
    modelsHeading: "What it models",
    models: [
      "Accumulation: monthly compounding, employee and employer DC contributions in dollars or as a percentage of salary, an employer annual cap, RDSP after-tax contribution basis with user-asserted grants and bonds through age 49, dated account events and transfers, and opening balances.",
      "Retirement income: RRSP/RRIF, LIRA/LIF, DC conversion, RDSP LDAP minimums and caps from age 60, TFSA retirement intent, DB pensions, CPP/QPP and OAS start-age adjustments, CPP/QPP disability through age 64, provincial disability support, the OAS age-75 increase and clawback, RRIF/LIF minimums and maximums, and spousal RRSP attribution when a contributor is named.",
      "Spending and debt: an indexed after-tax target, debt payments while debt remains, one-off retirement expenses, HBP repayments, avalanche or snowball payoff, lump sums, and rollover after payoff.",
      "Home purchases: HBP and FHSA withdrawals, direct transfers, the HBP repayment schedule, and the FHSA participation deadline.",
      "Tax and capacity: 2026 federal and provincial/territorial tax, the federal age credit, two-person tax returns, pension splitting, separate taxable, OAS-recovery, and GIS income measures, GIS, and the survivor transition when a partner is added, Ontario surtax and health premium, OAS recovery, sustainable income, contribution and return solves, and shortfall years.",
    ],
    scopeHeading: "What it does not model",
    scope: [
      "Spousal RRSP attribution is modelled for an RRSP with a named contributor: withdrawals are reported on the contributor's return when the contributor made a contribution in the withdrawal year or either of the two preceding years, up to those contributions. Contributions before the plan start and monthly, dated, or rollover contributions after the annuitant's plan start are not recorded; HBP repayments continue on their schedule. Joint accounts, general income attribution, and estate planning are not modelled. Add a partner to compute a two-person plan.",
      "Drawdown covers registered retirement accounts, RDSPs, TFSAs marked for retirement, DC pension accounts, DB pensions, CPP/QPP disability, and user-asserted provincial disability support. Non-Registered accounts are projection-only; capital gains, dividends, and interest sequencing are outside the model.",
      "RDSP grants and bonds are user assertions. Eligibility, income tests, matching formulas, and lifetime limits are not enforced, though projected grants above $70,000 or bonds above $20,000 produce warnings. Pre-60 holdback and AHA rules, grant and bond recapture, estate payout, estate tax, and RDSP rollover to a survivor are not modelled.",
      "CPP/QPP disability eligibility, medical adjudication, child benefits, and retroactive payments are not modelled. CPP/QPP retirement cannot start before 65 while CPP/QPP disability is present; an earlier selected start age is warned and treated as 65.",
      "Provincial disability support is province-neutral and user-asserted. Program eligibility, income and asset tests, benefit formulas, and retroactive payments are not modelled.",
      "Home purchases happen before drawdown only. The home is not an asset, so the portfolio balance falls at purchase and excludes both the home and any mortgage.",
      "HBP and FHSA eligibility, participation room, contribution room, first-time-buyer status, and statutory caps are user assertions. The app does not check them.",
      "Non-qualifying FHSA withdrawals, excess FHSA amounts, the 1% monthly FHSA tax, early HBP repayments, and per-year custom HBP schedules are not modelled. The age-71 HBP rule uses the spread-over-remaining-years option only.",
      "A DC pension converts at drawdown start. Employee and employer contributions can be dollars or a salary percentage, with an optional employer annual cap. Locked DC balances use the LIF jurisdiction and LIRA unlock percentage; unlocked DC balances follow RRSP treatment until the RRSP conversion age. Direct DC-to-RRIF transfers, annuity purchases, contribution room, the pension adjustment, vesting, salary growth, employer match formulas, and per-account conversion settings are not modelled.",
      "LIRA and locked DC unlocking are modelled as a tax-deferred RRSP transfer. Cash unlocking, small-balance, hardship, and shortened-life-expectancy routes are not modelled.",
      "The conversion year is a full calendar year; first-year LIF maximums are not prorated for a mid-year conversion. LIF maximum schedules and CRA factors use fixed tables; verify them against the applicable jurisdiction.",
      "Other provincial income supplements, provincial age credits, the pension income credit, and provincial low-income reductions are not modelled. GIS uses one linear phase-out; the separate top-up phase, earnings exemption, Allowance, and prior-year income test are not modelled. Ontario Health Premium thresholds are nominal and not inflation-indexed.",
      "Returns and inflation are fixed assumptions: one nominal annual return per account and one inflation rate. There is no market volatility, sequence-of-returns risk, account fee, variable rate, new borrowing, or change to minimum payments.",
      "The capacity report is deterministic and assumption-driven. It names no product, provider, or vehicle allocation, and it is not financial, tax, or legal advice.",
    ],
    glossaryHeading: "Words on the results screen",
    glossary: [
      {
        term: "RRSP / RRIF",
        definition:
          "A registered retirement savings plan, and the registered retirement income fund it can become. RRIF withdrawals have an annual CRA minimum, and RRSP balances convert at the RRSP conversion age.",
      },
      {
        term: "Spousal RRSP / contributor",
        definition:
          "An RRSP whose contributor is the other partner. Withdrawals are reported on the contributor's return when the contributor made a contribution in the withdrawal year or either of the two preceding years, up to those contributions. The rest stays with the owner. Choose Same as owner for a personal RRSP; split mixed contributions into two accounts.",
      },
      {
        term: "LIRA / LIF",
        definition:
          "A locked-in retirement account, and the life income fund it can become. LIF withdrawals have annual minimums and jurisdiction-specific maximums. The share unlocked at conversion follows RRSP treatment.",
      },
      {
        term: "DC pension",
        definition:
          "A defined-contribution pension. Employee and employer contributions accumulate; at drawdown start the balance converts to a LIF or an unlocked RRSP path.",
      },
      {
        term: "DB pension",
        definition:
          "A defined-benefit pension that pays a set annual benefit, with an optional bridge to 65 and CPI indexing.",
      },
      {
        term: "TFSA",
        definition:
          "A tax-free savings account. Contributions and withdrawals are not taxable income; the retirement-intent flag controls whether the account enters drawdown.",
      },
      {
        term: "FHSA",
        definition:
          "A first-home savings account. A qualifying withdrawal is tax-free; the account is projection-only and must be transferred or withdrawn before drawdown. The app uses the entered opening month for the 15-year deadline but does not calculate participation room.",
      },
      {
        term: "Non-Registered",
        definition:
          "A taxable account. It is projected before retirement but is not part of drawdown, and its capital gains, dividends, and interest are not taxed.",
      },
      {
        term: "RDSP",
        definition:
          "A Registered Disability Savings Plan. After-tax contributions stop after the year you turn 59; withdrawals start at 60 with the LDAP minimum and a 10% conservative maximum. Withdrawals are split pro-rata between taxable and non-taxable amounts using the tracked contribution basis, are excluded from the OAS clawback and GIS income tests, and the account does not roll to a survivor.",
      },
      {
        term: "CPP/QPP disability",
        definition:
          "An optional taxable benefit from a personal start age through age 64, indexed with the plan. It is included in tax, OAS recovery, and GIS income. When present, CPP/QPP retirement cannot start before 65.",
      },
      {
        term: "Provincial disability support",
        definition:
          "User-asserted, province-neutral non-taxable disability income over an age range with optional indexing. It counts toward net income and the OAS recovery base, is excluded from taxable income and GIS income, and does not test eligibility, income, or assets.",
      },
      {
        term: "HBP",
        definition:
          "The Home Buyers' Plan. An RRSP withdrawal for a first home, repaid over 15 years; a missed repayment becomes taxable income.",
      },
      {
        term: "Qualifying withdrawal",
        definition:
          "An FHSA withdrawal that meets the home-purchase conditions. The app treats the entered withdrawal as qualifying; it does not test eligibility.",
      },
      {
        term: "Repayment and taxable shortfall",
        definition:
          "The HBP repayment, and the part of the required minimum that is not repaid and is added to taxable income.",
      },
      {
        term: "Drawdown",
        definition:
          "The retirement years when the plan spends portfolio and pension income.",
      },
      {
        term: "Survivor transition",
        definition:
          "The year after the earlier plan end, when the plan continues for the surviving partner. Registered and TFSA balances roll over except an RDSP, the deceased person's CPP/OAS, CPP/QPP disability, provincial support, and DB lifetime pension stop, survivor benefits begin, and spending steps to the survivor percentage.",
      },
      {
        term: "Projection",
        definition:
          "The pre-retirement growth path before drawdown begins.",
      },
      {
        term: "After-tax target",
        definition:
          "The annual spending target after income tax. It is indexed to inflation and checked against projected after-tax income in every drawdown year, with debt payments and one-off expenses added while they apply.",
      },
      {
        term: "Sustainable income",
        definition:
          "The largest constant ongoing after-tax target, in today's dollars, that the plan can sustain through plan end.",
      },
      {
        term: "Shortfall",
        definition:
          "A drawdown year whose projected after-tax income is below the target. The report lists the year, age, and gap in today's dollars.",
      },
      {
        term: "One-off expense",
        definition:
          "A dated retirement cost entered in today's dollars. It is indexed into the target for the drawdown year that contains it and is not an ongoing expense.",
      },
      {
        term: "CPP / QPP",
        definition:
          "Canada Pension Plan or Quebec Pension Plan income. The entered base at 65 is adjusted for the selected start age and indexed.",
      },
      {
        term: "OAS",
        definition:
          "Old Age Security. The entered base at 65 is adjusted for the selected start age, indexed, increased at age 75, and reduced by the recovery tax.",
      },
      {
        term: "GIS",
        definition:
          "A non-taxable federal benefit for low-income OAS recipients. Modelled at single, couple-both-OAS, and couple-one-OAS rates using current-year income before OAS and GIS; TFSA withdrawals, RDSP withdrawals, and provincial disability support do not count, while CPP/QPP disability does.",
      },
      {
        term: "OAS clawback",
        definition:
          "The OAS recovery tax: 15% of net world retirement income above the indexed annual threshold, capped at OAS received. The base includes provincial disability support and excludes RDSP withdrawals and GIS.",
      },
      {
        term: "Portfolio balance",
        definition:
          "The projected investment balance shown in the overview chart. Debt and the home are tracked separately and are not subtracted from it.",
      },
      {
        term: "Debt strategy",
        definition:
          "Avalanche pays the highest rate first; snowball pays the smallest balance first. A monthly top-up adds to the minimum payments.",
      },
      {
        term: "Lump sum, paid-off payments, and rollover",
        definition:
          "A lump sum is a dated extra debt payment. A paid-off loan's payment can go to the remaining loans or leave the monthly total; rollover sends what remains to investments once debts are paid.",
      },
      {
        term: "Today's dollars and indexing",
        definition:
          "Indexed amounts are adjusted by the inflation assumption so they can be compared with today's spending; projected balances and table figures stay nominal. Indexing applies to tax brackets, benefits, the target, and the OAS threshold.",
      },
      {
        term: "Nominal return",
        definition:
          "The annual investment return before inflation. The model compounds it monthly and indexes targets and benefits separately.",
      },
    ],
    closeAria: "Close the model scope",
  },
  planStatus: {
    notAutosaved: "Not autosaved yet.",
    saving: "Saving in this browser…",
    autosaved: (at: string) => `Autosaved in this browser ${at}`,
    lastSaved: (at: string) => `Last saved to file ${at}`,
    loaded: (at: string) => `Loaded from file ${at}`,
    notSaved: "Not saved to a file yet.",
    durableSave:
      "The file is the durable save; browser storage is only scratch space.",
    next: "Next:",
    fieldNeedsAttention: "This field needs attention",
    fieldsNeedAttention: (count: number) => `${count} fields need attention`,
    beforeExport: "before this plan can be exported.",
    downloadCopy: "Download a copy",
  },
  app: {
    debtOnlyTitle: "Your debt payoff plan",
    retirementTitle: "Your retirement plan",
    samplePlan: "Sample plan",
    savedPlan: "Saved plan",
    makeItYours: "Make it yours",
    startFromScratch: "Start from scratch",
    editPlan: "Edit plan",
    printReport: "Print report",
    customizeSample: "Customize this sample",
    customizeExportHint: "Customize this sample before downloading it.",
    dismiss: "Dismiss",
    andMore: (count: number) => `And ${count} more.`,
    description: {
      accounts: (count: number) =>
        `${count} ${count === 1 ? "account" : "accounts"}`,
      loans: (count: number) => `${count} ${count === 1 ? "loan" : "loans"}`,
    },
  },
  notices: {
    replaceTitle: "Replace your current plan?",
    replaceSample: (name: string) =>
      `This will replace your saved plan with a copy of “${name}”.`,
    replaceStrategy: (name: string, strategy: string) =>
      `Switching this sample to ${strategy} will replace your saved plan with a copy of “${name}”.`,
    replaceBlank: "This will replace your saved plan with an empty plan.",
    replaceImport: "This will replace your saved plan with the imported plan.",
    replaceAction: "Replace my plan",
    replaceCancel: "Keep my plan",
    sampleCopiedTitle: "Sample copied into your plan",
    sampleCopied: (name: string) =>
      `You are now working with a copy of “${name}”. Edit the fields or download the JSON when ready.`,
    emptyStartedTitle: "Empty plan started",
    emptyStarted:
      "Start with your birthdate and province. Add accounts, debts, pensions, and events only if they apply.",
    discardTitle: "Discard the saved draft?",
    discardDescription:
      "This removes the saved draft from this browser. A downloaded JSON file is not affected.",
    discardAction: "Discard draft",
    discardCancel: "Keep draft",
    discardedTitle: "Saved draft discarded",
    discarded: "This browser no longer holds a saved draft.",
    tooLargeTitle: "That file is too large",
    tooLarge:
      "Three Oceans scenario files are small JSON documents. Check that you selected the right file.",
    unreadableTitle: "The file could not be read",
    unreadable: "Try selecting the file again, or download a fresh copy.",
    invalidJsonTitle: "This file is not valid JSON",
    migrationTitle: "This scenario could not be imported",
    fieldsAttentionTitle: "This scenario has fields that need attention",
    invalidJson:
      "Choose a JSON file exported from Three Oceans. Your current plan was not changed.",
    migrationMessage: (message: string) =>
      `${message} Your current plan was not changed.`,
    fieldsAttention:
      "The file was not imported. Fix the named fields and try again. Your current plan was not changed.",
    importedTitle: "Plan imported",
    importedWarnings: (count: number) =>
      `The file was loaded. ${count} ${
        count === 1 ? "warning is" : "warnings are"
      } listed in the plan form.`,
    importedReady: "The file was loaded and is ready to edit.",
    exportNotReadyTitle: "This plan is not ready to export",
    exportNotReady:
      "Customize a sample or fix the fields listed in the form before downloading the JSON file.",
    downloadFailedTitle: "The download could not be created",
    downloadFailed:
      "This browser blocked the download. Try again, or use a different browser.",
    corruptTitle: "Saved draft could not be read",
    autosaveUnavailableTitle: "Autosave is unavailable",
    discardSavedDraft: "Discard saved draft",
  },
  migration: {
    problems: {
      notObject: "A scenario must be a JSON object.",
      missingVersion: "A scenario must carry an integer schemaVersion.",
      futureVersion: (version: number, app: number) =>
        `Scenario schema version ${version} is newer than this app (${app}).`,
      noMigration: (version: number) =>
        `No migration is available from schema version ${version}.`,
      notAdvanced: (version: number) =>
        `Migration from version ${version} did not advance the schema version.`,
      unreadable: "This scenario could not be read.",
    },
  },
  storage: {
    unavailable: "Browser storage is unavailable.",
    unavailableOrFull: "Browser storage is unavailable or full.",
    saveUnavailable:
      "Browser storage is unavailable or full. Download the JSON file to save this plan.",
    invalidJson: "The saved draft is not valid JSON.",
    damaged:
      "The saved draft is damaged or uses an unknown storage version.",
  },
  validation: {
    invalidType: "enter a valid value.",
    invalidValue: "choose a valid option.",
    chooseAccountType: "Choose an account type.",
    chooseDcConversion: "Choose how the DC pension converts at retirement.",
    draftNotReadable: "The saved draft is not readable.",
    problems: {
      duplicateId: (id: string) => `Duplicate id "${id}".`,
      unknownOwner: (id: string) => `Unknown person id "${id}".`,
      unknownContributor: (id: string) => `Unknown person id "${id}".`,
      unknownSplitPerson:
        "Pension splitting must reference two different people.",
      survivorRequired: "A two-person plan needs survivor settings.",
      survivorWithoutPartner:
        "Survivor settings have no effect without a partner.",
      survivorPercentReview:
        "Review the 100% survivor benefit for this pension.",
      unknownAccount: (id: string) => `Unknown account id "${id}".`,
      rolloverLockedAccount: (name: string) =>
        `The locked DC pension "${name}" cannot receive debt rollover.`,
      unknownLoan: (id: string) => `Unknown loan id "${id}".`,
      planEnd:
        "Plan end age must be later than the plan start age.",
      cppDisabilityOverlap:
        "CPP/QPP retirement starts at 65 when CPP/QPP disability is present.",
      rdspBasisExceedsBalance:
        "Contributions in the starting balance cannot exceed the starting balance.",
      supportEndAge: "End age must be later than start age.",
      rdspGrantLimit:
        "Projected RDSP grants exceed the $70,000 lifetime limit.",
      rdspBondLimit:
        "Projected RDSP bonds exceed the $20,000 lifetime limit.",
      liraUnlockNoAccount:
        "A LIRA unlock percentage has no LIRA, LIF, or locked DC account to apply to.",
      liraUnlockCap: (
        jurisdiction: string,
        percent: number,
        age: number,
      ) =>
        `${jurisdiction} permits at most ${percent}% unlocking at conversion age ${age}.`,
      tooSmall: (minimum: string) => `must be at least ${minimum}.`,
      tooBig: (maximum: string) => `must be at most ${maximum}.`,
      formatDate: "Use a YYYY-MM-DD date.",
      formatMonth: "Use a YYYY-MM month.",
      formatTimestamp: "Use an ISO 8601 timestamp with an offset.",
      unrecognizedKeys: (keys: string) => `Unknown fields: ${keys}.`,
      unknownTransferAccount: (id: string) =>
        `Unknown transfer account id "${id}".`,
      unknownHomeAccount: (id: string) =>
        `Unknown home-purchase account id "${id}".`,
      homeAccountType: (program: string, type: string) =>
        `An ${program} withdrawal must come from an ${type} account.`,
      homeRepaymentAccount: (type: string) =>
        `HBP repayments must be made to an ${type} account.`,
      transferDirection: (from: string, to: string) =>
        `A direct transfer from ${from} to ${to} is not modelled.`,
      fhsaOpenedOn: (minimum: string, age: number) =>
        minimum
          ? `FHSAs are available for arrangements entered after ${minimum}.`
          : `An FHSA can only be opened at age ${age} or older.`,
      hbpAge: (age: number) =>
        `An HBP withdrawal must happen by the end of the year you turn ${age}.`,
      rrspConversionAge: (age: number) =>
        `An RRSP to FHSA transfer must happen before the RRSP conversion age (${age}).`,
      homeSourceBalance: (
        account: string,
        date: string,
        requested: string,
        available: string,
      ) =>
        `The ${account} balance in ${date} is ${available}, below the ${requested} requested.`,
      fhsaAtDrawdown: (year: number) =>
        `The FHSA still has a balance at drawdown (${year}). Schedule a transfer or withdrawal first.`,
      fhsaAfterWithdrawal: (year: number, deadline: number) =>
        `This FHSA withdrawal in ${year} is after the ${deadline} participation deadline.`,
      homeDate: (date: string) =>
        `${date} is before the projection start. Enter a future month.`,
      homeModeConflict: (id: string) =>
        `HBP events in the same participation use the settings from ${id}.`,
      homeBeforeDrawdown: (year: number) =>
        `Home purchases and transfers must happen before drawdown starts in ${year}.`,
      homeRetired:
        "Home purchases are modelled in the accumulation phase; this plan is already retired.",
      eventOutsideProjection: (date: string) =>
        `The dated amount in ${date} is outside the accumulation projection and is not applied.`,
      lumpSumOutsideSimulation: (date: string) =>
        `The lump sum in ${date} is not applied by the debt simulation.`,
      expenseOutsideDrawdown: (date: string) =>
        `The one-off expense in ${date} is outside the drawdown years and is not applied.`,
      dcPercentWithoutEarnings:
        "Percentage contributions need annual salary.",
      loanTermTooLong: "A loan term cannot exceed 360 months.",
      loanPaymentTooLow:
        "The payment does not cover the interest, so the loan never pays off.",
    },
    field: "Field",
    plan: "Plan",
    fields: {
      name: "Plan name",
      tagline: "Tagline",
      birthDate: "Birth date",
      owner: "Owner",
      pensionSplit: "Pension income split",
      pensionSplitPercent: "Share of eligible pension income",
      pensionSplitFrom: "Pension split from",
      pensionSplitTo: "Pension split to",
      survivor: "Survivor settings",
      survivorSpending: "Survivor spending",
      cppSurvivor: "CPP/QPP survivor percentage",
      date: "Date",
      province: "Province",
      lifJurisdiction: "LIF jurisdiction",
      planStartAge: "Retirement age",
      planEndAge: "Plan end age",
      rrspConversionAge: "RRSP conversion age",
      liraConversionAge: "LIRA conversion age",
      liraUnlockPercent: "LIRA unlock percentage",
      inflationRate: "Inflation rate",
      horizonLength: "Projection length",
      horizonUnit: "Length unit",
      desiredAfterTaxIncome: "Desired after-tax income",
      desiredIncomeUnit: "Income amount unit",
      cppAt65: "CPP/QPP at 65",
      cppUnit: "CPP/QPP amount unit",
      cppStartAge: "CPP/QPP start age",
      cppDisabilityAmount: "CPP/QPP disability benefit",
      cppDisabilityUnit: "CPP/QPP disability amount unit",
      cppDisabilityStartAge: "CPP/QPP disability start age",
      oasAt65: "OAS at 65",
      oasUnit: "OAS amount unit",
      oasStartAge: "OAS start age",
      debtStrategy: "Debt strategy",
      topUpAmount: "Debt top-up amount",
      topUpFrequency: "Top-up frequency",
      rolloverTarget: "Rollover target",
      rolloverVehicle: "Rollover vehicle",
      currency: "Currency",
    },
    account: {
      type: "Account type",
      name: "Account name",
      vehicle: "Vehicle",
      startBalance: "Starting balance",
      contributionAmount: "Contribution amount",
      contributionFrequency: "Contribution frequency",
      paymentFrequency: "Payment frequency",
      employerContributionAmount: "Employer contribution",
      pensionableEarnings: "Pensionable earnings",
      salaryFrequency: "Pay frequency",
      contributionBasis: "Contribution basis",
      employeeContributionPercent: "Your contribution",
      employerContributionPercent: "Employer contribution",
      employerCapBasis: "Employer cap basis",
      employerAnnualCap: "Employer annual cap",
      employerAnnualCapPercent: "Employer annual cap",
      conversion: "Retirement conversion",
      annualReturn: "Annual return",
      retirement: "Retirement intent",
      contributor: "Contributor",
      startingContributionBasis: "Starting contribution basis",
      annualGrantAmount: "Annual grant",
      annualBondAmount: "Annual bond",
    },
    provincialSupport: {
      name: "Program name",
      owner: "Owner",
      benefitAmount: "Benefit amount",
      benefitUnit: "Benefit amount unit",
      startAge: "Start age",
      endAge: "End age",
      indexingShare: "Indexing share (%)",
    },
    retirementAllocation: {
      share: "Share moved at drawdown",
      annualReturn: "Return after the switch",
      vehicle: "Vehicle after the switch",
    },
    loan: {
      name: "Loan name",
      balance: "Balance",
      paymentAmount: "Payment amount",
      paymentFrequency: "Payment frequency",
      rate: "Interest rate",
    },
    lumpSum: {
      date: "Lump-sum date",
      amount: "Lump-sum amount",
      target: "Lump-sum target",
    },
    pension: {
      name: "Pension name",
      startAge: "Pension start age",
      benefitAmount: "Pension benefit",
      pensionUnit: "Benefit amount unit",
      bridgeTo65: "Bridge to 65",
      indexingShare: "Indexing share",
      survivorPercent: "Survivor benefit",
    },
    event: {
      date: "Event date",
      amount: "Event amount",
      account: "Event account",
    },
    expense: {
      date: "Expense date",
      amount: "Expense amount",
      label: "Expense label",
    },
    transfer: {
      date: "Transfer date",
      fromAccount: "Transfer from",
      toAccount: "Transfer to",
      amount: "Transfer amount",
    },
    homePurchase: {
      date: "Purchase date",
      program: "Program",
      account: "Source account",
      amount: "Withdrawal amount",
      repaymentMode: "Repayment mode",
      annualAmount: "Custom annual amount",
      repaymentAccount: "Repayment account",
    },
  },
  provinces: {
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
  },
  capacity: {
    contributions: "Contributions",
    return: "Return",
    income: "Income",
    noExtraContributions: "No additional monthly contributions are needed.",
    noContributions:
      "No monthly contributions are entered. Add a monthly contribution in the plan editor to model the gap.",
    contributionsCapped:
      "Scaling current contributions within the modelled cap does not close the gap.",
    addMonthly: (extra: string, total: string) =>
      `Add ${extra} a month, bringing total monthly contributions to ${total}.`,
    noReturnChange: "No return change is needed.",
    noReturns:
      "The plan has no investment accounts whose return could change.",
    returnsUnreachable:
      "The target is not reachable within modelled returns at current contributions.",
    addReturn: (delta: string) =>
      `Add ${delta}/yr on every account's current return.`,
    incomeMatches: (target: string) =>
      `Sustainable income matches the ${target} target.`,
    incomeAbove: (surplus: string, target: string) =>
      `Sustainable income is ${surplus} a year above the ${target} target.`,
    incomeGap: (target: string, sustainable: string, gap: string) =>
      `Target ${target} · sustainable ${sustainable} · gap ${gap} a year, in today's dollars.`,
    assumptions: (taxYear: number, endAge: number) =>
      `Assumes nominal returns, ${taxYear} tax rules, the target indexed to inflation, and the plan to age ${endAge}. Mechanics only; not financial, tax, or legal advice.`,
    noTarget:
      "Set a desired after-tax income in the plan editor to compare it with what the plan can sustain.",
    targetMet: (target: string, endAge: number) =>
      `The ${target} target is met in every drawdown year, through age ${endAge}.`,
    targetMetWithDebt: (target: string, endAge: number) =>
      `The ongoing ${target} target and the modelled debt payments are met in every drawdown year, through age ${endAge}.`,
    debtPhaseThrough: (
      endYear: string,
      nextYear: string,
      ongoingTarget: string,
    ) =>
      `The target includes modelled debt payments through ${endYear}. From ${nextYear}, the ongoing target is ${ongoingTarget} a year in today's dollars.`,
    debtPhaseToPlanEnd:
      "The target includes modelled debt payments through plan end; the lower ongoing phase does not apply within this plan.",
    eyebrow: "Income reality check",
    title: "What the plan can sustain",
    leadBefore: "At the current inputs, this plan can pay about ",
    leadAfter: (endAge: number) =>
      ` a year after tax, in today's dollars, through age ${endAge}.`,
    leadAfterWithDebt: (endAge: number) =>
      ` a year after tax for ongoing spending, in today's dollars, through age ${endAge}; debt payments are additional while they last.`,
    whatWouldItTake: "What would it take?",
    assumptionDriven: "Assumption-driven",
    shortfall: {
      oneYear: (target: string, age: number | null) =>
        `The ${target} target is not met in the drawdown year${
          age === null ? "" : `, at age ${age}`
        }.`,
      anyYear: (target: string, years: number) =>
        `The ${target} target is not met in any of the ${years} drawdown years.`,
      oneOf: (target: string, age: number | null) =>
        `The ${target} target is not met in 1 of the drawdown years${
          age === null ? "" : `, at age ${age}`
        }.`,
      countOf: (
        target: string,
        count: number,
        years: number,
        age: number | null,
      ) =>
        `The ${target} target is not met in ${count} of ${years} drawdown years${
          age === null ? "" : `; the first is at age ${age}`
        }.`,
      steppedOneYear: (age: number | null) =>
        `The stepped target is not met in the drawdown year${
          age === null ? "" : `, at age ${age}`
        }.`,
      steppedAnyYear: (years: number) =>
        `The stepped target is not met in any of the ${years} drawdown years.`,
      steppedOneOf: (age: number | null) =>
        `The stepped target is not met in 1 of the drawdown years${
          age === null ? "" : `, at age ${age}`
        }.`,
      steppedCountOf: (count: number, years: number, age: number | null) =>
        `The stepped target is not met in ${count} of ${years} drawdown years${
          age === null ? "" : `; the first is at age ${age}`
        }.`,
      oneOffCause: (amount: string) =>
        `The first shortfall includes a ${amount} one-off expense.`,
      endsAt: (amount: string) =>
        `The portfolio ends at ${amount} in today's dollars.`,
    },
  },
  summary: {
    planSummary: "Plan summary",
    noTarget: "No after-tax target set",
    targetMet: "Target met",
    shortfall: (amount: string, target: string) =>
      `Shortfall ${amount} · target ${target}`,
    firstYearIncome: "First-year income",
    sustainableIncome: "Sustainable income",
    sustainableIncomeSub: (endAge: number) =>
      `No after-tax target set · maximum steady income through age ${endAge}, in today's dollars`,
    monthlyPayment: "Initial monthly payment",
    minimumsTopUp: "Monthly equivalents plus top-up",
    strategy: "Strategy",
    rolloverEnabled: "Rollover enabled",
    rolloverOff: "Rollover off",
    planHorizon: "Plan horizon",
    survivorTransition: "Survivor transition",
    survivorSpending: (percent: number) =>
      `${percent}% of the lifestyle target`,
    horizon: (start: number, end: number) => `Age ${start} → ${end}`,
    drawdownRetired: "Annual drawdown from today's balances",
    drawdown: "Monthly before retirement, annual during drawdown",
    projectionOnly: "Projection-only plan",
    preRetirement: "Pre-retirement projection",
  },
  timelineCards: {
    cardAria: (section: string, year: number) => `${section} ${year}`,
    preRetirement: "Pre-retirement",
    retirement: "Retirement",
    belowTarget: (amount: string) =>
      `Below target by ${amount} in today's dollars`,
    oneOffExpense: (amount: string) =>
      `One-off expense: ${amount} in today's dollars`,
    showDetails: "View accounts and debts",
    hideDetails: "Hide details",
    detailToggleAria: (open: boolean, year: number) =>
      `${open ? "Hide" : "View"} accounts and debts for ${year}`,
    detailAria: (year: number) => `Accounts and debts for ${year}`,
    detailIntro: (year: number) =>
      `Accounts, flows, tax, and debt for ${year}.`,
    onePerYear: "One card per year",
    december: "December position before retirement.",
    retirementBegins: "Retirement begins",
    drawdownYears: "The drawdown years",
    drawdownIntro:
      "Annual balances and the after-tax income those assets support.",
  },
  printGrid: {
    timeline: "Timeline",
    accumulation: "Pre-retirement — December position",
    drawdown: "Retirement drawdown",
    shortfall:
      "† After-tax income is below the targeted amount for the year; the gap is in today's dollars.",
    oneOffExpense: "‡ One-off expenses.",
  },
  charts: {
    legendAria: (title: string) => `${title} legend`,
    expand: "Expand",
    expandAria: (title: string) => `Expand chart: ${title}`,
    viewDataTable: "View data table",
    tableAria: (caption: string) => `${caption} data table`,
    fullscreen: "Fullscreen",
    exitFullscreen: "Exit fullscreen",
    closeAria: "Close expanded chart",
    rotateHint: "Rotate for a wider view.",
    dialogNote:
      "Visual enlargement of the chart. The chart data table remains in the card.",
    overview: {
      tooltip: (year: number, age: number) => `${year} · age ${age}`,
      netWorth: "Portfolio balance",
      debtFree: "Debt-free",
      drawdownStart: "Drawdown start",
      retirement: "Retirement",
      planEnd: "Plan end",
      title: "Portfolio balance over time",
      descriptionRetiredDrawdown:
        "Drawdown from today's balances, with debt freedom in the same view.",
      descriptionDrawdown:
        "Pre-retirement, retirement drawdown, and debt freedom in one continuous line.",
      descriptionRetiredOnly:
        "A projection-only timeline; no account or pension enters drawdown.",
      descriptionAccumulation:
        "The pre-retirement projection, before any retirement drawdown begins.",
      captionRetiredDrawdown:
        "Portfolio balance by period, annual through the drawdown years.",
      captionRetiredOnly:
        "Portfolio balance by month for a projection-only plan.",
      captionDefault:
        "Portfolio balance by period. Monthly before retirement, annual in retirement.",
    },
  },
  detailCharts: {
    incomeEyebrow: "Retirement income",
    incomeTitle: "Income by source",
    incomeDescription:
      "Where each retirement dollar comes from, against the after-tax target.",
    incomeCaption: "Annual retirement income by source.",
    government: "Government",
    dbPension: "DB pension",
    lif: "LIF",
    rrif: "RRIF",
    rrsp: "RRSP",
    rdsp: "RDSP",
    unlockedLira: "Unlocked LIRA",
    tfsa: "TFSA",
    netIncome: "Net income",
    target: "Target",
    oneOffExpense: "One-off expense",
    debtFree: "Debt-free",
    taxEyebrow: "Tax",
    taxTitle: "Gross, tax, and net",
    taxDescription:
      "The gap between portfolio and benefit income and what actually lands after Canadian income tax.",
    grossIncome: "Gross income",
    estimatedTax: "Estimated tax",
    taxCaption: "Annual gross income, estimated tax, and net income.",
    gross: "Gross",
    tax: "Tax",
    net: "Net",
    portfolioEyebrow: "Portfolio",
    portfolioTitle: "Portfolio composition",
    portfolioDescription:
      "How the registered accounts and the TFSA are drawn down over retirement.",
    portfolioCaption:
      "Account balances at the end of each retirement year.",
    total: "Total",
  },
  debt: {
    eyebrow: "Debt",
    title: "The payoff path",
    description: (
      strategy: string,
      recycling: "all" | "some" | "none",
      rollover: boolean,
    ) => {
      const base =
        recycling === "all"
          ? `${strategy} ordering; paid-off payments stay in the pool and go to the remaining loans.`
          : recycling === "some"
            ? `${strategy} ordering; some paid-off payments stay in the pool and some are freed.`
            : `${strategy} ordering; each paid-off payment is freed and the monthly payment drops as loans clear.`;
      return rollover
        ? `${base} After the last debt, the remaining payment goes to investments.`
        : `${base} After the last debt, the remaining payment is not reinvested.`;
    },
    startingDebt: "Starting debt",
    debtFree: "Debt-free",
    notReached: "Not reached",
    interestPaid: "Interest paid",
    minimumsBalance: "Minimums-only balance",
    atPayoff: "At the payoff date",
    lumpSums: "Lump sums",
    lumpSumsApplied: (amount: string) => `${amount} applied`,
    lumpSumsUnapplied: (amount: string) => `${amount} not applied`,
    loans: "Loans",
    loanTableCaption:
      "Each loan's scheduled payment, monthly equivalent, payoff date, and interest paid.",
    loanTableAria: "Loan payoff breakdown",
    loanName: "Loan",
    startingBalance: "Starting balance",
    rate: "Rate",
    payment: "Payment",
    frequencyMonthly: "monthly",
    frequencySemiMonthly: "semi-monthly",
    frequencyBiWeekly: "bi-weekly",
    frequencyWeekly: "weekly",
    monthlyEquivalent: (amount: string) => `${amount}/mo`,
    termYears: (term: string) => `${term}-year term`,
    termMonths: (term: string) => `${term}-month term`,
    payoffDate: "Payoff",
    strategyLabel: "Payoff strategy",
    strategyAvalanche: "Avalanche",
    strategySnowball: "Snowball",
    viewLabel: "Chart view",
    viewTotal: "Total",
    viewByLoan: "By loan",
    totalSeries: "Total",
    duplicateLoanName: (name: string, index: number) => `${name} (${index})`,
    remainingTitle: "Remaining debt",
    remainingDescription:
      "The payoff path against a minimums-only baseline.",
    remainingByLoanDescription:
      "Each loan's remaining balance under the selected strategy, with the aggregate line for comparison.",
    withTopUp: "With top-up",
    minimumsOnly: "Minimums only",
    remainingCaption:
      "Remaining debt by month, with and without the top-up.",
    remainingByLoanCaption:
      "Remaining debt by loan and month, with the aggregate total.",
    interestTitle: "Cumulative interest",
    interestDescription:
      "The cost of carrying the balances until they reach zero.",
    interestByLoanDescription:
      "Interest paid by each loan over the payoff path, with the aggregate total.",
    interestLegend: "Interest paid",
    interestCaption: "Cumulative interest by month.",
    interestByLoanCaption:
      "Cumulative interest by loan and month, with the aggregate total.",
    remaining: "Remaining",
    interest: "Interest",
  },
  cover: {
    debtFree: "Debt-free",
    debtRemaining: "Debt remaining",
    endOfHorizon: "At the end of the horizon",
    startingDebt: "Starting debt",
    loans: (count: number) => `${count} ${count === 1 ? "loan" : "loans"}`,
    portfolioToday: "Portfolio today",
    portfolioAtRetirement: "Portfolio at retirement",
    retiredAt: (age: number) => `Retired at ${age}`,
    atAge: (age: number) => `At age ${age}`,
    projectedBalance: "Projected balance",
    atYear: (year: string) => `At ${year}`,
  },
  results: {
    skipToSummary: "Skip to plan summary",
    datedFlowWarningsTitle: "Dated amounts outside the model",
    datedFlowWarningsIntro:
      "These amounts are saved but not applied because their dates fall outside the period the model reads.",
    nav: {
      overview: "Overview",
      timeline: "Timeline",
      retirement: "Retirement",
      debt: "Debt",
      home: "Home purchases",
      assumptions: "Assumptions",
    },
    resultSections: "Result sections",
    printBrand: "Three Oceans · Canadian Retirement & Debt Wayfinder",
    sampleNote: "Sample plan — synthetic figures, not your plan.",
    printSample:
      "Sample plan — synthetic figures, not your plan.",
    debtPayoff: "Debt payoff",
    debtPayoffOnly: "Debt payoff only",
    planToAge: (age: number) => `Plan to age ${age}`,
    retiredAt: (age: number) => `Retired at ${age}`,
    retirementAt: (age: number) => `Retirement at ${age}`,
    modeledFromAge: (age: number) => `modeled from age ${age}`,
    printMeta: (parts: readonly string[]) => parts.join(" · "),
    prepared: (date: string) => `Prepared ${date}`,
    today: (date: string) => `${date} today`,
    privacy:
      "Everything is calculated in your browser; nothing is uploaded.",
    emptyTitle: "Nothing to project yet",
    emptyBody:
      "Add an account or a defined-benefit pension to see a timeline. Return to the plan editor to add the missing parts.",
    overview: {
      eyebrow: "Overview",
      title: "The whole plan, in one line",
      description:
        "Portfolio balance from today through the retirement drawdown, with the moments that change the shape of the plan marked. The home is not counted as an asset.",
    },
    timeline: {
      eyebrow: "Timeline",
      title: "Every period, end to end",
      description:
        "Monthly before retirement, annual during drawdown. Remaining balances keep growing during drawdown. Only the parts of the plan that apply are shown.",
      accumulationCaption: "Annual pre-retirement — December position",
      accumulationAria: "Annual pre-retirement timeline",
      monthlySummary: "Monthly detail",
      months: (count: number) => `${count} months`,
      monthlyCaption: "Monthly pre-retirement detail",
      monthlyAria: "Monthly pre-retirement detail timeline",
      retirementBegins: "Retirement begins",
      shortfallLegend:
        "Highlighted years fall below the after-tax target.",
      oneOffLegend: "One-off expenses.",
      drawdownCaption: "Annual retirement drawdown",
      drawdownAria: "Annual retirement drawdown timeline",
    },
    retirement: {
      eyebrow: "Retirement",
      title: "Inside the drawdown",
      description:
        "Where the income comes from, what tax takes, and how the portfolio is spent down.",
    },
    retirementAllocation: {
      title: "Retirement allocation",
      line: (
        name: string,
        year: string,
        moved: string,
        remaining: string,
        blended: string,
      ) =>
        `${name} · From ${year}: ${moved} / ${remaining}; blended ${blended}.`,
      atReturn: (share: string, annualReturn: string) =>
        `${share} at ${annualReturn}`,
    },
    home: {
      eyebrow: "Home purchases",
      title: "Home Buyers' Plan and FHSA",
      description:
        "The amounts you entered, the HBP repayment schedule, and the FHSA participation deadline. Eligibility and contribution room are not checked.",
      hbpTitle: "Home Buyers' Plan",
      fhsaTitle: "First Home Savings Account",
      transfersTitle: "Transfers",
      participation: (index: number) => `Participation ${index}`,
      from: "From",
      repaidTo: "Repaid to",
      withdrawn: "Withdrawn",
      repaymentStart: "Repayment starts",
      mode: "Repayment",
      year: "Year",
      required: "Required",
      designated: "Repayment",
      shortfall: "Taxable shortfall",
      balance: "Balance",
      total: "Total",
      hbpEnding: "Ending HBP balance",
      shortfallNote:
        "A shortfall is added to taxable income in that year.",
      fhsaWithdrawn: "Qualifying withdrawals",
      fhsaDeadline: "Participation period ends",
      fhsaDeadlineReason: {
        "first-withdrawal":
          "the year after the first qualifying withdrawal",
        "fifteen-years": "15 years after the first FHSA was opened",
        "age-71": "the year you turn 71",
      },
      fhsaRemaining: "Remaining FHSA balance",
      noFhsa: "No FHSA withdrawals or transfers.",
      showDetails: "Show details",
      hideDetails: "Hide details",
      detailToggleAria: (open: boolean, label: string) =>
        `${open ? "Hide" : "Show"} details for ${label}`,
      detailAria: (label: string) => `Details for ${label}`,
      detailIntro: (label: string) => `Additional detail for ${label}.`,
      duringDrawdown: "During drawdown",
      overlapsDrawdown: "Drawdown overlap",
      overlapsDrawdownRange: (first: number, last: number) =>
        `${first}–${last}`,
      transferDate: "Date",
      transferFrom: "From",
      transferTo: "To",
      transferAmount: "Amount",
      transferTreatment: "Treatment",
      treatment: {
        fhsaToRrsp: "Tax-free FHSA to RRSP/RRIF",
        rrspToFhsa: "Tax-free RRSP to FHSA; not deductible",
        fhsaToFhsa: "Tax-free FHSA to FHSA",
        other: "Not modelled",
      },
      problemsTitle: "Home-purchase notes",
      eligibilityNote:
        "The app does not check first-time-buyer status, separation, residency, prior HBP use, or whether an FHSA withdrawal is qualifying.",
      roomNote:
        "The app does not calculate FHSA participation room or RRSP deduction room. Transfers must fit your own room.",
      limitsNote: (hbp: string, annual: string, lifetime: string) =>
        `Guidance only: the HBP maximum is ${hbp} per participation; the FHSA annual limit is ${annual} and the lifetime limit is ${lifetime}.`,
    },
    assumptions: {
      eyebrow: "Assumptions",
      title: "What this projection is built on",
      description:
        "The tax year, rule version, table versions, and engine that produced these numbers. A tax-year update is a data release, not a model change.",
      province: "Province",
      taxYear: "Tax year",
      taxRules: "Tax rules",
      craMinimums: "CRA minimums",
      oasClawback: "OAS clawback",
      gis: "GIS",
      engine: "Engine",
      schema: "Schema",
      today: "Today",
      updated: "Scenario updated",
    },
    coverAria: "Plan at a glance",
  },
  form: {
    skipToForm: "Skip to the plan form",
    exportHint: "Fix the validation errors before downloading the plan.",
    viewResults: "View results",
    eyebrow: "Plan builder",
    title: "Build your plan",
    lede:
      "Enter only the parts of your plan that apply to you. Fields are validated as you leave them; warnings point at assumptions that may need a second look.",
    today: (date: string) => `${date} today`,
    provinceNotSet: "Province not set",
    accountCount: (count: number) =>
      `${count} ${count === 1 ? "account" : "accounts"}`,
    backToSamples: "Back to samples",
    navLabel: "Plan form sections",
    people: {
      you: "You",
      partner: "Partner",
    },
    errorsHeading: (count: number) =>
      `Fix ${count} ${count === 1 ? "field" : "fields"} before viewing results`,
    warningsHeading: (count: number) => `Warnings (${count})`,
    warningsIntro:
      "These do not block the projection, but review them before relying on the results.",
    nav: {
      you: "You",
      youPartner: "You & partner",
      assumptions: "Assumptions",
      accounts: "Accounts",
      debts: "Debts",
      pensions: "Pensions",
      disability: "Disability support",
      expenses: "Retirement expenses",
      datedAmounts: "Dated amounts",
      home: "Home purchases",
    },
    sections: {
      identity: {
        title: "You",
        titlePartner: "You & partner",
        description:
          "A name and tagline for the plan, then the birthdate, province, and ages that set its shape. There is no default birthdate or province.",
        descriptionPartner:
          "A name and tagline for the plan, then the shared province and each person's birthdate, ages, and LIF settings. The partner is optional.",
        summary: (province: string, age: string) =>
          `${province} · retirement at ${age}`,
      },
      assumptions: {
        title: "Assumptions",
        description:
          "Inflation, the projection length, CPP/QPP and OAS, optional CPP/QPP disability, and the after-tax income target. Benefits and the target store the amount and unit you enter; the model derives the annual value.",
        summary: (inflation: string, target: string) =>
          `${inflation}% inflation · target ${target} a year`,
      },
      accounts: {
        title: "Accounts",
        description:
          "Each account has a legal type. The type is never inferred from its name or vehicle.",
        summary: (count: number) =>
          count > 0
            ? `${count} ${count === 1 ? "account" : "accounts"}`
            : "No accounts yet",
      },
      debts: {
        title: "Debts",
        description:
          "Loans, a repayment strategy, and optional lump sums. Debt is shown on its own panel, never merged into net worth.",
        summary: (count: number, strategy: string) =>
          `${count} ${count === 1 ? "loan" : "loans"} · ${strategy}`,
      },
      pensions: {
        title: "Defined-benefit pensions",
        description:
          "Defined-benefit income, including an optional bridge benefit and CPI indexing.",
        summary: (count: number) =>
          `${count} ${count === 1 ? "pension" : "pensions"}`,
      },
      disability: {
        title: "Provincial disability support",
        description:
          "Province-neutral, non-taxable disability income over an age range, with an optional indexing share. The app does not test eligibility, income, or asset limits.",
        summary: (count: number) =>
          `${count} ${count === 1 ? "support" : "supports"}`,
      },
      expenses: {
        title: "One-off retirement expenses",
        description:
          "Dated after-tax spending needs, such as a roof, a car, or care costs. The amount is in today's dollars and is added to that drawdown year's target.",
        summary: (count: number) =>
          `${count} ${count === 1 ? "one-off expense" : "one-off expenses"}`,
      },
      events: {
        title: "Dated contributions & withdrawals",
        description:
          "Positive amounts add to the account; negative amounts withdraw.",
        summary: (count: number) =>
          `${count} ${count === 1 ? "dated amount" : "dated amounts"}`,
      },
      home: {
        title: "Home purchases & FHSA transfers",
        description:
          "Model an HBP or FHSA home purchase and the transfers between an FHSA and an RRSP/RRIF. The app computes the balances and repayment schedule; it does not check eligibility or contribution room.",
        summary: (purchases: number, transfers: number) =>
          `${purchases} ${
            purchases === 1 ? "home purchase" : "home purchases"
          } · ${transfers} ${transfers === 1 ? "transfer" : "transfers"}`,
      },
    },
    fields: {
      planName: "Plan name (optional)",
      planTagline: "Tagline (optional)",
      owner: "Owner",
      contributor: "Contributor",
      pensionSplit: "Split eligible pension income",
      pensionSplitTitle: "Pension income splitting",
      pensionSplitPercent: "Share of eligible pension income (%)",
      pensionSplitFrom: "Pension split from",
      pensionSplitTo: "Pension split to",
      survivorTitle: "Survivor",
      survivorSpending: "Survivor spending (%)",
      cppSurvivor: "CPP/QPP survivor (%)",
      survivorPercent: "Survivor benefit (%)",
      birthDate: "Birth date",
      province: "Province of residence",
      lifJurisdiction: "LIF jurisdiction",
      liraUnlock: "LIRA unlock at conversion (%)",
      planStartAge: "Retirement age (plan start)",
      planEndAge: "Plan end age",
      rrspConversionAge: "RRSP conversion age",
      liraConversionAge: "LIRA conversion age",
      inflationRate: "Inflation rate (%)",
      desiredIncome: "Desired after-tax income",
      desiredIncomeUnit: "Income amount unit",
      horizon: "Projection length",
      horizonUnit: "Length unit",
      cppAt65: "CPP/QPP at 65",
      cppUnit: "CPP/QPP amount unit",
      cppStartAge: "CPP/QPP start age",
      cppDisabilityAmount: "CPP/QPP disability benefit (optional)",
      cppDisabilityUnit: "CPP/QPP disability amount unit",
      cppDisabilityStartAge: "CPP/QPP disability start age",
      oasAt65: "OAS at 65",
      oasUnit: "OAS amount unit",
      oasStartAge: "OAS start age",
      accountType: "Account type",
      accountName: "Account name",
      vehicle: "Vehicle or product (optional)",
      startBalance: "Starting balance",
      contributionAmount: "Contribution amount",
      contributionFrequency: "Contribution frequency",
      paymentFrequency: "Payment frequency",
      employeeContribution: "Your contribution amount",
      employerContribution: "Employer contribution amount",
      pensionableEarnings: "Pensionable earnings",
      salaryFrequency: "Pay frequency",
      contributionBasis: "Contribution basis",
      employeeContributionPercent: "Your contribution (%)",
      employerContributionPercent: "Employer contribution (%)",
      employerCapBasis: "Employer cap basis",
      employerAnnualCap: "Employer annual cap",
      employerAnnualCapPercent: "Employer annual cap (%)",
      dcConversion: "At retirement, convert to",
      startingContributionBasis: "Starting contribution basis",
      annualGrantAmount: "Annual grant",
      annualBondAmount: "Annual bond",
      annualReturn: "Annual return (%)",
      retirementAllocation: "Retirement allocation",
      retirementAllocationShare: "Share moved at drawdown (%)",
      retirementAllocationReturn: "Return after the switch (%)",
      retirementAllocationVehicle: "Vehicle after the switch (optional)",
      retirementAllocationBlend: (blended: string) =>
        `Blended return from drawdown: ${blended}.`,
      openedOn: "First FHSA opened (YYYY-MM)",
      tfsaRetirement: "This TFSA is earmarked for retirement",
      transferFrom: "Transfer from",
      transferTo: "Transfer to",
      homeProgram: "Program",
      repaymentMode: "Repayment",
      annualAmount: "Custom annual repayment",
      repaymentAccount: "Repayment account",
      debtStrategy: "Repayment strategy",
      topUpAmount: "Top-up amount",
      topUpFrequency: "Top-up frequency",
      loanRecycleFreedPayment:
        "Keep this payment in the debt payoff pool when the loan is paid off",
      rolloverEnabled:
        "Send the remaining payment to investments once debts are paid",
      rolloverTarget: "Rollover target",
      rolloverVehicle: "Rollover vehicle match",
      loanName: "Loan name",
      balance: "Balance",
      paymentMode: "Loan input",
      paymentAmount: "Payment amount",
      amortizationTerm: "Loan term",
      termUnit: "Term unit",
      loanRate: "Interest rate (%)",
      date: "Date",
      amount: "Amount",
      expenseLabel: "Label (optional)",
      applyTo: "Apply to",
      pensionName: "Pension name",
      pensionStartAge: "Start age",
      benefitAmount: "Pension benefit",
      pensionUnit: "Benefit amount unit",
      bridge: "Bridge to 65",
      indexingShare: "Indexing share of CPI (%)",
      supportName: "Program name",
      supportBenefitAmount: "Benefit amount",
      supportUnit: "Benefit amount unit",
      supportStartAge: "Start age",
      supportEndAge: "End age",
      supportIndexingShare: "Indexing share (%)",
      account: "Account",
    },
    hints: {
      planName:
        "Shown as the title on the results and saved plan. Leave blank for the generic title.",
      planTagline:
        "A short sentence under the title. Leave blank to omit the description instead of repeating the plan facts. Up to 160 characters.",
      addPartner:
        "Optional. Add a second person to model a couple; leave it out for an individual plan.",
      partnerOwnsAssets: (accounts: number, pensions: number) => {
        const parts = [
          accounts > 0
            ? `${accounts} ${accounts === 1 ? "account" : "accounts"}`
            : "",
          pensions > 0
            ? `${pensions} ${pensions === 1 ? "pension" : "pensions"}`
            : "",
        ].filter(Boolean);
        return `This partner owns ${parts.join(" and ")}. Reassign or remove them before removing the partner.`;
      },
      pensionSplit:
        "Only eligible pension income is split. Choose the direction and percentage; the model never optimises the split.",
      survivor:
        "The earlier plan end is treated as the first death; the later plan end sets the household horizon. Survivor spending applies to the lifestyle target; debt, HBP repayments, and one-off expenses keep their own rules.",
      survivorPercent:
        "Share of the lifetime pension paid to the survivor. The bridge stops at 65 or the first death.",
      planEndAge:
        "The earlier plan end is treated as the first death; the later plan end sets the household horizon.",
      birthDate:
        "YYYY-MM-DD. Drives age turns, drawdown start, and CRA minimums.",
      province: "Selects the tax rules.",
      lifJurisdiction:
        "Can be federal even when residence is provincial.",
      liraUnlock:
        "Capped by jurisdiction and conversion age; applies to LIRAs and locked DC balances.",
      planStartAge:
        "50–109. Once your age today reaches this value, drawdown starts January 1 of next year.",
      rrspConversion: "Age at which RRSPs are treated as RRIF income.",
      liraConversion: "Age at which LIRAs mature into LIF/RRSP treatment.",
      inflation:
        "Indexes brackets, benefits, targets, and the OAS threshold.",
      desiredIncome:
        "Today's dollars. Use 0 for no target; results show what the plan can sustain.",
      horizon:
        "Sets the accumulation window for a projection-only plan. Dated contributions and withdrawals outside it are not applied.",
      horizonNotUsed:
        "Not used for this plan. A drawdown plan runs from today to the drawdown start; the value is kept for a projection-only plan.",
      vehicle:
        "For display and debt-rollover matching; no tax meaning.",
      retirementAllocationShare:
        "The share of this account that moves at the owner's drawdown start: January of the retirement year, or the first modelled year if already retired. The mix is assumed rebalanced each year; the model tracks no separate sleeve balances.",
      retirementAllocationReturn:
        "Annual nominal return on the moved share. The remaining share keeps the account's annual return.",
      retirementAllocationVehicle:
        "Display label only. Free text; not a product recommendation.",
      contributor:
        "Same as owner for a personal RRSP. A different contributor marks a spousal RRSP: withdrawals are reported on the contributor's return when the contributor made a contribution in the withdrawal year or either of the two preceding years, up to those contributions. Split mixed own and spousal contributions into two accounts.",
      contributionAmount:
        "Entered per scheduled payment; the model adds the monthly equivalent until retirement.",
      employeeContribution:
        "Your own contribution amount, entered per scheduled payment.",
      employeeContributionPercent:
        "Percent of annual salary, spread evenly over twelve months.",
      employerContribution:
        "Paid by the employer at the same cadence as the employee amount. Included in the balance and portfolio cash flow; the extra-contribution solver leaves it fixed.",
      employerContributionPercent:
        "Percent of annual salary, before any annual employer cap.",
      pensionableEarnings:
        "Entered per pay frequency; the annual salary is used only for percentage contributions and a percentage cap.",
      cppMaximum: (annual: string, monthly: string) =>
        `2026 maximum: ${annual} a year (${monthly} a month). Most people receive less; replace this with your Service Canada or Retraite Québec estimate.`,
      oasMaximum: (annual: string, monthly: string) =>
        `2026 maximum: ${annual} a year (${monthly} a month) for 40 years of residence in Canada. Most people receive less; replace this with your Service Canada estimate.`,
      cppStartAge:
        "60–70. The model applies the early-start or deferral adjustment.",
      cppDisability:
        "Leave blank if you are not receiving CPP/QPP disability. It is taxable, indexed with the plan inflation rate, and stops at 65. CPP/QPP retirement then starts at 65.",
      cppDisabilityStartAge:
        "18–64. The benefit stops in the year you turn 65.",
      oasStartAge:
        "65–70. The model applies the deferral adjustment.",
      rdsp:
        "RDSP contributions stop after December of the year you turn 59, and LDAP withdrawals can begin at 60. Grants and bonds are added monthly through December of the year you turn 49. The app does not test eligibility or enforce grant and bond limits.",
      startingContributionBasis:
        "Part of the starting balance that came from your own after-tax contributions. Regular contributions add to this basis; growth, grants, and bonds do not. Withdrawals are split pro-rata between taxable and non-taxable amounts.",
      annualGrantAmount:
        "Optional annual grant (for example, the Canada Disability Savings Grant). You assert the amount; the app does not income-test or match it. It is spread monthly through December of the year you turn 49. The lifetime grant limit is $70,000.",
      annualBondAmount:
        "Optional annual bond (for example, the Canada Disability Savings Bond). You assert the amount; the app does not income-test it. It is spread monthly through December of the year you turn 49. The lifetime bond limit is $20,000.",
      supportName:
        "Free text, for example ODSP, AISH, or PWD. The app does not check program rules.",
      supportBenefit:
        "Province-neutral. Enter the amount received; the app does not test eligibility, income, or asset limits.",
      supportStartAge: "Age the support begins.",
      supportEndAge:
        "Age the support ends; must be later than the start age.",
      supportIndexingShare:
        "Share of CPI applied each year. 0% keeps the benefit flat; 100% indexes it fully.",
      annualEquivalent: (amount: string) => `= ${amount} a year.`,
      monthlyEquivalent: (amount: string) => `= ${amount} a month.`,
      roundedAnnual: (previous: string, current: string) =>
        `Rounded to cents: ${current} a year (was ${previous}).`,
      roundedMonthly: (previous: string, current: string) =>
        `Rounded to cents: ${current} a month (was ${previous}).`,
      contributionBasis:
        "Dollar amounts are entered per scheduled payment; percent uses the annual salary entered above for both shares.",
      employerCapBasis:
        "Choose whether the cap is an annual dollar limit or a percentage of annual salary.",
      employerAnnualCap:
        "Optional. Caps the employer share each calendar year. The employee share is not capped; blank means no cap. For a mid-year start, enter the cap remaining for that year.",
      employerAnnualCapPercent:
        "Optional. Caps the employer share at this percentage of annual salary each calendar year. Blank means no cap. For a mid-year start, enter the percentage that matches the remaining cap.",
      dcConversion:
        "LIF uses your LIF jurisdiction and LIRA unlock percentage. RRSP treats the balance as an unlocked RRSP until the RRSP conversion age.",
      tfsaRetirement:
        "Retirement intent is separate from the account's legal type.",
      topUpAmount: "Extra payment added to the debt pool.",
      paymentMode:
        "Choose whether you know the payment or the term. Switching solves for the other value so the plan stays the same.",
      amortizationTerm:
        "The payment is derived from the balance, rate, term, and payment frequency using monthly compounding.",
      derivedLoanPayment: (
        perPayment: string,
        monthlyEquivalent: string,
        annualTotal: string,
        payments: number,
      ) =>
        `Derived payment: ${perPayment} per payment; ${monthlyEquivalent} a month; ${annualTotal} a year (${payments} payments).`,
      paymentFrequency: (
        monthlyEquivalent: string,
        annualTotal: string,
        payments: number,
      ) =>
        `${payments} payments a year; ${monthlyEquivalent} a month; ${annualTotal} a year.`,
      contributionFrequency: (
        monthlyEquivalent: string,
        annualTotal: string,
        payments: number,
      ) =>
        `${payments} contributions a year; ${monthlyEquivalent} a month; ${annualTotal} a year.`,
      topUpFrequency: (
        monthlyEquivalent: string,
        annualTotal: string,
        payments: number,
      ) =>
        `${payments} top-ups a year; ${monthlyEquivalent} a month; ${annualTotal} a year.`,
      rolloverTarget:
        "An explicit target that matches no account allocates nothing.",
      rolloverVehicle: "Use “Any” to match any vehicle.",
      rolloverPayment:
        "Uses whatever is left of the monthly payment after the last debt.",
      date: "The model applies the amount in the selected month; the day is stored for reference.",
      expenseLabel: "Shown with the affected year in the results and print report.",
      eventAmount: "Positive adds; negative withdraws.",
      eventAccount: "Choose the account this amount belongs to.",
      openedOn:
        "Optional. Starts the 15-year FHSA participation period; the app does not calculate contribution room.",
      transfer:
        "Direct transfers only. FHSA to RRSP/RRIF and RRSP to FHSA are tax-free; the app does not check room.",
      homePurchase:
        "Assumes you meet the CRA conditions. The app does not check first-time-buyer status, prior participation, or limits.",
      repayment:
        "Minimum uses the remaining balance over the years left. Custom is a nominal annual amount; a shortfall above the minimum is taxable income.",
    },
    placeholders: {
      planName: "For example, My retirement plan",
      planTagline: "For example, Retire at 62 and keep the cottage",
      province: "Choose a province",
      jurisdiction: "Choose a jurisdiction",
      accountType: "Choose a type",
      dcConversion: "Choose a conversion",
      account: "Choose an account",
    },
    options: {
      avalanche: "Avalanche — highest rate first",
      snowball: "Snowball — smallest balance first",
      frequencyAnnual: "Annual",
      frequencyMonthly: "Monthly",
      frequencySemiMonthly: "Semi-monthly",
      frequencyBiWeekly: "Bi-weekly",
      frequencyWeekly: "Weekly",
      unitMonthly: "Per month",
      unitAnnual: "Per year",
      proportional: "Proportional — spread across accounts",
      allDebts: "All debts",
      years: "Years",
      months: "Months",
      hbp: "Home Buyers' Plan (RRSP)",
      fhsa: "FHSA qualifying withdrawal",
      dcLif: "LIF — locked",
      dcRrsp: "RRSP — unlocked",
      dollars: "Dollars",
      percentOfSalary: "Percent of salary",
      paymentModePayment: "Payment amount",
      paymentModeTerm: "Loan term",
      lockedRolloverTarget:
        "locked DC pension — cannot receive rollover",
      minimum: "Minimum required",
      custom: "Custom annual amount",
      none: "Repay nothing",
      sameAsSource: "Same as source account",
      sameAsOwner: "Same as owner",
    },
    buttons: {
      addPartner: "Add a partner",
      removePartner: "Remove partner",
      addAccount: "Add account",
      addLoan: "Add loan",
      addLumpSum: "Add lump sum",
      addPension: "Add pension",
      addProvincialSupport: "Add provincial disability support",
      addDebt: "Add debt",
      addDefinedBenefit: "Add defined-benefit pension",
      addExpense: "Add a retirement expense",
      addDatedAmount: "Add a dated amount",
      addHomePurchase: "Add a home purchase",
      addTransfer: "Add a transfer",
      removeAccount: (title: string) => `Remove account ${title}`,
      removeLoan: (title: string) => `Remove loan ${title}`,
      removeLumpSum: (index: number) => `Remove lump sum ${index}`,
      removePension: (title: string) => `Remove pension ${title}`,
      removeProvincialSupport: (index: number) =>
        `Remove provincial support ${index}`,
      removeExpense: (index: number) => `Remove expense ${index}`,
      removeDatedAmount: (index: number) => `Remove dated amount ${index}`,
      removeHomePurchase: (index: number) => `Remove home purchase ${index}`,
      removeTransfer: (index: number) => `Remove transfer ${index}`,
    },
    loans: "Loans",
    loanRecyclingNote:
      "Checked payments stay in the pool and follow the Avalanche/Snowball order. Uncheck to free this payment when the loan is paid off.",
    lumpSums: "Lump sums",
    homePurchases: "Home purchases",
    transfers: "Transfers",
    noLoans: "No loans added yet.",
    noLumpSums: "No lump sums added yet.",
    noHomePurchases: "No home purchases added yet.",
    noTransfers: "No transfers added yet.",
    emptyAccounts:
      "No accounts yet. Add an RRSP, TFSA, FHSA, RDSP, LIRA, LIF, DC pension, RRIF, or taxable account to start the projection.",
    accountLegalHint: "This is the account's legal identity, not a label.",
    accountTypeHints: {
      RRSP: "Registered retirement savings plan. A two-person plan can name a contributor for spousal attribution.",
      RRIF: "Registered retirement income fund. Regular contributions are not modelled.",
      LIRA: "Locked-in retirement account. Regular contributions are not modelled.",
      LIF: "Life income fund. Regular contributions are not modelled.",
      DC: "Defined contribution pension plan. Employee and employer contributions can be dollars or a salary percentage; an optional employer annual cap applies. The balance converts at retirement.",
      TFSA: "Tax-free savings account.",
      FHSA: "First Home Savings Account. Projection-only; transfer or withdraw before drawdown.",
      RDSP: "Registered Disability Savings Plan. Contributions are after tax; grants and bonds are user-asserted.",
      "Non-Registered": "Taxable account. Projection-only in v1.",
    },
    typeRequired: "Type required",
    dateRequired: "Date required",
    definedBenefit: "Defined benefit",
    federal: "Federal (FED)",
    modules: {
      label: "Add another part of your plan",
      title: "Add another part of your plan",
      copy: "Only the parts you add appear in the plan and results.",
      hint: "Add an account before adding a dated amount.",
    },
    unknownAccount: (id: string) => `Unknown account (${id})`,
    unknownLoan: (id: string) => `Unknown loan (${id})`,
    removeAccountTitle: "Remove this account?",
    removeLoanTitle: "Remove this loan?",
    removePartnerTitle: "Remove the partner?",
    removeAccountAction: "Remove account",
    removeLoanAction: "Remove loan",
    removePartnerAction: "Remove partner",
    removeAccountConfirm: (linked: string) =>
      `Removing this account also removes ${linked}. Continue?`,
    removeLoanConfirm: (targets: number) =>
      `Removing this loan clears ${targets} lump-sum ${
        targets === 1 ? "target" : "targets"
      }. Continue?`,
    removePartnerConfirm:
      "This removes the partner's birthdate, ages, LIF settings, and CPP/OAS from the plan.",
    linkedDated: (count: number) =>
      `${count} linked ${count === 1 ? "dated amount" : "dated amounts"}`,
    rolloverTarget: "the debt rollover target",
    joinAnd: " and ",
    accountPreview: {
      dc: (employee: string, employer: string) =>
        `Monthly contributions: ${employee} employee, ${employer} employer.`,
      dcPerPayment: (
        employee: string,
        employer: string,
        payments: number,
      ) =>
        `Per payment over ${payments} payments a year: ${employee} employee, ${employer} employer.`,
      dcCapReached: (month: string) =>
        `The employer cap is reached in ${month}.`,
      dcCapNotReached: "The employer cap is not reached this year.",
    },
    item: {
      account: (index: number) => `Account ${index}`,
      loan: (index: number) => `Loan ${index}`,
      lumpSum: (index: number) => `Lump sum ${index}`,
      pension: (index: number) => `Pension ${index}`,
      provincialSupport: (index: number) =>
        `Provincial support ${index}`,
      expense: (index: number) => `Retirement expense ${index}`,
      datedAmount: (index: number) => `Dated amount ${index}`,
      homePurchase: (index: number) => `Home purchase ${index}`,
      transfer: (index: number) => `Transfer ${index}`,
      partner: "Partner",
    },
  },
  gallery: {
    skipStart: "Skip to the start options",
    exportHint: "Start or continue a plan before downloading a file.",
    eyebrow: "Three Oceans",
    title: "Start with a plan, not a blank page.",
    lede:
      "Build a Canadian retirement and debt-payoff plan in your browser. Choose a sample to explore, continue a saved draft, or start from scratch. Nothing is uploaded.",
    startFromScratch: "Start from scratch",
    browseSamples: "Browse samples",
    sampleScenarios: "Sample scenarios",
    tryStartingPoint: "Try a starting point",
    samplesIntro:
      "These are synthetic examples. The couple sample uses two people; the rest are single-person. They show different mixes of registered savings, debt, pensions, and locked-in plans. A new plan starts with the 2026 CPP/QPP and OAS maximums; the samples use explicit amounts.",
    fromScratch: "From scratch",
    buildYourOwn: "Build your own plan",
    emptyIntro:
      "Start with an empty plan and add only the parts that apply to you. The form will ask for your birthdate and province before it can project anything.",
    startEmpty: "Start an empty plan",
    backToSamples: "Back to samples",
    preview: "Preview this sample",
    autosave: "Autosave",
    continueSaved: "Continue your saved plan",
    continuePlanning: "Continue planning",
    discardSaved: "Discard saved draft",
    savedInBrowser: (at: string) => `Saved in this browser ${at}`,
    savedPlan: (province: string, age: number, accounts: string) =>
      `${province} · plan to age ${age} · ${accounts}`,
    draftErrors: (count: number) =>
      `The saved draft has ${count} ${
        count === 1 ? "field" : "fields"
      } that still need attention.`,
    accounts: (count: number) =>
      `${count} ${count === 1 ? "account" : "accounts"}`,
    debts: (count: number) => `${count} ${count === 1 ? "debt" : "debts"}`,
    pensions: (count: number) =>
      `${count} DB ${count === 1 ? "pension" : "pensions"}`,
    homePurchases: (count: number) =>
      `${count} ${count === 1 ? "home purchase" : "home purchases"}`,
    noAccounts: "No accounts yet",
    debtPayoffFocus: "debt payoff focus",
    projectionOnly: "accumulation only",
    retirementAt: (age: number) => `retirement at ${age}`,
    topUp: (amount: string) => `${amount}/mo top-up`,
    birth: (month: string) => `${month} birth`,
  },
  footer: {
    disclaimer:
      "Educational modelling only. Not financial, tax, or legal advice.",
    readDisclaimer: "Read the full disclaimer",
    model: "What the model does",
    legalNav: "Legal",
    license: "License",
    notice: "Notice",
    thirdParty: "Third-party notices",
    source: "Source code",
    legalNote: "Legal pages are available in English only.",
    meta: (version: string, engine: string) =>
      `Three Oceans v${version} · engine ${engine} · © 2026 David Peacock and Melanie Burns · GPL-3.0-only`,
    printSource: (url: string) => `Source code: ${url}`,
  },
};

export type Messages = typeof en;
