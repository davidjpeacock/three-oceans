/**
 * ============================================================================
 * Three Oceans — In-Spreadsheet Smoke Tests
 * ============================================================================
 * Test-only helper. Copy this file into a dedicated test spreadsheet together
 * with the production src/*.gs files, then run `runSelfTests` from the Apps
 * Script editor.
 *
 * This file is never part of the production release artifact.
 * ============================================================================
 */

const SELF_TEST_RESULTS_SHEET = "Test Results";
const SELF_TEST_CHART_COUNTS = {
  "Projection Charts": 2,
  "Drawdown Charts": 3,
  "Debt Charts": 2
};
const SELF_TEST_INVALID_VALUE = /^(#(ERROR!|REF!|VALUE!|DIV\/0!|N\/A|NUM!|NAME\?|NULL!|SPILL!|CALC!)|NaN|Infinity|-Infinity|undefined)$/;

const SELF_TEST_FULL_SCENARIO = {
  name: "full plan",
  accounts: [
    ["Personal RRSP", "VEQT", 250000, 500, 0.07],
    ["Personal TFSA", "VEQT", 80000, 300, 0.06],
    ["Locked-In LIRA", "VEQT", 120000, 0, 0.055]
  ],
  debts: [
    ["Credit Card", 8000, 200, 0.1999],
    ["Line of Credit", 15000, 300, 0.0845]
  ],
  pensions: []
};

const SELF_TEST_DEBT_ONLY_SCENARIO = {
  name: "debt only",
  accounts: [],
  debts: SELF_TEST_FULL_SCENARIO.debts,
  pensions: []
};

const SELF_TEST_RETIREMENT_SCENARIO = {
  name: "retirement only",
  accounts: SELF_TEST_FULL_SCENARIO.accounts,
  debts: [],
  pensions: []
};

const SELF_TEST_DB_ONLY_SCENARIO = {
  name: "DB pension only",
  accounts: [],
  debts: [],
  pensions: [
    ["DB Pension", 65, 20000, 0, 1]
  ]
};

const SELF_TEST_EMPTY_SCENARIO = {
  name: "empty plan",
  accounts: [],
  debts: [],
  pensions: []
};

function selfTestLog_(message) {
  Logger.log(`[Three Oceans smoke] ${new Date().toISOString()} ${message}`);
}

function runSelfTests() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const results = [];
  const failures = [];

  selfTestLog_(`Starting at ${new Date().toISOString()}`);

  try {
    const setup = ensureSetupSheet_(ss);

    selfTestRunScenario_(
      ss,
      setup,
      SELF_TEST_FULL_SCENARIO,
      { debt: true, projection: true, drawdown: true },
      results,
      failures
    );
    selfTestRunOnEditCleanup_(ss, setup, results, failures);
    selfTestRunScenario_(
      ss,
      setup,
      SELF_TEST_DEBT_ONLY_SCENARIO,
      { debt: true, projection: false, drawdown: false },
      results,
      failures
    );
    selfTestRunScenario_(
      ss,
      setup,
      SELF_TEST_RETIREMENT_SCENARIO,
      { debt: false, projection: true, drawdown: true },
      results,
      failures
    );
    selfTestRunScenario_(
      ss,
      setup,
      SELF_TEST_DB_ONLY_SCENARIO,
      { debt: false, projection: false, drawdown: true },
      results,
      failures
    );
    selfTestRunScenario_(
      ss,
      setup,
      SELF_TEST_EMPTY_SCENARIO,
      { debt: false, projection: false, drawdown: false },
      results,
      failures
    );
  } catch (error) {
    failures.push(`Harness error: ${error && error.message ? error.message : error}`);
  }

  selfTestWriteResults_(ss, results, failures);

  const summary = {
    ok: failures.length === 0,
    passed: results.filter((entry) => entry.ok).length,
    failed: results.filter((entry) => !entry.ok).length,
    failures
  };
  const json = JSON.stringify(summary, null, 2);
  selfTestLog_(`Completed: ${summary.passed} passed, ${summary.failed} failed`);
  selfTestLog_(json);
  return json;
}

