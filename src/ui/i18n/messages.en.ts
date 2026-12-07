import { COLUMN_MESSAGES_EN } from "./columns";

export const en = {
  common: {
    age: (age: number) => `Age ${Math.round(age)}`,
    today: "today",
    notReached: "Not reached",
    yes: "Yes",
    no: "No",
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
    samples: "Samples",
    draftNeedsAttention: "Your draft needs attention",
    fixOutstanding: "Fix the outstanding fields",
    yourSavedPlan: "Your saved plan",
    autosavedBrowser: "Autosaved in this browser",
    sampleScenarios: "Sample scenarios",
    debtPayoff: "debt payoff",
    retirementAt: (age: number) => `retirement at ${age}`,
    browseAll: "Browse all samples",
    browseMeta: "Compare starting points and continue a saved draft",
    startNew: "Start a new plan",
    startNewMeta: "Begin with your own birthdate and province",
    backToResults: "Back to results",
    newPlan: "New plan",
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
  planStatus: {
    notAutosaved: "Not autosaved yet.",
    saving: "Saving in this browser…",
    autosaved: (at: string) => `Autosaved in this browser ${at}`,
    autosaveUnavailable: (message: string) =>
      `Autosave is unavailable: ${message}`,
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
      retirementAt: (age: number) => `retirement at ${age}`,
      planToAge: (age: number) => `plan to age ${age}`,
      accounts: (count: number) =>
        `${count} ${count === 1 ? "account" : "accounts"}`,
      loans: (count: number) => `${count} ${count === 1 ? "loan" : "loans"}`,
      pensions: (count: number) =>
        `${count} DB ${count === 1 ? "pension" : "pensions"}`,
      debtOnly: (
        province: string,
        loans: string,
        total: string,
        strategy: string,
      ) => `${province} · ${loans} · ${total} · ${strategy}.`,
      summary: (parts: readonly string[]) => `${parts.join(" · ")}.`,
    },
  },
  notices: {
    replaceConfirm:
      "Replace the current plan with this starting point? Download a copy first if you need it.",
    sampleCopiedTitle: "Sample copied into your plan",
    sampleCopied: (name: string) =>
      `You are now working with a copy of “${name}”. Edit the fields or download the JSON when ready.`,
    emptyStartedTitle: "Empty plan started",
    emptyStarted:
      "Start with your birthdate and province. Add accounts, debts, pensions, and events only if they apply.",
    discardConfirm:
      "Discard the saved draft? This removes it from this browser; a downloaded JSON file is not affected.",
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
  footer: {
    disclaimer:
      "Educational modelling only. Not financial, tax, or legal advice.",
    readDisclaimer: "Read the full disclaimer",
    model: "What the model does",
    legalNav: "Legal",
    license: "License",
    thirdParty: "Third-party notices",
    source: "Source code",
    meta: (version: string, engine: string) =>
      `Three Oceans v${version} · engine ${engine} · © 2026 David Peacock and Melanie Burns · GPL-3.0-only`,
    printSource: (url: string) => `Source code: ${url}`,
  },
};
