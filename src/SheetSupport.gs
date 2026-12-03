/**
 * ============================================================================
 * Three Oceans — Canadian Retirement & Debt Wayfinder
 * File:    SheetSupport.gs
 * Version: 0.8.2
 * License: GNU General Public License v3.0 (GPL-3.0)
 * ============================================================================
 * Copyright (C) 2026 David Peacock <david.j.peacock@gmail.com>,
 *                    Melanie Burns <mel.burns42@gmail.com>
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details (LICENSE).
 *
 * DISCLAIMER: This tool is provided for educational, informational, and
 * personal modeling purposes only and does not constitute financial, tax,
 * legal, or investment advice. See DISCLAIMER.md for full terms.
 * ============================================================================
 */
/**
 * ============================================================================
 * Three Oceans — Canadian Retirement & Debt Wayfinder
 * ============================================================================
 * Architecture:
 * - 'Setup' is the sole maintained tab (auto-created & self-healing):
 *     * Cols A:E  -> Investment Accounts (unlimited rows)
 *     * Col F     -> Spacer
 *     * Cols G:I  -> Projection Settings (G1:H3) -> Dynamic Lump Sum
 *                    Contributions / Withdrawals Schedule (Cols G:I, right-bordered) ->
 *                    Dynamic Drawdown Settings (Cols G:H)
 *     * Col J     -> Spacer
 *     * Cols K:N  -> Debts Table (unlimited rows) + Dynamic Debt Settings &
 *                    Unlimited Multi-Lump-Sum Schedule (Cols K:M) below it
 *     * Col O     -> Spacer
 *     * Cols P:T  -> Defined Benefit Pensions Table (unlimited rows, blank by default)
 *     * Visual rule across all 'Setup' tables: Left column = yellow & bold,
 *       right column(s) = white & normal weight.
 * - Tab order is automatically enforced without hijacking the user's active tab/cell:
 *     Setup -> Projection -> Projection Charts -> Drawdown ->
 *     Drawdown Charts -> Debt Payoff -> Debt Charts
 * ============================================================================
 */

const TAB_ORDER = [
  "Setup",
  "Projection",
  "Projection Charts",
  "Drawdown",
  "Drawdown Charts",
  "Debt Payoff",
  "Debt Charts"
];

const LEGACY_CHART_TABS = [
  "Projection Chart",
  "Drawdown Chart",
  "Debt Chart"
];

const MODULE_TABS = {
  debt: ["Debt Payoff", "Debt Charts"],
  projection: ["Projection", "Projection Charts"],
  drawdown: ["Drawdown", "Drawdown Charts"]
};

function captureViewport_(ss) {
  const spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();
  try {
    const activeSheet = spreadsheet.getActiveSheet();
    const activeRange = activeSheet ? activeSheet.getActiveRange() : null;
    return {
      sheetName: activeSheet ? activeSheet.getName() : null,
      rangeA1: activeRange ? activeRange.getA1Notation() : null
    };
  } catch (err) {
    return { sheetName: null, rangeA1: null };
  }
}

function restoreViewport_(ss, viewport) {
  if (!viewport || !viewport.sheetName) return;
  const spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();
  try {
    const targetSheet = spreadsheet.getSheetByName(viewport.sheetName);
    if (!targetSheet) {
      const setupSheet = spreadsheet.getSheetByName("Setup");
      const activeSheet = spreadsheet.getActiveSheet();
      if (setupSheet && (!activeSheet || activeSheet.getName() !== "Setup")) {
        spreadsheet.setActiveSheet(setupSheet);
      }
      return;
    }
    if (spreadsheet.getActiveSheet().getName() !== viewport.sheetName) {
      spreadsheet.setActiveSheet(targetSheet);
    }
    if (viewport.rangeA1) {
      targetSheet.setActiveRange(targetSheet.getRange(viewport.rangeA1));
    }
  } catch (err) {
  }
}

