import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import { createGasGlobals, FakeSpreadsheet } from "./fake-sheets.js";
import { DEFAULT_NOW_MS, DEFAULT_TIME_ZONE, makeFakeDate } from "./time.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.resolve(HERE, "../../src");

// Apps Script concatenates all files into one global scope. Keep this order
// stable so the VM bundle mirrors a real clasp push.
const FILE_ORDER = [
  "Main.gs",
  "AppConfig.gs",
  "SheetSupport.gs",
  "SetupSheet.gs",
  "ProjectionEngine.gs",
  "RetirementDrawdown.gs",
  "DebtPayoff.gs"
];

// Top-level `const` bindings are lexical, not properties of the context, so the
// bundle ends with an explicit export object. Functions are already globals.
const EXPORTS = [
  "TAB_ORDER",
  "LEGACY_CHART_TABS",
  "MODULE_TABS",
  "PROVINCE_CODES",
  "LIF_JURISDICTION_OPTIONS",
  "getLiraUnlockCapByJurisdiction_",
  "TAX_CONFIG_2026",
  "makeSheetDate_",
  "captureViewport_",
  "restoreViewport_",
  "removeLegacyChartTabs_",
  "enforceSheetOrder_",
  "syncGeneratedTabs_",
  "resizeSetupColumns_",
  "parseLumpSumYearMonth_",
  "parsePercentInput_",
  "parseCurrencyInput_",
  "applySettingsBoxBorders_",
  "applyTableGroupBorders_",
  "parseLocalBirthDate_",
  "isAccountRowReady_",
  "isAccountLumpRowReady_",
  "isDebtRowReady_",
  "isLumpSumRowReady_",
  "isPensionRowReady_",
  "ensureSetupSheet_",
  "extractAndClearLegacyAccountLumps_",
  "formatAccountsTable_",
  "readCenterSettingsAndLumps_",
  "renderCenterSettingsAndLumps_",
  "formatCenterSettingsAndLumps_",
  "formatPensionsTable_",
  "evaluateRolloverMatch_",
  "readDebtsSection_",
  "renderDebtsSection_",
  "formatDebtsSection_",
  "parseSetupConfig_",
  "readSetupSnapshot_",
  "readSetupConfig_",
  "readAccountsAndLumpSums_",
  "readDefinedBenefitPensions_",
  "getDebtRolloverByYm_",
  "allocateDebtRollover_",
  "firstDrawdownYear_",
  "inflationFactorForYear_",
  "sampleRollover_",
  "assignProjectionLayout_",
  "onOpen",
  "rebuildAllSheets",
  "rebuildOrchestrated_",
  "activeModulesForSnapshot_",
  "initializeSetupOnly",
  "onEdit",
  "accountTaxCategory_",
  "simulateDebtPayoff_",
  "buildDebtPayoffSheet",
  "buildDebtCharts_",
  "computeDebtModel",
  "buildProjectionSheet",
  "renderProjectionSheet",
  "buildProjectionData",
  "applyBrackets_",
  "calculateOntarioHealthPremium_",
  "computeCanadianTaxAndClawback_",
  "getLifMaxRateByJurisdiction_",
  "solveGrossNeededForNet_",
  "getCraMinimumRate_",
  "buildDrawdownData",
  "renderDrawdownSheet",
  "buildDrawdownSheet",
  "buildDrawdownCharts_"
];

const SHIM = `
  Number.prototype.toLocaleString = function toLocaleString() {
    var text = String(this);
    var parts = text.split(".");
    var integer = parts[0];
    var sign = integer.charAt(0) === "-" ? "-" : "";
    if (sign) integer = integer.slice(1);
    var grouped = integer.replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",");
    return sign + grouped + (parts.length > 1 ? "." + parts[1] : "");
  };

  String.prototype.localeCompare = function localeCompare(other) {
    var left = String(this);
    var right = String(other);
    return left < right ? -1 : left > right ? 1 : 0;
  };
`;

function assertSourceFilesCovered() {
  const sourceFiles = fs
    .readdirSync(SRC_DIR)
    .filter((fileName) => fileName.endsWith(".gs"))
    .sort();
  const knownFiles = new Set(FILE_ORDER);
  const missing = sourceFiles.filter((fileName) => !knownFiles.has(fileName));

  if (missing.length > 0) {
    throw new Error(
      `Add these source files to FILE_ORDER in test/harness/load-gas.js: ${missing.join(", ")}`
    );
  }
}

export function createRuntime({
  spreadsheet,
  nowMs = DEFAULT_NOW_MS,
  timeZone = DEFAULT_TIME_ZONE
} = {}) {
  process.env.TZ = timeZone;
  assertSourceFilesCovered();

  const activeSpreadsheet = spreadsheet || new FakeSpreadsheet(timeZone);

  const sandbox = {
    console,
    ...createGasGlobals({ spreadsheet: activeSpreadsheet, timeZone }),
    Date: makeFakeDate(nowMs)
  };

  const context = vm.createContext(sandbox);
  vm.runInContext(SHIM, context, { filename: "gas-shim.js" });

  const bundle = FILE_ORDER
    .map((fileName) => fs.readFileSync(path.join(SRC_DIR, fileName), "utf8"))
    .join("\n\n");

  const epilogue = `\nglobalThis.__THREE_OCEANS__ = { ${EXPORTS.join(", ")} };\n`;
  const script = new vm.Script(bundle + epilogue, { filename: "three-oceans.bundle.gs" });
  script.runInContext(context);

  if (!sandbox.__THREE_OCEANS__) {
    throw new Error("Three Oceans bundle did not export its API.");
  }

  return {
    context,
    spreadsheet: activeSpreadsheet,
    to: sandbox.__THREE_OCEANS__,
    now: new Date(nowMs)
  };
}
