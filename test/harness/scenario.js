import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SCENARIO_DIR = path.resolve(HERE, "../fixtures/scenarios");

export function loadScenarioFixtures() {
  return fs
    .readdirSync(SCENARIO_DIR)
    .filter((fileName) => fileName.endsWith(".json"))
    .sort()
    .map((fileName) => {
      const file = path.join(SCENARIO_DIR, fileName);
      return JSON.parse(fs.readFileSync(file, "utf8"));
    });
}

export function hydrateSnapshot(fixture, to, spreadsheet) {
  const snapshot = JSON.parse(JSON.stringify(fixture.snapshot));
  const [year, month, day] = String(snapshot.cfg.birthDate).split("-").map(Number);
  snapshot.cfg.birthDate = to.makeSheetDate_(year, month, day, spreadsheet);
  return snapshot;
}

/**
 * Mirrors rebuildAllSheets after the snapshot is read: compute the debt model
 * once, then feed the same in-memory models to projection and drawdown.
 */
export function runScenario(runtime, snapshot) {
  const { to, spreadsheet, now } = runtime;

  if (!spreadsheet.getSheetByName("Setup")) {
    spreadsheet.insertSheet("Setup");
  }

  to.syncGeneratedTabs_(spreadsheet, to.activeModulesForSnapshot_(snapshot));

  const debtModel = to.computeDebtModel(snapshot, spreadsheet, now);
  const projection = to.buildProjectionData(snapshot, debtModel, debtModel.now);
  const inner = { skipEnsure: true, skipViewport: true, skipOrdering: true, skipFlush: true };

  to.buildDebtPayoffSheet(snapshot, inner, debtModel);
  to.renderProjectionSheet(spreadsheet, projection);
  to.buildDrawdownSchedule(snapshot, inner, debtModel, projection);

  return { debtModel, projection };
}

export function sheetGrid(spreadsheet, sheetName) {
  const sheet = spreadsheet.getSheetByName(sheetName);
  if (!sheet) return null;

  const lastRow = Math.max(1, sheet.getLastRow());
  const lastColumn = Math.max(1, sheet.getLastColumn());
  return sheet.getRange(1, 1, lastRow, lastColumn).getValues();
}

export function chartSummary(spreadsheet) {
  return spreadsheet.getSheets().flatMap((sheet) =>
    sheet.getCharts().map((chart) => ({
      sheet: sheet.getName(),
      type: chart.type,
      title: chart.options && chart.options.title ? chart.options.title : null,
      numHeaders: chart.numHeaders,
      ranges: chart.ranges.map((range) => range.getA1Notation()),
      options: chart.options || {},
      position: chart.position
    }))
  );
}

export function rolloverSummary(rolloverByYm) {
  const keys = Object.keys(rolloverByYm || {}).sort();
  const total = keys.reduce((sum, key) => sum + rolloverByYm[key], 0);
  return {
    count: keys.length,
    first: keys.length > 0 ? keys[0] : null,
    last: keys.length > 0 ? keys[keys.length - 1] : null,
    total: Number(total.toFixed(6))
  };
}

export function captureScenario(runtime, snapshot, result) {
  const { spreadsheet } = runtime;
  const { debtModel, projection } = result;

  return {
    snapshot,
    debt: {
      strategy: debtModel.strategy,
      monthlyTopUp: debtModel.monthlyTopUp,
      rolloverEnabled: debtModel.rolloverEnabled,
      rolloverAccount: debtModel.rolloverAccount,
      rolloverVehicle: debtModel.rolloverVehicle,
      totalMin: debtModel.totalMin,
      topUp: debtModel.topUp,
      effectiveBudget: debtModel.effectiveBudget,
      monthsToPayoff: debtModel.monthsToPayoff,
      payoffDateLabel: debtModel.payoffDateLabel,
      totalInterestPaid: debtModel.totalInterestPaid,
      interestSaved: debtModel.interestSaved,
      monthsSaved: debtModel.monthsSaved,
      freedMonthlyPool: debtModel.freedMonthlyPool,
      paidOffMonthIdx: debtModel.paidOffMonthIdx,
      hasAnyRollover: debtModel.hasAnyRollover,
      rolloverSummary: rolloverSummary(debtModel.rolloverByYm),
      loans: debtModel.sim.loans.map((loan) => ({
        name: loan.name,
        initialBalance: loan.initialBalance,
        totalInterestPaid: loan.totalInterestPaid
      })),
      simRows: debtModel.sim.rows,
      baseline: {
        monthsToPayoff: debtModel.baselineSim.monthsToPayoff,
        totalInterestPaid: debtModel.baselineSim.totalInterestPaid
      }
    },
    projection: {
      totalMonths: projection.totalMonths,
      totalCols: projection.totalCols,
      totBalCol: projection.totBalCol,
      chartContribCol: projection.chartContribCol,
      chartGrowthCol: projection.chartGrowthCol,
      row1Headers: projection.row1Headers,
      row2Headers: projection.row2Headers,
      months: projection.months.map((month) => ({
        label: month.label,
        combinedEndBal: month.combinedEndBal,
        combinedNetFlow: month.combinedNetFlow,
        combinedGrowth: month.combinedGrowth
      }))
    },
    projectionSheet: sheetGrid(spreadsheet, "Projection"),
    drawdownSheet: sheetGrid(spreadsheet, "Drawdown"),
    debtSheet: sheetGrid(spreadsheet, "Debt Payoff"),
    charts: chartSummary(spreadsheet)
  };
}

export function assertNoNonFinite(value, trail = "root") {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error(`Non-finite number at ${trail}: ${value}`);
    }
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((entry, index) => assertNoNonFinite(entry, `${trail}[${index}]`));
    return;
  }

  if (value && typeof value === "object" && !(value instanceof Date)) {
    Object.keys(value).forEach((key) => assertNoNonFinite(value[key], `${trail}.${key}`));
  }
}