function removeLegacyChartTabs_(ss) {
  const spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();
  LEGACY_CHART_TABS.forEach((legacyName) => {
    const oldSheet = spreadsheet.getSheetByName(legacyName);
    if (oldSheet && spreadsheet.getSheets().length > 1) {
      spreadsheet.deleteSheet(oldSheet);
    }
  });
}

function enforceSheetOrder_(ss) {
  const spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();
  removeLegacyChartTabs_(spreadsheet);
  const viewport = captureViewport_(spreadsheet);
  let targetPos = 1;
  let movedAny = false;

  TAB_ORDER.forEach((tabName) => {
    const sh = spreadsheet.getSheetByName(tabName);
    if (sh) {
      if (sh.getIndex() !== targetPos) {
        spreadsheet.setActiveSheet(sh);
        spreadsheet.moveActiveSheet(targetPos);
        movedAny = true;
      }
      targetPos++;
    }
  });

  if (movedAny) {
    restoreViewport_(spreadsheet, viewport);
  }
}

function syncGeneratedTabs_(ss, modules) {
  if (!modules) return;
  const spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();

  Object.keys(MODULE_TABS).forEach((moduleName) => {
    if (modules[moduleName]) return;
    MODULE_TABS[moduleName].forEach((tabName) => {
      const sheet = spreadsheet.getSheetByName(tabName);
      if (sheet && spreadsheet.getSheets().length > 1) {
        spreadsheet.deleteSheet(sheet);
      }
    });
  });
}

function resizeSetupColumns_(setupSheet) {
  if (!setupSheet) return;
  SpreadsheetApp.flush();
  setupSheet.autoResizeColumns(1, 20);
  const spacerCols = new Set([6, 10, 15]);
  for (let c = 1; c <= 20; c++) {
    if (spacerCols.has(c)) {
      setupSheet.setColumnWidth(c, 28);
    } else {
      setupSheet.setColumnWidth(c, setupSheet.getColumnWidth(c) + 14);
    }
  }
}

function applySettingsBoxBorders_(sheet, headerRow, lastRow, startCol) {
  const col = startCol || 7;
  const borderColor = "#455A64";
  const thick = SpreadsheetApp.BorderStyle.SOLID_THICK;

  sheet.getRange(headerRow, col, lastRow - headerRow + 1, 2)
    .setBorder(true, true, true, true, false, false, borderColor, thick);
  sheet.getRange(headerRow, col, 1, 2)
    .setBorder(true, true, true, true, false, false, borderColor, thick);
}

function applyTableGroupBorders_(sheet, topRow, subHeaderRow, lastRow, groupEndCols) {
  const borderColor = "#455A64";
  const thick = SpreadsheetApp.BorderStyle.SOLID_THICK;
  const totalCols = groupEndCols[groupEndCols.length - 1];
  const numRows = lastRow - topRow + 1;

  sheet.getRange(topRow, 1, numRows, totalCols)
    .setBorder(true, true, true, true, false, false, borderColor, thick);

  sheet.getRange(subHeaderRow, 1, 1, totalCols)
    .setBorder(false, true, true, true, false, false, borderColor, thick);

  groupEndCols.forEach((endCol) => {
    if (lastRow > subHeaderRow) {
      sheet.getRange(subHeaderRow + 1, endCol, lastRow - subHeaderRow, 1)
        .setBorder(false, false, false, true, false, false, borderColor, thick);
    }
    sheet.getRange(topRow, endCol)
      .setBorder(true, false, false, true, false, false, borderColor, thick);
    sheet.getRange(subHeaderRow, endCol)
      .setBorder(false, false, true, true, false, false, borderColor, thick);
    sheet.getRange(lastRow, endCol)
      .setBorder(false, false, true, true, false, false, borderColor, thick);
  });

  const colAHasRightDivider = groupEndCols.includes(1);
  sheet.getRange(topRow, 1).setBorder(true, true, false, colAHasRightDivider, false, false, borderColor, thick);
  sheet.getRange(subHeaderRow, 1).setBorder(false, true, true, colAHasRightDivider, false, false, borderColor, thick);
  sheet.getRange(lastRow, 1).setBorder(false, true, true, colAHasRightDivider, false, false, borderColor, thick);
}