function selfTestRunScenario_(ss, setup, scenario, expectedModules, results, failures) {
  const startFailureCount = failures.length;
  selfTestLog_(`RUN ${scenario.name}`);

  try {
    selfTestSeedScenario_(setup, scenario);
    rebuildAllSheets();
    selfTestAssertWorkbook_(ss, expectedModules, failures);
  } catch (error) {
    failures.push(`${scenario.name}: ${error && error.message ? error.message : error}`);
  }

  const scenarioFailures = failures.slice(startFailureCount);
  const ok = scenarioFailures.length === 0;
  results.push({
    scenario: scenario.name,
    ok,
    details: ok ? "Passed" : scenarioFailures.join("\n")
  });
  selfTestLog_(`${ok ? "PASS" : "FAIL"} ${scenario.name}`);
  if (!ok) selfTestLog_(scenarioFailures.join("\n"));
}

function selfTestRunOnEditCleanup_(ss, setup, results, failures) {
  const startFailureCount = failures.length;
  const scenarioName = "onEdit clears retirement tabs";
  selfTestLog_(`RUN ${scenarioName}`);

  try {
    setup.getRange(2, 1, 200, 5).clearContent();
    onEdit({ range: setup.getRange(2, 1, 200, 5) });
    selfTestAssertWorkbook_(
      ss,
      { debt: true, projection: false, drawdown: false },
      failures
    );
  } catch (error) {
    failures.push(`${scenarioName}: ${error && error.message ? error.message : error}`);
  }

  const scenarioFailures = failures.slice(startFailureCount);
  const ok = scenarioFailures.length === 0;
  results.push({
    scenario: scenarioName,
    ok,
    details: ok ? "Passed" : scenarioFailures.join("\n")
  });
  selfTestLog_(`${ok ? "PASS" : "FAIL"} ${scenarioName}`);
  if (!ok) selfTestLog_(scenarioFailures.join("\n"));
}

function selfTestSeedScenario_(setup, scenario) {
  const center = formatCenterSettingsAndLumps_(setup);
  const debt = formatDebtsSection_(setup);

  setup.getRange(2, 1, 200, 5).clearContent();
  setup.getRange(2, 11, Math.max(1, debt.settingsHeaderRow - 2), 4).clearContent();
  setup.getRange(2, 16, 200, 5).clearContent();

  setup.getRange("H2").setValue(20);
  setup.getRange("H3").setValue("Years");

  const lumpRows = Math.max(1, center.lumpEndRow - center.lumpStartRow + 1);
  setup.getRange(center.lumpStartRow, 7, lumpRows, 3).clearContent();

  const drawdownValues = [
    "ON",
    "Same as Residence",
    "1970-06-15",
    65,
    70,
    71,
    71,
    0.50,
    50000,
    12000,
    65,
    8000,
    65,
    0.02
  ];
  setup
    .getRange(center.drawdownStartRow, 8, drawdownValues.length, 1)
    .setValues(drawdownValues.map((value) => [value]));

  scenario.accounts.forEach((account, index) => {
    setup.getRange(2 + index, 1, 1, 5).setValues([account]);
  });

  scenario.debts.forEach((loan, index) => {
    setup.getRange(2 + index, 11, 1, 4).setValues([loan]);
  });

  const debtSettings = ["Avalanche", 300, "On", "Proportional", "Any"];
  setup
    .getRange(debt.settingsHeaderRow + 1, 12, debtSettings.length, 1)
    .setValues(debtSettings.map((value) => [value]));

  const debtLumpRows = Math.max(1, debt.lumpEndRow - debt.lumpStartRow + 1);
  setup.getRange(debt.lumpStartRow, 11, debtLumpRows, 3).clearContent();

  scenario.pensions.forEach((pension, index) => {
    setup.getRange(2 + index, 16, 1, 5).setValues([pension]);
  });
}

