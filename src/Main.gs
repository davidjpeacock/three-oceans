/**
 * ============================================================================
 * Three Oceans — Canadian Retirement & Debt Wayfinder
 * File:    Main.gs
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

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("Three Oceans")
    .addItem("Rebuild All Sheets & Charts", "rebuildAllSheets")
    .addSeparator()
    .addItem("Initialize / Verify Setup Tab", "initializeSetupOnly")
    .addToUi();
}

function rebuildAllSheets() {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const viewport = captureViewport_(ss);
  // Tier 1: inner builders must not re-ensure Setup, re-order tabs, flush, or touch viewport.
  const inner = { skipEnsure: true, skipViewport: true, skipOrdering: true, skipFlush: true };
  try {
    const setupSheet = ensureSetupSheet_(ss);   // format 'Setup' exactly once
    const snapshot = readSetupSnapshot_(setupSheet); // read-only snapshot; nothing mutates Setup downstream
    syncGeneratedTabs_(ss, activeModulesForSnapshot_(snapshot));
    const debtModel = computeDebtModel(snapshot, ss);     // Tier 2 Step B: compute debt + rollover once
    buildDebtPayoffSheet(snapshot, inner, debtModel);
    const projection = buildProjectionSheet(snapshot, inner, debtModel); // render Projection, return in-memory model
    buildDrawdownSchedule(snapshot, inner, debtModel, projection);       // consume same projection; no sheet read-back
    enforceSheetOrder_(ss);                           // single tab reorder (also clears legacy chart tabs)
    SpreadsheetApp.flush();                           // single render pass
  } finally {
    try { restoreViewport_(ss, viewport); } catch (err) {} // single restore; always runs
    lock.releaseLock();
  }
}

/**
 * Tier 2 Step E: single-pass orchestration for edits.
 * Captures/restores the viewport once, suppresses per-builder ensure/order/flush,
 * and performs exactly one enforceSheetOrder_ + flush. The caller must already
 * have formatted Setup (onEdit does this per edited section).
 */
function rebuildOrchestrated_(ss, snapshot, options) {
  const o = options || {};
  const needDebt = o.debt !== false;
  const needProjection = o.projection !== false;
  const needDrawdown = o.drawdown !== false;

  const viewport = captureViewport_(ss);
  const inner = { skipEnsure: true, skipViewport: true, skipOrdering: true, skipFlush: true };
  try {
    syncGeneratedTabs_(ss, activeModulesForSnapshot_(snapshot));
    const debtModel = computeDebtModel(snapshot, ss);
    if (needDebt) buildDebtPayoffSheet(snapshot, inner, debtModel);
    let projection = null;
    if (needProjection) projection = buildProjectionSheet(snapshot, inner, debtModel);
    if (needDrawdown) buildDrawdownSchedule(snapshot, inner, debtModel, projection);
    enforceSheetOrder_(ss);
    SpreadsheetApp.flush();
  } finally {
    try { restoreViewport_(ss, viewport); } catch (err) {}
  }
}

function activeModulesForSnapshot_(snapshot) {
  if (!snapshot) return null;

  const accounts = snapshot.accounts || [];
  const dbPensions = snapshot.dbPensions || [];
  const rawLoans = snapshot.rawLoans || [];

  return {
    debt: rawLoans.length > 0,
    projection: accounts.length > 0,
    drawdown: dbPensions.length > 0 || accounts.some((account) => accountTaxCategory_(account) !== null)
  };
}

function initializeSetupOnly() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const viewport = captureViewport_(ss);
  ensureSetupSheet_(ss);
  enforceSheetOrder_(ss);
  restoreViewport_(ss, viewport);
}

