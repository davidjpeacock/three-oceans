/**
 * ============================================================================
 * Three Oceans — Canadian Retirement & Debt Wayfinder
 * File:    ConfigAndUtils.gs
 * Version: 0.8.0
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
 * ConfigAndUtils.gs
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

const PROVINCE_CODES = [
  "AB", "BC", "MB", "NB", "NL", "NS", "NT", "NU", "ON", "PE", "QC", "SK", "YT"
];

const LIF_JURISDICTION_OPTIONS = [
  "Same as Residence", "FED", "AB", "BC", "MB", "NB", "NL", "NS", "ON", "QC", "SK"
];

/**
 * 2026 Federal & Provincial/Territorial Tax Configuration
 * Brackets represent [upperThreshold, marginalRate] in 2026 CAD.
 */
const TAX_CONFIG_2026 = {
  FEDERAL: {
    bpaMax: 16452,
    bpaMin: 14829,
    bpaPhaseoutStart: 181440,
    bpaPhaseoutEnd: 258482,
    creditRate: 0.14,
    brackets: [
      [58523, 0.14],
      [117045, 0.205],
      [181440, 0.26],
      [258482, 0.29],
      [Infinity, 0.33]
    ]
  },
  PROVINCES: {
    AB: {
      name: "Alberta",
      bpa: 22769,
      creditRate: 0.08,
      brackets: [
        [61200, 0.08],
        [154259, 0.10],
        [185111, 0.12],
        [246813, 0.13],
        [370220, 0.14],
        [Infinity, 0.15]
      ]
    },
    BC: {
      name: "British Columbia",
      bpa: 13216,
      creditRate: 0.056,
      brackets: [
        [50363, 0.056],
        [100728, 0.077],
        [115648, 0.105],
        [140430, 0.1229],
        [190405, 0.147],
        [265545, 0.168],
        [Infinity, 0.205]
      ]
    },
    MB: {
      name: "Manitoba",
      bpa: 15780,
      creditRate: 0.108,
      brackets: [
        [47000, 0.108],
        [100000, 0.1275],
        [Infinity, 0.174]
      ]
    },
    NB: {
      name: "New Brunswick",
      bpa: 13664,
      creditRate: 0.094,
      brackets: [
        [52333, 0.094],
        [104666, 0.14],
        [193861, 0.16],
        [Infinity, 0.195]
      ]
    },
    NL: {
      name: "Newfoundland & Labrador",
      bpa: 13094,
      creditRate: 0.087,
      brackets: [
        [44678, 0.087],
        [89354, 0.145],
        [159528, 0.158],
        [223340, 0.178],
        [285319, 0.198],
        [570638, 0.208],
        [1141275, 0.213],
        [Infinity, 0.218]
      ]
    },
    NS: {
      name: "Nova Scotia",
      bpa: 11932,
      creditRate: 0.0879,
      brackets: [
        [30995, 0.0879],
        [61991, 0.1495],
        [97417, 0.1667],
        [157124, 0.175],
        [Infinity, 0.21]
      ]
    },
    NT: {
      name: "Northwest Territories",
      bpa: 18198,
      creditRate: 0.059,
      brackets: [
        [53003, 0.059],
        [106009, 0.086],
        [172346, 0.122],
        [Infinity, 0.1405]
      ]
    },
    NU: {
      name: "Nunavut",
      bpa: 19659,
      creditRate: 0.04,
      brackets: [
        [55801, 0.04],
        [111602, 0.07],
        [181439, 0.09],
        [Infinity, 0.115]
      ]
    },
    ON: {
      name: "Ontario",
      bpa: 12989,
      creditRate: 0.0505,
      brackets: [
        [53891, 0.0505],
        [107785, 0.0915],
        [150000, 0.1116],
        [220000, 0.1216],
        [Infinity, 0.1316]
      ],
      surtax: {
        tier1Threshold: 5818,
        tier1Rate: 0.20,
        tier2Threshold: 7446,
        tier2Rate: 0.36
      },
      hasHealthPremium: true
    },
    PE: {
      name: "Prince Edward Island",
      bpa: 15000,
      creditRate: 0.095,
      brackets: [
        [33928, 0.095],
        [65820, 0.1347],
        [106890, 0.166],
        [142520, 0.1762],
        [200000, 0.19],
        [Infinity, 0.20]
      ]
    },
    QC: {
      name: "Quebec",
      bpa: 18952,
      creditRate: 0.14,
      fedAbatementRate: 0.165,
      brackets: [
        [54345, 0.14],
        [108680, 0.19],
        [132245, 0.24],
        [Infinity, 0.2575]
      ]
    },
    SK: {
      name: "Saskatchewan",
      bpa: 20381,
      creditRate: 0.105,
      brackets: [
        [54532, 0.105],
        [155805, 0.125],
        [Infinity, 0.145]
      ]
    },
    YT: {
      name: "Yukon",
      bpa: 16452,
      creditRate: 0.064,
      brackets: [
        [58523, 0.064],
        [117045, 0.09],
        [181440, 0.109],
        [500000, 0.128],
        [Infinity, 0.15]
      ]
    }
  }
};