function selfTestAssertWorkbook_(ss, expectedModules, failures) {
  const setup = ss.getSheetByName("Setup");
  const snapshot = readSetupSnapshot_(setup);
  const actualModules = activeModulesForSnapshot_(snapshot);

  selfTestAssert_(
    JSON.stringify(actualModules) === JSON.stringify(expectedModules),
    `module activation: expected ${JSON.stringify(expectedModules)}, got ${JSON.stringify(actualModules)}`,
    failures
  );

  const expectedTabs = selfTestExpectedTabs_(expectedModules);
  const actualTabs = TAB_ORDER.filter((name) => ss.getSheetByName(name));

  selfTestAssert_(
    JSON.stringify(actualTabs) === JSON.stringify(expectedTabs),
    `tabs: expected ${JSON.stringify(expectedTabs)}, got ${JSON.stringify(actualTabs)}`,
    failures
  );

  Object.keys(SELF_TEST_CHART_COUNTS).forEach((name) => {
    const sheet = ss.getSheetByName(name);
    if (!sheet) return;
    const expected = SELF_TEST_CHART_COUNTS[name];
    const actual = sheet.getCharts().length;
    selfTestAssert_(
      actual === expected,
      `${name}: expected ${expected} charts, got ${actual}`,
      failures
    );
  });

  selfTestAssertFrozenPanes_(ss, failures);

  actualTabs.forEach((name) => {
    selfTestAssertNoInvalidValues_(ss.getSheetByName(name), failures);
  });
}

function selfTestExpectedTabs_(modules) {
  const active = new Set(["Setup"]);
  if (modules.debt) {
    active.add("Debt Payoff");
    active.add("Debt Charts");
  }
  if (modules.projection) {
    active.add("Projection");
    active.add("Projection Charts");
  }
  if (modules.drawdown) {
    active.add("Drawdown");
    active.add("Drawdown Charts");
  }
  return TAB_ORDER.filter((name) => active.has(name));
}

function selfTestAssertFrozenPanes_(ss, failures) {
  const panes = {
    Projection: { rows: 2, columns: 1 },
    Drawdown: { rows: 4, columns: 2 },
    "Debt Payoff": { rows: 4, columns: 1 }
  };

  Object.keys(panes).forEach((name) => {
    const sheet = ss.getSheetByName(name);
    if (!sheet) return;
    const expected = panes[name];
    selfTestAssert_(
      sheet.getFrozenRows() === expected.rows &&
        sheet.getFrozenColumns() === expected.columns,
      `${name}: expected frozen panes ${expected.rows}/${expected.columns}, got ` +
        `${sheet.getFrozenRows()}/${sheet.getFrozenColumns()}`,
      failures
    );
  });
}

function selfTestAssertNoInvalidValues_(sheet, failures) {
  if (!sheet) return;
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();
  if (lastRow < 1 || lastColumn < 1) return;

  const values = sheet.getRange(1, 1, lastRow, lastColumn).getValues();
  values.forEach((row, rowIndex) => {
    row.forEach((value, columnIndex) => {
      if (typeof value === "number" && !isFinite(value)) {
        failures.push(
          `${sheet.getName()}!${rowIndex + 1}:${columnIndex + 1} contains a non-finite number`
        );
        return;
      }
      if (typeof value === "string" && SELF_TEST_INVALID_VALUE.test(value.trim())) {
        failures.push(
          `${sheet.getName()}!${rowIndex + 1}:${columnIndex + 1} contains "${value}"`
        );
      }
    });
  });
}

function selfTestAssert_(condition, message, failures) {
  if (!condition) failures.push(message);
}

function selfTestWriteResults_(ss, results, failures) {
  let sheet = ss.getSheetByName(SELF_TEST_RESULTS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(SELF_TEST_RESULTS_SHEET);
  } else {
    sheet.clear();
  }

  const rows = [["Scenario", "Status", "Details"]];
  results.forEach((result) => {
    rows.push([result.scenario, result.ok ? "PASS" : "FAIL", result.details]);
  });
  if (failures.length > 0) {
    rows.push(["Harness", "FAIL", failures.join("\n")]);
  }

  sheet.getRange(1, 1, rows.length, 3).setValues(rows);
  sheet.getRange(1, 1, 1, 3).setFontWeight("bold").setBackground("#EDF2F7");
  sheet.setFrozenRows(1);
  sheet.autoResizeColumns(1, 3);
  SpreadsheetApp.flush();
}