function onEdit(e) {
  if (!e || !e.range) return;

  const sheet = e.range.getSheet();
  if (sheet.getName() !== "Setup") return;

  const startRow = e.range.getRow();
  const endRow = e.range.getLastRow();
  const startCol = e.range.getColumn();
  const endCol = e.range.getLastColumn();

  const editedAccountData = (endRow >= 2) && (startCol <= 5 && endCol >= 1);
  const editedCenterColumn = (endRow >= 2) && (startCol <= 9 && endCol >= 7);
  const editedDebtSection = (endRow >= 2) && (startCol <= 14 && endCol >= 11);
  const editedPensionSection = (endRow >= 2) && (startCol <= 20 && endCol >= 16);

  if (!editedAccountData && !editedCenterColumn && !editedDebtSection && !editedPensionSection) {
    return;
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);

  const ss = sheet.getParent();

  try {
    if (
      String(sheet.getRange("A1").getValue()).trim() !== "Account Name" ||
      String(sheet.getRange("G1").getValue()).trim() !== "Projection Settings" ||
      String(sheet.getRange("K1").getValue()).trim() !== "Debt Name" ||
      String(sheet.getRange("P1").getValue()).trim() !== "Pension Name"
    ) {
      ensureSetupSheet_(ss);
    }

    if (editedAccountData) {
      formatAccountsTable_(sheet);
      const centerLayout = formatCenterSettingsAndLumps_(sheet);
      const debtLayout = formatDebtsSection_(sheet);
      resizeSetupColumns_(sheet);

      let allEditedRowsReady = true;
      for (let r = Math.max(2, startRow); r <= endRow; r++) {
        if (!isAccountRowReady_(sheet, r)) {
          allEditedRowsReady = false;
          break;
        }
      }
      if (allEditedRowsReady) {
        const snapshot = readSetupSnapshot_(sheet, centerLayout, debtLayout);
        rebuildOrchestrated_(ss, snapshot);
      }
    } else if (editedCenterColumn) {
      const centerLayout = formatCenterSettingsAndLumps_(sheet);
      resizeSetupColumns_(sheet);

      const editedProj = (startRow <= 3 && endRow >= 2);
      const editedLump = (endRow >= centerLayout.lumpStartRow && startRow <= centerLayout.lumpEndRow);
      const editedDrawdown = (endRow >= centerLayout.drawdownStartRow);

      let shouldRebuildProj = false;
      let shouldRebuildDrawdown = false;

      if (editedProj) {
        shouldRebuildProj = true;
        shouldRebuildDrawdown = true;
      }

      if (editedLump) {
        let allLumpsReady = true;
        for (let r = Math.max(centerLayout.lumpStartRow, startRow); r <= Math.min(centerLayout.lumpEndRow, endRow); r++) {
          if (!isAccountLumpRowReady_(sheet, r)) {
            allLumpsReady = false;
            break;
          }
        }
        if (allLumpsReady) {
          shouldRebuildProj = true;
          shouldRebuildDrawdown = true;
        }
      }

      if (editedDrawdown) {
        shouldRebuildDrawdown = true;
      }

      if (shouldRebuildProj || shouldRebuildDrawdown) {
        const snapshot = readSetupSnapshot_(sheet, centerLayout);
        rebuildOrchestrated_(ss, snapshot, {
          debt: false,
          projection: shouldRebuildProj,
          drawdown: shouldRebuildDrawdown
        });
      }
    } else if (editedDebtSection) {
      // Detect if Rollover Account cell was specifically edited so vehicle auto-syncs cleanly
      let editedRolloverField = null;
      if (startRow === endRow && startCol <= 12 && endCol >= 12) {
        const labelAtRow = String(sheet.getRange(startRow, 11).getValue() || "").trim().toLowerCase();
        if (labelAtRow === "rollover account:") {
          editedRolloverField = "account";
        } else if (labelAtRow === "rollover vehicle:") {
          editedRolloverField = "vehicle";
        }
      }

      const debtLayout = formatDebtsSection_(sheet, editedRolloverField);
      resizeSetupColumns_(sheet);

      let shouldRebuildDebt = true;

      for (let r = Math.max(2, startRow); r <= endRow; r++) {
        if (r <= debtLayout.lastDebtRow) {
          if (!isDebtRowReady_(sheet, r)) {
            shouldRebuildDebt = false;
            break;
          }
        } else if (r >= debtLayout.lumpStartRow && r <= debtLayout.lumpEndRow) {
          if (!isLumpSumRowReady_(sheet, r)) {
            shouldRebuildDebt = false;
            break;
          }
        }
      }

      if (shouldRebuildDebt) {
        const snapshot = readSetupSnapshot_(sheet, null, debtLayout);
        rebuildOrchestrated_(ss, snapshot);
      }
    } else if (editedPensionSection) {
      formatPensionsTable_(sheet);
      resizeSetupColumns_(sheet);

      let allPensionsReady = true;
      for (let r = Math.max(2, startRow); r <= endRow; r++) {
        if (!isPensionRowReady_(sheet, r)) {
          allPensionsReady = false;
          break;
        }
      }
      if (allPensionsReady) {
        const snapshot = readSetupSnapshot_(sheet);
        rebuildOrchestrated_(ss, snapshot, { debt: false, projection: false, drawdown: true });
      }
    }
  } finally {
    lock.releaseLock();
  }
}