function makeSheetDate_(year, month1Based, day, ss) {
  const spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();
  const tz = spreadsheet ? spreadsheet.getSpreadsheetTimeZone() : Session.getScriptTimeZone();
  // Normalize month/day overflow (e.g. 2025-13-01 -> 2026-01-01, 2025-02-31 -> 2025-03-03)
  // before the strict parse: Utilities.parseDate rejects out-of-range fields instead of rolling over.
  const normalized = new Date(Date.UTC(year, month1Based - 1, day, 12));
  const y = normalized.getUTCFullYear();
  const m = normalized.getUTCMonth() + 1;
  const d = normalized.getUTCDate();
  const isoNoon = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")} 12:00:00`;
  return Utilities.parseDate(isoNoon, tz, "yyyy-MM-dd HH:mm:ss");
}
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
function parseLumpSumYearMonth_(rawVal, ss) {
  if (rawVal === undefined || rawVal === null || rawVal === "") return null;
  const spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();
  const tz = spreadsheet ? spreadsheet.getSpreadsheetTimeZone() : Session.getScriptTimeZone();

  if (rawVal instanceof Date && !isNaN(rawVal.getTime())) {
    const formatted = Utilities.formatDate(rawVal, tz, "yyyy-MM");
    const parts = formatted.split("-");
    const y = Number(parts[0]);
    const m = Number(parts[1]);
    if (y >= 2000 && y <= 2150 && m >= 1 && m <= 12) {
      return {
        year: y,
        month: m,
        ymStr: formatted,
        dateObj: makeSheetDate_(y, m, 1, spreadsheet)
      };
    }
    return null;
  }

  const str = String(rawVal).trim();
  if (!str) return null;

  const ymMatch = str.match(/^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?$/);
  if (ymMatch) {
    const y = Number(ymMatch[1]);
    const m = Number(ymMatch[2]);
    if (y >= 2000 && y <= 2150 && m >= 1 && m <= 12) {
      return {
        year: y,
        month: m,
        ymStr: `${y}-${String(m).padStart(2, "0")}`,
        dateObj: makeSheetDate_(y, m, 1, spreadsheet)
      };
    }
  }

  const myMatch = str.match(/^(\d{1,2})[-/](\d{4})$/);
  if (myMatch) {
    const m = Number(myMatch[1]);
    const y = Number(myMatch[2]);
    if (y >= 2000 && y <= 2150 && m >= 1 && m <= 12) {
      return {
        year: y,
        month: m,
        ymStr: `${y}-${String(m).padStart(2, "0")}`,
        dateObj: makeSheetDate_(y, m, 1, spreadsheet)
      };
    }
  }

  const fallback = new Date(str);
  if (!isNaN(fallback.getTime())) {
    const formatted = Utilities.formatDate(fallback, tz, "yyyy-MM");
    const parts = formatted.split("-");
    const y = Number(parts[0]);
    const m = Number(parts[1]);
    if (y >= 2000 && y <= 2150 && m >= 1 && m <= 12) {
      return {
        year: y,
        month: m,
        ymStr: formatted,
        dateObj: makeSheetDate_(y, m, 1, spreadsheet)
      };
    }
  }

  return null;
}
function parsePercentInput_(rawVal, defaultVal, maxDecimal) {
  const cap = (maxDecimal !== undefined) ? maxDecimal : 1.0;
  if (rawVal === undefined || rawVal === null || rawVal === "") return defaultVal;
  let num = (typeof rawVal === "string")
    ? Number(rawVal.replace("%", "").trim())
    : Number(rawVal);
  if (isNaN(num)) return defaultVal;
  if (num > cap && Math.abs(num) <= 100) num = num / 100;
  return (num >= -1 && num <= cap) ? num : defaultVal;
}
function parseCurrencyInput_(rawVal) {
  if (rawVal === undefined || rawVal === null || rawVal === "") return 0;
  if (typeof rawVal === "number") return isNaN(rawVal) ? 0 : rawVal;
  const cleaned = String(rawVal).replace(/[$,\s]/g, "");
  const num = Number(cleaned);
  return isNaN(num) ? 0 : num;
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
function parseLocalBirthDate_(rawVal, ss) {
  if (rawVal === undefined || rawVal === null || rawVal === "") return null;
  const spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();
  const tz = spreadsheet ? spreadsheet.getSpreadsheetTimeZone() : Session.getScriptTimeZone();

  if (rawVal instanceof Date && !isNaN(rawVal.getTime())) {
    const ymd = Utilities.formatDate(rawVal, tz, "yyyy-MM-dd");
    const [y, m, d] = ymd.split("-").map(Number);
    return makeSheetDate_(y, m, d, spreadsheet);
  }

  const str = String(rawVal || "").trim();
  if (!str) return null;

  const isoMatch = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) {
    return makeSheetDate_(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]), spreadsheet);
  }

  const usMatch = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (usMatch) {
    return makeSheetDate_(Number(usMatch[3]), Number(usMatch[1]), Number(usMatch[2]), spreadsheet);
  }

  const fallback = new Date(str);
  if (!isNaN(fallback.getTime())) {
    const ymd = Utilities.formatDate(fallback, tz, "yyyy-MM-dd");
    const [y, m, d] = ymd.split("-").map(Number);
    if (y >= 1920) {
      return makeSheetDate_(y, m, d, spreadsheet);
    }
  }
  return null;
}
