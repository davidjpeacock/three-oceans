/**
 * ============================================================================
 * Three Oceans — Canadian Retirement & Debt Wayfinder
 * File:    AccountsSheet.gs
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

function isAccountRowReady_(sheet, rowNum) {
  const vals = sheet.getRange(rowNum, 1, 1, 5).getValues()[0];
  if (vals.every(v => v === "" || v === null)) return true;

  const hasName = String(vals[0] || "").trim() !== "";
  const hasAmount = (vals[2] !== "" && vals[2] !== null) || (vals[3] !== "" && vals[3] !== null);
  const hasReturn = (vals[4] !== "" && vals[4] !== null);
  return hasName && hasAmount && hasReturn;
}

function isAccountLumpRowReady_(sheet, rowNum) {
  const vals = sheet.getRange(rowNum, 7, 1, 3).getValues()[0];
  if (vals.every(v => v === "" || v === null)) return true;

  const parsedDate = parseLumpSumYearMonth_(vals[0], sheet.getParent());
  const hasAmount = (vals[1] !== "" && vals[1] !== null && !isNaN(parseCurrencyInput_(vals[1])));
  const hasAccName = String(vals[2] || "").trim() !== "";
  return Boolean(parsedDate) && hasAmount && hasAccName;
}

function isDebtRowReady_(sheet, rowNum) {
  const vals = sheet.getRange(rowNum, 11, 1, 4).getValues()[0];
  if (vals.every(v => v === "" || v === null)) return true;

  const hasName = String(vals[0] || "").trim() !== "";
  const hasBal = (vals[1] !== "" && vals[1] !== null);
  const hasMin = (vals[2] !== "" && vals[2] !== null);
  const hasRate = (vals[3] !== "" && vals[3] !== null);
  return hasName && hasBal && hasMin && hasRate;
}

function isLumpSumRowReady_(sheet, rowNum) {
  const vals = sheet.getRange(rowNum, 11, 1, 3).getValues()[0];
  if (vals.every(v => v === "" || v === null)) return true;

  const parsedDate = parseLumpSumYearMonth_(vals[0], sheet.getParent());
  const hasAmount = (vals[1] !== "" && vals[1] !== null);
  return Boolean(parsedDate) && hasAmount;
}

function isPensionRowReady_(sheet, rowNum) {
  const vals = sheet.getRange(rowNum, 16, 1, 5).getValues()[0];
  if (vals.every(v => v === "" || v === null)) return true;

  const hasName = String(vals[0] || "").trim() !== "";
  const hasAge = (vals[1] !== "" && vals[1] !== null);
  const hasBenefit = (vals[2] !== "" && vals[2] !== null);
  return hasName && hasAge && hasBenefit;
}

function ensureAccountsSheet_(ss) {
  const viewport = captureViewport_(ss);
  let accountsSheet = ss.getSheetByName("Accounts");
  const isNewSheet = !accountsSheet;

  if (isNewSheet) {
    accountsSheet = ss.insertSheet("Accounts", 0);
  }

  if (!isNewSheet) {
    const oldK1 = String(accountsSheet.getRange("K1").getValue()).trim();
    const oldJ1 = String(accountsSheet.getRange("J1").getValue()).trim();
    if (oldJ1 === "Debt Name" && oldK1 !== "Debt Name") {
      const maxR = Math.max(2, accountsSheet.getMaxRows());
      accountsSheet.getRange(1, 10, maxR, 10).clear().clearDataValidations();
    }
  }

  if (isNewSheet || String(accountsSheet.getRange("A1").getValue()).trim() === "") {
    const accHeaders = [[
      "Account Name",
      "Vehicle / Ticker",
      "Starting Balance",
      "Monthly Contribution",
      "Annual Return"
    ]];
    accountsSheet.getRange("A1:E1").setValues(accHeaders);

    const starterAccounts = [
      ["Personal RRSP", "VEQT", 150000, 500, 0.07],
      ["Locked-In LIRA", "VEQT", 85000, 0, 0.07],
      ["Personal TFSA", "VEQT", 95000, 583.33, 0.07]
    ];
    accountsSheet.getRange(2, 1, starterAccounts.length, 5).setValues(starterAccounts);
    accountsSheet.setFrozenRows(1);
  }

  const legacyAccLumps = extractAndClearLegacyAccountLumps_(accountsSheet);

  formatAccountsTable_(accountsSheet);
  formatCenterSettingsAndLumps_(accountsSheet, legacyAccLumps);

  if (isNewSheet || String(accountsSheet.getRange("K1").getValue()).trim() === "") {
    accountsSheet.getRange("K1:N1").setValues([[
      "Debt Name",
      "Current Balance",
      "Minimum Payment",
      "Annual Interest %"
    ]]);

    const starterDebts = [
      ["Credit Card", 6500, 195, 0.1999],
      ["Line of Credit", 14000, 280, 0.0845],
      ["Auto Loan", 18500, 410, 0.0599]
    ];
    accountsSheet.getRange(2, 11, starterDebts.length, 4).setValues(starterDebts);

    accountsSheet.getRange("K6:M13").setValues([
      ["Debt Settings", "Value", ""],
      ["Payoff Strategy:", "Avalanche", ""],
      ["Monthly Top-Up:", 300, ""],
      ["Rollover to Investments:", "On", ""],
      ["Rollover Account:", "Proportional", ""],
      ["Rollover Vehicle:", "Any", ""],
      ["Lump Sum Date (yyyy-mm)", "Lump Sum ($)", "Target Debt (Optional)"],
      ["", "", ""]
    ]);
  }

  formatDebtsSection_(accountsSheet);

  if (isNewSheet || String(accountsSheet.getRange("P1").getValue()).trim() === "") {
    accountsSheet.getRange("P1:T1").setValues([[
      "Pension Name",
      "Start Age",
      "Annual Benefit ($)",
      "Bridge to 65 ($)",
      "Indexing (% of CPI)"
    ]]);
  }

  formatPensionsTable_(accountsSheet);
  resizeAccountsColumns_(accountsSheet);

  if (!isNewSheet) {
    restoreViewport_(ss, viewport);
  }

  return accountsSheet;
}

function extractAndClearLegacyAccountLumps_(accountsSheet) {
  const ss = accountsSheet.getParent();
  const sheetMaxRows = Math.max(2, accountsSheet.getMaxRows());
  const aeValues = accountsSheet.getRange(2, 1, sheetMaxRows - 1, 5).getValues();
  let legacyHeaderIdx = -1;
  let inLegacyLump = false;
  const migrated = [];

  for (let i = 0; i < aeValues.length; i++) {
    const lbl = String(aeValues[i][0] || "").trim().toLowerCase();
    if (lbl.startsWith("lump sum contributions") && legacyHeaderIdx === -1) {
      legacyHeaderIdx = i;
      inLegacyLump = false;
    } else if (legacyHeaderIdx !== -1) {
      if (lbl.startsWith("lump sum date")) {
        inLegacyLump = true;
      } else if (inLegacyLump) {
        const hasAny = (aeValues[i][0] !== "" && aeValues[i][0] !== null) ||
                       (aeValues[i][1] !== "" && aeValues[i][1] !== null) ||
                       (aeValues[i][2] !== "" && aeValues[i][2] !== null);
        if (hasAny) {
          const parsedDt = parseLumpSumYearMonth_(aeValues[i][0], ss);
          const amtVal = (aeValues[i][1] !== "" && aeValues[i][1] !== null) ? parseCurrencyInput_(aeValues[i][1]) : "";
          const targetAcc = String(aeValues[i][2] || "").trim();
          migrated.push({
            dateVal: parsedDt ? parsedDt.dateObj : aeValues[i][0],
            amountVal: amtVal,
            accountName: targetAcc
          });
        }
      }
    }
  }

  if (legacyHeaderIdx !== -1) {
    const clearRowsCount = sheetMaxRows - (legacyHeaderIdx + 2) + 1;
    if (clearRowsCount > 0) {
      accountsSheet.getRange(legacyHeaderIdx + 2, 1, clearRowsCount, 5).clearContent();
    }
  }

  return migrated;
}

function formatAccountsTable_(accountsSheet) {
  const borderColor = "#455A64";
  const thick = SpreadsheetApp.BorderStyle.SOLID_THICK;
  const sheetMaxRows = Math.max(2, accountsSheet.getMaxRows());

  const aeValues = accountsSheet.getRange(2, 1, sheetMaxRows - 1, 5).getValues();
  let lastPopulatedRow = 1;
  for (let i = 0; i < aeValues.length; i++) {
    const hasContent = aeValues[i].some(cell => cell !== "" && cell !== null);
    if (hasContent) {
      lastPopulatedRow = i + 2;
    }
  }

  accountsSheet.getRange(1, 1, sheetMaxRows, 5)
    .setBorder(false, false, false, false, false, false)
    .setBackground(null)
    .clearDataValidations();

  accountsSheet.getRange(2, 1, sheetMaxRows - 1, 1)
    .setFontWeight("bold")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setNumberFormat("@");

  accountsSheet.getRange(2, 2, sheetMaxRows - 1, 1)
    .setFontWeight("normal")
    .setFontStyle("italic")
    .setHorizontalAlignment("left")
    .setBackground("#FFFFFF")
    .setNumberFormat("@");

  accountsSheet.getRange(2, 3, sheetMaxRows - 1, 3)
    .setFontWeight("normal")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setBackground("#FFFFFF");
  accountsSheet.getRange(2, 3, sheetMaxRows - 1, 2).setNumberFormat("$#,##0.00");
  accountsSheet.getRange(2, 5, sheetMaxRows - 1, 1).setNumberFormat("0.00%");

  accountsSheet.getRange("A1:E1")
    .setValues([[
      "Account Name",
      "Vehicle / Ticker",
      "Starting Balance",
      "Monthly Contribution",
      "Annual Return"
    ]])
    .setFontWeight("bold")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setBackground("#C5D7EB");

  if (lastPopulatedRow >= 2) {
    accountsSheet.getRange(2, 1, lastPopulatedRow - 1, 1).setBackground("#FFF9C4");
  }

  const boxBottomRow = Math.max(1, lastPopulatedRow);
  accountsSheet.getRange(1, 1, boxBottomRow, 5)
    .setBorder(true, true, true, true, false, false, borderColor, thick);
  accountsSheet.getRange("A1:E1")
    .setBorder(true, true, true, true, false, false, borderColor, thick);
}

function formatCenterSettingsAndLumps_(accountsSheet, extraMigratedLumps) {
  const ss = accountsSheet.getParent();
  const borderColor = "#455A64";
  const thick = SpreadsheetApp.BorderStyle.SOLID_THICK;
  const sheetMaxRows = Math.max(20, accountsSheet.getMaxRows());

  const aeValues = accountsSheet.getRange(2, 1, sheetMaxRows - 1, 5).getValues();
  const activeAccountNames = [];
  for (let i = 0; i < aeValues.length; i++) {
    const accName = String(aeValues[i][0] || "").trim();
    if (accName && !activeAccountNames.includes(accName)) {
      activeAccountNames.push(accName);
    }
  }

  const existingGI = accountsSheet.getRange(1, 7, sheetMaxRows, 3).getValues();
  const savedByLabel = {};
  const savedLumpEntries = [];
  let inLumpTable = false;

  for (let i = 0; i < existingGI.length; i++) {
    const colG = existingGI[i][0];
    const colH = existingGI[i][1];
    const colI = existingGI[i][2];
    const cleanLbl = String(colG || "").trim().toLowerCase();

    if (cleanLbl.startsWith("lump sum contributions")) {
      inLumpTable = false;
    } else if (cleanLbl.startsWith("lump sum date")) {
      inLumpTable = true;
    } else if (cleanLbl === "drawdown settings" || cleanLbl === "projection settings") {
      inLumpTable = false;
    } else if (inLumpTable) {
      const hasAny = (colG !== "" && colG !== null) || (colH !== "" && colH !== null) || (colI !== "" && colI !== null);
      if (hasAny) {
        const parsedDt = parseLumpSumYearMonth_(colG, ss);
        const amtVal = (colH !== "" && colH !== null) ? parseCurrencyInput_(colH) : "";
        const targetAcc = String(colI || "").trim();
        savedLumpEntries.push({
          dateVal: parsedDt ? parsedDt.dateObj : colG,
          amountVal: amtVal,
          accountName: targetAcc
        });
      }
    } else if (cleanLbl && colH !== "" && colH !== null) {
      savedByLabel[cleanLbl] = colH;
    }
  }

  if (Array.isArray(extraMigratedLumps) && extraMigratedLumps.length > 0) {
    savedLumpEntries.push(...extraMigratedLumps);
  }

  accountsSheet.getRange(1, 7, sheetMaxRows, 3)
    .clear()
    .clearDataValidations();

  accountsSheet.getRange("G1:H1")
    .setValues([["Projection Settings", "Value"]])
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setBackground("#C5D7EB");

  const projLenVal = savedByLabel["projection length:"] ?? savedByLabel["projection years:"] ?? 25;
  const projUnitVal = (String(savedByLabel["projection unit:"] || "").trim().toLowerCase() === "months")
    ? "Months"
    : "Years";

  accountsSheet.getRange("G2:H3")
    .setValues([
      ["Projection Length:", Number(projLenVal) || 25],
      ["Projection Unit:", projUnitVal]
    ]);
  accountsSheet.getRange("G2:G3")
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setBackground("#FFF9C4");
  accountsSheet.getRange("H2:H3")
    .setFontWeight("normal")
    .setHorizontalAlignment("left")
    .setBackground("#FFFFFF");
  accountsSheet.getRange("H2").setNumberFormat("0");

  const unitRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(["Years", "Months"], true)
    .setAllowInvalid(false)
    .build();
  accountsSheet.getRange("H3").setDataValidation(unitRule);

  applySettingsBoxBorders_(accountsSheet, 1, 3, 7);

  const lumpBannerRow = 5;
  const lumpSubHeaderRow = 6;
  const lumpStartRow = 7;

  const displayLumpRows = [...savedLumpEntries, { dateVal: "", amountVal: "", accountName: "" }];
  const lumpRowCount = displayLumpRows.length;
  const lumpEndRow = lumpStartRow + lumpRowCount - 1;
  const lumpBlockHeight = lumpRowCount + 2;

  const lumpGrid = [
    ["Lump Sum Contributions / Withdrawals", "", ""],
    ["Lump Sum Date (yyyy-mm)", "Amount (+/- $)", "Account Name"],
    ...displayLumpRows.map(entry => [entry.dateVal, entry.amountVal, entry.accountName])
  ];
  accountsSheet.getRange(lumpBannerRow, 7, lumpGrid.length, 3).setValues(lumpGrid);

  accountsSheet.getRange(lumpBannerRow, 7, 1, 3)
    .setFontWeight("bold")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setBackground("#C5D7EB");

  accountsSheet.getRange(lumpSubHeaderRow, 7, 1, 3)
    .setFontWeight("bold")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setBackground("#DCE7F3");

  accountsSheet.getRange(lumpStartRow, 7, lumpRowCount, 1)
    .setFontWeight("bold")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setBackground("#FFF9C4")
    .setNumberFormat("yyyy-mm");

  accountsSheet.getRange(lumpStartRow, 8, lumpRowCount, 1)
    .setFontWeight("normal")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setBackground("#FFFFFF")
    .setNumberFormat("$#,##0.00");

  accountsSheet.getRange(lumpStartRow, 9, lumpRowCount, 1)
    .setFontWeight("normal")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setBackground("#FFFFFF")
    .setNumberFormat("@");

  const lumpDateRule = SpreadsheetApp.newDataValidation()
    .requireDate()
    .setAllowInvalid(false)
    .build();
  accountsSheet.getRange(lumpStartRow, 7, lumpRowCount, 1).setDataValidation(lumpDateRule);

  if (activeAccountNames.length > 0) {
    const accChoiceRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(activeAccountNames, true)
      .setAllowInvalid(true)
      .build();
    accountsSheet.getRange(lumpStartRow, 9, lumpRowCount, 1).setDataValidation(accChoiceRule);
  }

  accountsSheet.getRange(lumpBannerRow, 7, lumpBlockHeight, 3)
    .setBorder(true, true, true, true, false, false, borderColor, thick);
  accountsSheet.getRange(lumpBannerRow, 7, 1, 3)
    .setBorder(true, true, true, true, false, false, borderColor, thick);
  accountsSheet.getRange(lumpSubHeaderRow, 7, 1, 3)
    .setBorder(true, true, true, true, false, false, borderColor, thick);

  const drawdownHeaderRow = lumpEndRow + 2;
  const drawdownStartRow = drawdownHeaderRow + 1;

  accountsSheet.getRange(drawdownHeaderRow, 7, 1, 2)
    .setValues([["Drawdown Settings", "Value"]])
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setBackground("#C5D7EB");

  const rawProv = String(savedByLabel["province / territory:"] || "ON").trim().toUpperCase();
  const provVal = PROVINCE_CODES.includes(rawProv) ? rawProv : "ON";

  const rawLifJur = String(savedByLabel["lif jurisdiction:"] || "Same as Residence").trim();
  const matchedLifJur = LIF_JURISDICTION_OPTIONS.find(opt => opt.toLowerCase() === rawLifJur.toLowerCase()) || "Same as Residence";

  const parsedBirth = parseLocalBirthDate_(savedByLabel["birth date:"], ss) || makeSheetDate_(1978, 5, 15, ss);
  const startAgeVal = Number(savedByLabel["start age (jan 1):"]);
  const endAgeVal = Number(savedByLabel["end age (jan 1):"]);
  const firstYrRuleVal = (String(savedByLabel["first-year zero min?"] || "").trim() === "No") ? "No" : "Yes";
  const desiredNetVal = Number(savedByLabel["desired after-tax:"]);
  const cpp65Val = Number(savedByLabel["cpp @ 65 ($):"]);
  const cppAgeVal = Number(savedByLabel["cpp start age:"]);
  const oas65Val = Number(savedByLabel["oas @ 65 ($):"]);
  const oasAgeVal = Number(savedByLabel["oas start age:"]);
  const parsedInf = parsePercentInput_(savedByLabel["inflation %:"], 0.02, 0.25);

  const drawdownRows = [
    { label: "Province / Territory:", val: provVal,                                                                   fmt: "@" },
    { label: "LIF Jurisdiction:",     val: matchedLifJur,                                                             fmt: "@" },
    { label: "Birth Date:",           val: parsedBirth,                                                               fmt: "yyyy-mm-dd" },
    { label: "Start Age (Jan 1):",    val: (!isNaN(startAgeVal) && startAgeVal >= 50) ? Math.round(startAgeVal) : 65, fmt: "0" },
    { label: "End Age (Jan 1):",      val: (!isNaN(endAgeVal) && endAgeVal >= 55) ? Math.round(endAgeVal) : 95,       fmt: "0" },
    { label: "First-Year Zero Min?",  val: firstYrRuleVal,                                                            fmt: "@" },
    { label: "Desired After-Tax:",    val: (!isNaN(desiredNetVal) && desiredNetVal >= 0) ? desiredNetVal : 80000,     fmt: "$#,##0.00" },
    { label: "CPP @ 65 ($):",         val: (!isNaN(cpp65Val) && cpp65Val >= 0) ? cpp65Val : 14000,                    fmt: "$#,##0.00" },
    { label: "CPP Start Age:",        val: (!isNaN(cppAgeVal) && cppAgeVal >= 60) ? Math.round(cppAgeVal) : 65,       fmt: "0" },
    { label: "OAS @ 65 ($):",         val: (!isNaN(oas65Val) && oas65Val >= 0) ? oas65Val : 8732,                     fmt: "$#,##0.00" },
    { label: "OAS Start Age:",        val: (!isNaN(oasAgeVal) && oasAgeVal >= 65) ? Math.round(oasAgeVal) : 65,       fmt: "0" },
    { label: "Inflation %:",          val: parsedInf,                                                                 fmt: "0.00%" }
  ];

  const drawdownEndRow = drawdownStartRow + drawdownRows.length - 1;

  accountsSheet.getRange(drawdownStartRow, 7, drawdownRows.length, 2)
    .setValues(drawdownRows.map(r => [r.label, r.val]));
  accountsSheet.getRange(drawdownStartRow, 7, drawdownRows.length, 1)
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setBackground("#FFF9C4");
  accountsSheet.getRange(drawdownStartRow, 8, drawdownRows.length, 1)
    .setFontWeight("normal")
    .setHorizontalAlignment("left")
    .setBackground("#FFFFFF");

  drawdownRows.forEach((r, idx) => {
    accountsSheet.getRange(drawdownStartRow + idx, 8).setNumberFormat(r.fmt);
  });

  const provRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(PROVINCE_CODES, true)
    .setAllowInvalid(false)
    .build();
  accountsSheet.getRange(drawdownStartRow + 0, 8).setDataValidation(provRule);

  const lifJurRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(LIF_JURISDICTION_OPTIONS, true)
    .setAllowInvalid(false)
    .build();
  accountsSheet.getRange(drawdownStartRow + 1, 8).setDataValidation(lifJurRule);

  const dateRule = SpreadsheetApp.newDataValidation()
    .requireDate()
    .setAllowInvalid(false)
    .build();
  accountsSheet.getRange(drawdownStartRow + 2, 8).setDataValidation(dateRule);

  const ageRule = SpreadsheetApp.newDataValidation()
    .requireNumberBetween(50, 110)
    .setAllowInvalid(false)
    .build();
  accountsSheet.getRange(drawdownStartRow + 3, 8, 2, 1).setDataValidation(ageRule);

  const yesNoRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(["Yes", "No"], true)
    .setAllowInvalid(false)
    .build();
  accountsSheet.getRange(drawdownStartRow + 5, 8).setDataValidation(yesNoRule);

  const infRule = SpreadsheetApp.newDataValidation()
    .requireNumberBetween(0, 0.25)
    .setAllowInvalid(false)
    .build();
  accountsSheet.getRange(drawdownStartRow + 11, 8).setDataValidation(infRule);

  applySettingsBoxBorders_(accountsSheet, drawdownHeaderRow, drawdownEndRow, 7);

  return {
    lumpBannerRow,
    lumpSubHeaderRow,
    lumpStartRow,
    lumpEndRow,
    drawdownHeaderRow,
    drawdownStartRow,
    drawdownEndRow
  };
}

function formatPensionsTable_(accountsSheet) {
  const borderColor = "#455A64";
  const thick = SpreadsheetApp.BorderStyle.SOLID_THICK;
  const sheetMaxRows = Math.max(2, accountsSheet.getMaxRows());

  const ptValues = accountsSheet.getRange(2, 16, sheetMaxRows - 1, 5).getValues();
  let lastPopulatedRow = 1;
  for (let i = 0; i < ptValues.length; i++) {
    const hasContent = ptValues[i].some(cell => cell !== "" && cell !== null);
    if (hasContent) {
      lastPopulatedRow = i + 2;
    }
  }

  accountsSheet.getRange(1, 16, sheetMaxRows, 5)
    .setBorder(false, false, false, false, false, false)
    .setBackground(null)
    .clearDataValidations();

  accountsSheet.getRange(2, 16, sheetMaxRows - 1, 1)
    .setFontWeight("bold")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setNumberFormat("@");

  accountsSheet.getRange(2, 17, sheetMaxRows - 1, 4)
    .setFontWeight("normal")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setBackground("#FFFFFF");

  accountsSheet.getRange(2, 17, sheetMaxRows - 1, 1).setNumberFormat("0");
  accountsSheet.getRange(2, 18, sheetMaxRows - 1, 2).setNumberFormat("$#,##0.00");
  accountsSheet.getRange(2, 20, sheetMaxRows - 1, 1).setNumberFormat("0.00%");

  const startAgeRule = SpreadsheetApp.newDataValidation()
    .requireNumberBetween(50, 85)
    .setAllowInvalid(false)
    .build();
  accountsSheet.getRange(2, 17, sheetMaxRows - 1, 1).setDataValidation(startAgeRule);

  accountsSheet.getRange("P1:T1")
    .setValues([[
      "Pension Name",
      "Start Age",
      "Annual Benefit ($)",
      "Bridge to 65 ($)",
      "Indexing (% of CPI)"
    ]])
    .setFontWeight("bold")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setBackground("#C5D7EB");

  if (lastPopulatedRow >= 2) {
    accountsSheet.getRange(2, 16, lastPopulatedRow - 1, 1).setBackground("#FFF9C4");
  }

  const boxBottomRow = Math.max(1, lastPopulatedRow);
  accountsSheet.getRange(1, 16, boxBottomRow, 5)
    .setBorder(true, true, true, true, false, false, borderColor, thick);
  accountsSheet.getRange("P1:T1")
    .setBorder(true, true, true, true, false, false, borderColor, thick);
}

function evaluateRolloverMatch_(accounts, rolloverAccount, rolloverVehicle) {
  const rawAcc = String(rolloverAccount || "").trim();
  const rawVeh = String(rolloverVehicle || "").trim();
  const hasExplicitAcc = rawAcc !== "" && rawAcc.toLowerCase() !== "proportional";
  const hasExplicitVeh = rawVeh !== "" && rawVeh.toLowerCase() !== "any";

  if (!hasExplicitAcc && !hasExplicitVeh) {
    return {
      isTargeted: false,
      isValid: true,
      matchedIndices: [],
      displayDesc: "Proportional",
      mismatchDesc: ""
    };
  }

  const matchedIndices = [];
  accounts.forEach((acc, idx) => {
    const accMatches = !hasExplicitAcc || (String(acc.name || "").trim().toLowerCase() === rawAcc.toLowerCase());
    const vehMatches = !hasExplicitVeh || (String(acc.vehicle || "").trim().toLowerCase() === rawVeh.toLowerCase());
    if (accMatches && vehMatches) {
      matchedIndices.push(idx);
    }
  });

  const parts = [];
  if (hasExplicitAcc) parts.push(rawAcc);
  if (hasExplicitVeh) parts.push(rawVeh);
  const desc = parts.join(" / ");

  return {
    isTargeted: true,
    isValid: matchedIndices.length > 0,
    matchedIndices,
    displayDesc: desc,
    mismatchDesc: matchedIndices.length === 0 ? desc : ""
  };
}

function formatDebtsSection_(accountsSheet, editedRolloverField) {
  const ss = accountsSheet.getParent();
  const borderColor = "#455A64";
  const thick = SpreadsheetApp.BorderStyle.SOLID_THICK;
  const sheetMaxRows = Math.max(2, accountsSheet.getMaxRows());

  const aeValues = accountsSheet.getRange(2, 1, sheetMaxRows - 1, 5).getValues();
  const activeAccounts = [];
  const activeAccountNames = [];
  const activeVehicles = [];
  aeValues.forEach((r) => {
    const accName = String(r[0] || "").trim();
    const vehName = String(r[1] || "").trim();
    if (accName || vehName) {
      activeAccounts.push({
        name: accName,
        vehicle: vehName,
        startBal: parseCurrencyInput_(r[2])
      });
    }
    if (accName && !activeAccountNames.includes(accName)) {
      activeAccountNames.push(accName);
    }
    if (vehName && !activeVehicles.includes(vehName)) {
      activeVehicles.push(vehName);
    }
  });

  const knValues = accountsSheet.getRange(2, 11, sheetMaxRows - 1, 4).getValues();
  const now = new Date();
  const defaultStart = makeSheetDate_(now.getFullYear(), now.getMonth() + 2, 1, ss);

  let savedStrategy = "Avalanche";
  let savedTopUp = 300;
  let hasSavedTopUp = false;
  let savedRolloverEnabled = "On";
  let savedRolloverAccount = "Proportional";
  let savedRolloverVehicle = "Any";
  let legacyTotalBudget = null;
  let legacyLumpAmount = 0;
  let legacyLumpDate = defaultStart;
  let settingsStartIdx = -1;
  let inLumpTable = false;
  const savedLumpEntries = [];

  for (let i = 0; i < knValues.length; i++) {
    const colK = knValues[i][0];
    const colL = knValues[i][1];
    const colM = knValues[i][2];
    const lbl = String(colK || "").trim().toLowerCase();

    if (lbl === "debt settings" && settingsStartIdx === -1) {
      settingsStartIdx = i;
      inLumpTable = false;
    } else if (settingsStartIdx !== -1) {
      if (lbl === "payoff strategy:") {
        const s = String(colL || "").trim().toLowerCase();
        savedStrategy = (s === "snowball") ? "Snowball" : "Avalanche";
      } else if (lbl === "monthly top-up:") {
        savedTopUp = (colL !== "" && colL !== null)
          ? Math.max(0, parseCurrencyInput_(colL))
          : 0;
        hasSavedTopUp = true;
      } else if (lbl === "rollover to investments:") {
        const rVal = String(colL || "").trim().toLowerCase();
        savedRolloverEnabled = (rVal === "off" || rVal === "no" || rVal === "false") ? "Off" : "On";
      } else if (lbl === "rollover account:") {
        const accVal = String(colL || "").trim();
        savedRolloverAccount = accVal || "Proportional";
      } else if (lbl === "rollover vehicle:") {
        const vehVal = String(colL || "").trim();
        savedRolloverVehicle = vehVal || "Any";
      } else if (lbl === "total monthly budget:") {
        if (colL !== "" && colL !== null) {
          legacyTotalBudget = Math.max(0, parseCurrencyInput_(colL));
        }
      } else if (lbl === "one-time lump sum:") {
        legacyLumpAmount = (colL !== "" && colL !== null) ? Math.max(0, parseCurrencyInput_(colL)) : 0;
      } else if (lbl === "lump sum date:") {
        const parsed = parseLumpSumYearMonth_(colL, ss);
        if (parsed) legacyLumpDate = parsed.dateObj;
      } else if (lbl === "lump sum month #:") {
        const lm = Math.round(Number(colL));
        const offset = (!isNaN(lm) && lm >= 1 && lm <= 360) ? (lm - 1) : 0;
        legacyLumpDate = makeSheetDate_(defaultStart.getFullYear(), defaultStart.getMonth() + 1 + offset, 1, ss);
      } else if (lbl.startsWith("lump sum date")) {
        inLumpTable = true;
      } else if (inLumpTable) {
        const hasAny = (colK !== "" && colK !== null) || (colL !== "" && colL !== null) || (colM !== "" && colM !== null);
        if (hasAny) {
          const parsedDt = parseLumpSumYearMonth_(colK, ss);
          const amtVal = (colL !== "" && colL !== null) ? Math.max(0, parseCurrencyInput_(colL)) : "";
          const targetVal = String(colM || "").trim();
          savedLumpEntries.push({
            dateVal: parsedDt ? parsedDt.dateObj : colK,
            amountVal: amtVal,
            targetVal: targetVal
          });
        }
      }
    }
  }

  // Smart sync when Rollover Account is edited directly
  if (editedRolloverField === "account") {
    if (savedRolloverAccount.toLowerCase() === "proportional") {
      savedRolloverVehicle = "Any";
    } else {
      const matchingVehiclesForAcc = [
        ...new Set(
          activeAccounts
            .filter(a => a.name.toLowerCase() === savedRolloverAccount.toLowerCase() && a.vehicle)
            .map(a => a.vehicle)
        )
      ];
      if (matchingVehiclesForAcc.length === 1) {
        savedRolloverVehicle = matchingVehiclesForAcc[0];
      } else if (matchingVehiclesForAcc.length > 1) {
        const currentVehValid = matchingVehiclesForAcc.some(v => v.toLowerCase() === savedRolloverVehicle.toLowerCase());
        if (!currentVehValid) {
          savedRolloverVehicle = "Any";
        }
      }
    }
  }

  if (savedLumpEntries.length === 0 && legacyLumpAmount > 0) {
    savedLumpEntries.push({
      dateVal: legacyLumpDate,
      amountVal: legacyLumpAmount,
      targetVal: "Active Strategy"
    });
  }

  const loanLimitIdx = (settingsStartIdx !== -1) ? settingsStartIdx : knValues.length;
  let lastDebtRow = 1;
  let activeMinsSum = 0;
  const activeLoanNames = [];
  for (let i = 0; i < loanLimitIdx; i++) {
    const hasLoanData = knValues[i].some(c => c !== "" && c !== null);
    if (hasLoanData) {
      lastDebtRow = i + 2;
      const loanName = String(knValues[i][0] || "").trim();
      const loanBal = parseCurrencyInput_(knValues[i][1]);
      if (loanName) {
        if (!activeLoanNames.includes(loanName)) {
          activeLoanNames.push(loanName);
        }
        if (loanBal > 0) {
          activeMinsSum += Math.max(0, parseCurrencyInput_(knValues[i][2]));
        }
      }
    }
  }

  if (!hasSavedTopUp && legacyTotalBudget !== null) {
    savedTopUp = Math.max(0, legacyTotalBudget - activeMinsSum);
  }

  accountsSheet.getRange(1, 11, sheetMaxRows, 4)
    .setBorder(false, false, false, false, false, false)
    .setBackground(null)
    .clearDataValidations();

  if (settingsStartIdx !== -1) {
    const clearRowsCount = sheetMaxRows - (settingsStartIdx + 2) + 1;
    if (clearRowsCount > 0) {
      accountsSheet.getRange(settingsStartIdx + 2, 11, clearRowsCount, 4).clearContent();
    }
  }

  accountsSheet.getRange(2, 11, sheetMaxRows - 1, 1)
    .setFontWeight("bold")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setNumberFormat("@");

  accountsSheet.getRange(2, 12, sheetMaxRows - 1, 3)
    .setFontWeight("normal")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setBackground("#FFFFFF");
  accountsSheet.getRange(2, 12, sheetMaxRows - 1, 2).setNumberFormat("$#,##0.00");
  accountsSheet.getRange(2, 14, sheetMaxRows - 1, 1).setNumberFormat("0.00%");

  accountsSheet.getRange("K1:N1")
    .setValues([["Debt Name", "Current Balance", "Minimum Payment", "Annual Interest %"]])
    .setFontWeight("bold")
    .setFontStyle("normal")
    .setHorizontalAlignment("left")
    .setBackground("#C5D7EB");

  if (lastDebtRow >= 2) {
    accountsSheet.getRange(2, 11, lastDebtRow - 1, 1).setBackground("#FFF9C4");
  }

  const debtBoxBottom = Math.max(1, lastDebtRow);
  accountsSheet.getRange(1, 11, debtBoxBottom, 4)
    .setBorder(true, true, true, true, false, false, borderColor, thick);
  accountsSheet.getRange("K1:N1")
    .setBorder(true, true, true, true, false, false, borderColor, thick);

  const settingsHeaderRow = Math.max(6, lastDebtRow + 2);
  const settingsRowCount = 6;
  const lumpSubHeaderRow = settingsHeaderRow + settingsRowCount + 1;
  const lumpStartRow = lumpSubHeaderRow + 1;

  const displayLumpRows = [...savedLumpEntries, { dateVal: "", amountVal: "", targetVal: "" }];
  const lumpRowCount = displayLumpRows.length;
  const lumpEndRow = lumpStartRow + lumpRowCount - 1;

  accountsSheet.getRange(settingsHeaderRow, 11, settingsRowCount, 2).setValues([
    ["Debt Settings", "Value"],
    ["Payoff Strategy:", savedStrategy],
    ["Monthly Top-Up:", savedTopUp],
    ["Rollover to Investments:", savedRolloverEnabled],
    ["Rollover Account:", savedRolloverAccount],
    ["Rollover Vehicle:", savedRolloverVehicle]
  ]);

  const lumpGrid = [
    ["Lump Sum Date (yyyy-mm)", "Lump Sum ($)", "Target Debt (Optional)"],
    ...displayLumpRows.map((entry) => {
      const hasRowData = (entry.dateVal !== "" && entry.dateVal !== null) || (entry.amountVal !== "" && entry.amountVal !== null);
      const cleanTarget = entry.targetVal || (hasRowData ? "Active Strategy" : "");
      return [entry.dateVal, entry.amountVal, cleanTarget];
    })
  ];
  accountsSheet.getRange(lumpSubHeaderRow, 11, lumpGrid.length, 3).setValues(lumpGrid);

  accountsSheet.getRange(settingsHeaderRow, 11, 1, 2)
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setBackground("#C5D7EB");

  accountsSheet.getRange(lumpSubHeaderRow, 11, 1, 3)
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setBackground("#DCE7F3");

  accountsSheet.getRange(settingsHeaderRow + 1, 11, settingsRowCount - 1, 1)
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setBackground("#FFF9C4");
  accountsSheet.getRange(settingsHeaderRow + 1, 12, settingsRowCount - 1, 1)
    .setFontWeight("normal")
    .setHorizontalAlignment("left")
    .setBackground("#FFFFFF");

  // Highlight Rollover Account / Vehicle in soft red if Rollover is On and target matches 0 accounts
  const matchCheck = evaluateRolloverMatch_(activeAccounts, savedRolloverAccount, savedRolloverVehicle);
  if (savedRolloverEnabled === "On" && matchCheck.isTargeted && !matchCheck.isValid) {
    accountsSheet.getRange(settingsHeaderRow + 4, 12, 2, 1).setBackground("#FADBD8");
  }

  accountsSheet.getRange(lumpStartRow, 11, lumpRowCount, 1)
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setBackground("#FFF9C4")
    .setNumberFormat("yyyy-mm");
  accountsSheet.getRange(lumpStartRow, 12, lumpRowCount, 1)
    .setFontWeight("normal")
    .setHorizontalAlignment("left")
    .setBackground("#FFFFFF")
    .setNumberFormat("$#,##0.00");
  accountsSheet.getRange(lumpStartRow, 13, lumpRowCount, 1)
    .setFontWeight("normal")
    .setHorizontalAlignment("left")
    .setBackground("#FFFFFF")
    .setNumberFormat("@");

  accountsSheet.getRange(settingsHeaderRow + 1, 12).setNumberFormat("@");
  accountsSheet.getRange(settingsHeaderRow + 2, 12).setNumberFormat("$#,##0.00");
  accountsSheet.getRange(settingsHeaderRow + 3, 12, 3, 1).setNumberFormat("@");

  const stratRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(["Avalanche", "Snowball"], true)
    .setAllowInvalid(false)
    .build();
  accountsSheet.getRange(settingsHeaderRow + 1, 12).setDataValidation(stratRule);

  const rolloverToggleRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(["On", "Off"], true)
    .setAllowInvalid(false)
    .build();
  accountsSheet.getRange(settingsHeaderRow + 3, 12).setDataValidation(rolloverToggleRule);

  const accChoices = ["Proportional", ...activeAccountNames];
  const rolloverAccRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(accChoices, true)
    .setAllowInvalid(true)
    .build();
  accountsSheet.getRange(settingsHeaderRow + 4, 12).setDataValidation(rolloverAccRule);

  const vehChoices = ["Any", ...activeVehicles];
  const rolloverVehRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(vehChoices, true)
    .setAllowInvalid(true)
    .build();
  accountsSheet.getRange(settingsHeaderRow + 5, 12).setDataValidation(rolloverVehRule);

  const lumpDateRule = SpreadsheetApp.newDataValidation()
    .requireDate()
    .setAllowInvalid(false)
    .build();
  accountsSheet.getRange(lumpStartRow, 11, lumpRowCount, 1).setDataValidation(lumpDateRule);

  const targetChoices = ["Active Strategy", ...activeLoanNames];
  const targetDebtRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(targetChoices, true)
    .setAllowInvalid(true)
    .build();
  accountsSheet.getRange(lumpStartRow, 13, lumpRowCount, 1).setDataValidation(targetDebtRule);

  accountsSheet.getRange(settingsHeaderRow, 11, settingsRowCount, 2)
    .setBorder(true, true, true, true, false, false, borderColor, thick);
  accountsSheet.getRange(settingsHeaderRow, 11, 1, 2)
    .setBorder(true, true, true, true, false, false, borderColor, thick);

  accountsSheet.getRange(lumpSubHeaderRow, 11, lumpRowCount + 1, 3)
    .setBorder(true, true, true, true, false, false, borderColor, thick);
  accountsSheet.getRange(lumpSubHeaderRow, 11, 1, 3)
    .setBorder(true, true, true, true, false, false, borderColor, thick);

  return {
    lastDebtRow,
    settingsHeaderRow,
    lumpSubHeaderRow,
    lumpStartRow,
    lumpEndRow
  };
}

function readAccountsSnapshot_(accountsSheet, knownCenterLayout, knownDebtLayout) {
  const ss = accountsSheet.getParent();
  const tz = ss.getSpreadsheetTimeZone();
  const numRows = Math.max(2, accountsSheet.getLastRow());
  const grid = accountsSheet.getRange(1, 1, numRows, 20).getValues();

  let lumpSubHeaderIdx = knownCenterLayout ? (knownCenterLayout.lumpSubHeaderRow - 1) : -1;
  let drawdownHeaderIdx = knownCenterLayout ? (knownCenterLayout.drawdownHeaderRow - 1) : -1;
  let debtSettingsIdx = knownDebtLayout ? (knownDebtLayout.settingsHeaderRow - 1) : -1;
  let debtLumpSubHeaderIdx = knownDebtLayout ? (knownDebtLayout.lumpSubHeaderRow - 1) : -1;

  for (let r = 0; r < grid.length; r++) {
    const lblG = String(grid[r][6] || "").trim().toLowerCase();
    if (lumpSubHeaderIdx === -1 && lblG.startsWith("lump sum date")) {
      lumpSubHeaderIdx = r;
    } else if (drawdownHeaderIdx === -1 && lblG === "drawdown settings") {
      drawdownHeaderIdx = r;
    }

    const lblK = String(grid[r][10] || "").trim().toLowerCase();
    if (debtSettingsIdx === -1 && lblK === "debt settings") {
      debtSettingsIdx = r;
    } else if (debtSettingsIdx !== -1 && debtLumpSubHeaderIdx === -1 && lblK.startsWith("lump sum date")) {
      debtLumpSubHeaderIdx = r;
    }
  }

  const centerLayout = knownCenterLayout || {
    lumpSubHeaderRow: lumpSubHeaderIdx + 1,
    lumpStartRow: lumpSubHeaderIdx + 2,
    lumpEndRow: (drawdownHeaderIdx > lumpSubHeaderIdx) ? drawdownHeaderIdx : numRows,
    drawdownHeaderRow: drawdownHeaderIdx + 1,
    drawdownStartRow: drawdownHeaderIdx + 2
  };

  const rawProjLen = Number(grid[1][7]);
  const projLength = (!isNaN(rawProjLen) && rawProjLen >= 1 && rawProjLen <= 720)
    ? Math.round(rawProjLen)
    : 25;

  const rawUnit = String(grid[2][7] || "").trim();
  const projUnit = (rawUnit.toLowerCase() === "months") ? "Months" : "Years";
  const projMonths = (projUnit === "Months") ? projLength : projLength * 12;

  const ddStartIdx = Math.max(0, centerLayout.drawdownStartRow - 1);
  const ddCol = [];
  for (let i = 0; i < 12; i++) {
    ddCol.push(grid[ddStartIdx + i] ? grid[ddStartIdx + i][7] : "");
  }

  const rawProv = String(ddCol[0] || "ON").trim().toUpperCase();
  const provinceCode = PROVINCE_CODES.includes(rawProv) ? rawProv : "ON";
  const provinceName = TAX_CONFIG_2026.PROVINCES[provinceCode].name;

  const rawLifJur = String(ddCol[1] || "Same as Residence").trim().toUpperCase();
  const lifJurisdiction = (rawLifJur === "SAME AS RESIDENCE" || rawLifJur === "")
    ? provinceCode
    : rawLifJur;

  const parsedB1 = parseLocalBirthDate_(ddCol[2], ss);
  const birthDate = parsedB1 || makeSheetDate_(1978, 5, 15, ss);
  const birthYmdParts = Utilities.formatDate(birthDate, tz, "yyyy-MM-dd").split("-").map(Number);
  const birthYear = birthYmdParts[0];
  const birthMonth = birthYmdParts[1];
  const birthDay = birthYmdParts[2];

  const rawStartAge = Number(ddCol[3]);
  const startAge = (!isNaN(rawStartAge) && rawStartAge >= 50 && rawStartAge <= 95)
    ? Math.round(rawStartAge)
    : 65;

  const rawEndAge = Number(ddCol[4]);
  const endAge = (!isNaN(rawEndAge) && rawEndAge >= startAge && rawEndAge <= 110)
    ? Math.round(rawEndAge)
    : 95;

  const rawFirstYearRule = String(ddCol[5] || "").trim();
  const firstYearZeroMin = (rawFirstYearRule === "No") ? "No" : "Yes";

  const rawDesiredNet = Number(ddCol[6]);
  const desiredAfterTaxIncome = (!isNaN(rawDesiredNet) && rawDesiredNet > 0) ? rawDesiredNet : 0;

  const rawCppBase65 = Number(ddCol[7]);
  const cppBase65 = (!isNaN(rawCppBase65) && rawCppBase65 > 0) ? rawCppBase65 : 0;

  const rawCppAge = Number(ddCol[8]);
  const cppStartAge = (!isNaN(rawCppAge) && rawCppAge >= 60 && rawCppAge <= 70)
    ? Math.round(rawCppAge)
    : 65;

  const rawOasBase65 = Number(ddCol[9]);
  const oasBase65 = (!isNaN(rawOasBase65) && rawOasBase65 > 0) ? rawOasBase65 : 0;

  const rawOasAge = Number(ddCol[10]);
  const oasStartAge = (!isNaN(rawOasAge) && rawOasAge >= 65 && rawOasAge <= 70)
    ? Math.round(rawOasAge)
    : 65;

  const inflationRate = parsePercentInput_(ddCol[11], 0.02, 0.25);

  const cfg = {
    projLength,
    projUnit,
    projMonths,
    provinceCode,
    provinceName,
    lifJurisdiction,
    birthDate,
    birthYear,
    birthMonth,
    birthDay,
    startAge,
    endAge,
    firstYearZeroMin,
    desiredAfterTaxIncome,
    cppBase65,
    cppStartAge,
    oasBase65,
    oasStartAge,
    inflationRate
  };

  const accounts = [];
  for (let r = 1; r < grid.length; r++) {
    const row = grid[r].slice(0, 5);
    if (row.some(cell => cell !== "" && cell !== null)) {
      const parsedName = String(row[0] || "").trim() || `Account ${r}`;
      accounts.push({
        name: parsedName,
        vehicle: String(row[1] || "").trim(),
        startBal: parseCurrencyInput_(row[2]),
        monthlyContrib: parseCurrencyInput_(row[3]),
        annualReturn: parsePercentInput_(row[4], 0, 1.0),
        sourceRow: r + 1
      });
    }
  }

  const lumpEvents = [];
  const lumpStartIdx = Math.max(0, centerLayout.lumpStartRow - 1);
  const lumpEndIdx = Math.min(grid.length - 1, centerLayout.lumpEndRow - 1);
  for (let r = lumpStartIdx; r <= lumpEndIdx; r++) {
    const rowG = grid[r][6];
    const rowH = grid[r][7];
    const rowI = grid[r][8];
    const parsed = parseLumpSumYearMonth_(rowG, ss);
    const amt = parseCurrencyInput_(rowH);
    const accName = String(rowI || "").trim();
    if (parsed && amt !== 0 && accName) {
      lumpEvents.push({
        ymStr: parsed.ymStr,
        amount: amt,
        accountName: accName
      });
    }
  }

  const dbPensions = [];
  for (let r = 1; r < grid.length; r++) {
    const pRow = grid[r].slice(15, 20);
    if (!pRow.some(cell => cell !== "" && cell !== null)) continue;

    const name = String(pRow[0] || "").trim() || `DB Pension ${r}`;
    const rawStartAge = Math.round(Number(pRow[1]));
    const pStartAge = (!isNaN(rawStartAge) && rawStartAge >= 50 && rawStartAge <= 85) ? rawStartAge : 65;
    const annualBenefit = Math.max(0, parseCurrencyInput_(pRow[2]));
    const bridgeTo65 = Math.max(0, parseCurrencyInput_(pRow[3]));
    const indexingShare = Math.max(0, parsePercentInput_(pRow[4], 1.0, 2.0));

    if (annualBenefit > 0 || bridgeTo65 > 0) {
      dbPensions.push({
        name,
        startAge: pStartAge,
        annualBenefit,
        bridgeTo65,
        indexingShare
      });
    }
  }

  const loanEndIdx = (debtSettingsIdx !== -1) ? debtSettingsIdx : grid.length;
  const rawLoans = [];
  for (let r = 1; r < loanEndIdx; r++) {
    const name = String(grid[r][10] || "").trim();
    const bal = parseCurrencyInput_(grid[r][11]);
    const minPay = parseCurrencyInput_(grid[r][12]);
    const rate = parsePercentInput_(grid[r][13], 0, 1.0);
    if (name && bal > 0) {
      rawLoans.push({
        name,
        balance: bal,
        minPayment: Math.max(0, minPay),
        rate: Math.max(0, rate)
      });
    }
  }

  const strategyRaw = (debtSettingsIdx !== -1 && grid[debtSettingsIdx + 1])
    ? String(grid[debtSettingsIdx + 1][11] || "Avalanche").trim()
    : "Avalanche";
  const strategy = (strategyRaw.toLowerCase() === "snowball") ? "Snowball" : "Avalanche";
  const monthlyTopUp = (debtSettingsIdx !== -1 && grid[debtSettingsIdx + 2])
    ? Math.max(0, parseCurrencyInput_(grid[debtSettingsIdx + 2][11]))
    : 0;

  const rolloverToggleRaw = (debtSettingsIdx !== -1 && grid[debtSettingsIdx + 3])
    ? String(grid[debtSettingsIdx + 3][11] || "On").trim().toLowerCase()
    : "on";
  const rolloverEnabled = !(rolloverToggleRaw === "off" || rolloverToggleRaw === "no" || rolloverToggleRaw === "false");

  const rolloverAccount = (debtSettingsIdx !== -1 && grid[debtSettingsIdx + 4])
    ? String(grid[debtSettingsIdx + 4][11] || "Proportional").trim()
    : "Proportional";

  const rolloverVehicle = (debtSettingsIdx !== -1 && grid[debtSettingsIdx + 5])
    ? String(grid[debtSettingsIdx + 5][11] || "Any").trim()
    : "Any";

  const lumpSumSchedule = [];
  if (debtLumpSubHeaderIdx !== -1) {
    const dLumpEndIdx = (knownDebtLayout && knownDebtLayout.lumpEndRow)
      ? Math.min(grid.length - 1, knownDebtLayout.lumpEndRow - 1)
      : grid.length - 1;
    for (let r = debtLumpSubHeaderIdx + 1; r <= dLumpEndIdx; r++) {
      lumpSumSchedule.push({
        dateVal: grid[r][10],
        amountVal: grid[r][11],
        targetVal: grid[r][12]
      });
    }
  }

  return {
    cfg,
    accounts: accounts.map(a => Object.assign({}, a)),
    lumpEvents: lumpEvents.map(ev => Object.assign({}, ev)),
    centerLayout,
    dbPensions: dbPensions.map(p => Object.assign({}, p)),
    rawLoans: rawLoans.map(l => Object.assign({}, l)),
    strategy,
    monthlyTopUp,
    rolloverEnabled,
    rolloverAccount,
    rolloverVehicle,
    lumpSumSchedule: lumpSumSchedule.map(item => Object.assign({}, item))
  };
}

function readAccountsConfig_(accountsSheet, snapshot) {
  if (snapshot && snapshot.cfg) return snapshot.cfg;
  const ss = accountsSheet.getParent();
  const tz = ss.getSpreadsheetTimeZone();
  const centerLayout = formatCenterSettingsAndLumps_(accountsSheet);

  const projSettingsCol = accountsSheet.getRange("H2:H3").getValues().map(r => r[0]);
  const drawdownSettingsCol = accountsSheet.getRange(centerLayout.drawdownStartRow, 8, 12, 1).getValues().map(r => r[0]);

  const rawProjLen = Number(projSettingsCol[0]);
  const projLength = (!isNaN(rawProjLen) && rawProjLen >= 1 && rawProjLen <= 720)
    ? Math.round(rawProjLen)
    : 25;

  const rawUnit = String(projSettingsCol[1] || "").trim();
  const projUnit = (rawUnit.toLowerCase() === "months") ? "Months" : "Years";
  const projMonths = (projUnit === "Months") ? projLength : projLength * 12;

  const rawProv = String(drawdownSettingsCol[0] || "ON").trim().toUpperCase();
  const provinceCode = PROVINCE_CODES.includes(rawProv) ? rawProv : "ON";
  const provinceName = TAX_CONFIG_2026.PROVINCES[provinceCode].name;

  const rawLifJur = String(drawdownSettingsCol[1] || "Same as Residence").trim().toUpperCase();
  const lifJurisdiction = (rawLifJur === "SAME AS RESIDENCE" || rawLifJur === "")
    ? provinceCode
    : rawLifJur;

  const parsedB1 = parseLocalBirthDate_(drawdownSettingsCol[2], ss);
  const birthDate = parsedB1 || makeSheetDate_(1978, 5, 15, ss);
  const birthYmdParts = Utilities.formatDate(birthDate, tz, "yyyy-MM-dd").split("-").map(Number);
  const birthYear = birthYmdParts[0];
  const birthMonth = birthYmdParts[1];
  const birthDay = birthYmdParts[2];

  const rawStartAge = Number(drawdownSettingsCol[3]);
  const startAge = (!isNaN(rawStartAge) && rawStartAge >= 50 && rawStartAge <= 95)
    ? Math.round(rawStartAge)
    : 65;

  const rawEndAge = Number(drawdownSettingsCol[4]);
  const endAge = (!isNaN(rawEndAge) && rawEndAge >= startAge && rawEndAge <= 110)
    ? Math.round(rawEndAge)
    : 95;

  const rawFirstYearRule = String(drawdownSettingsCol[5] || "").trim();
  const firstYearZeroMin = (rawFirstYearRule === "No") ? "No" : "Yes";

  const rawDesiredNet = Number(drawdownSettingsCol[6]);
  const desiredAfterTaxIncome = (!isNaN(rawDesiredNet) && rawDesiredNet > 0) ? rawDesiredNet : 0;

  const rawCppBase65 = Number(drawdownSettingsCol[7]);
  const cppBase65 = (!isNaN(rawCppBase65) && rawCppBase65 > 0) ? rawCppBase65 : 0;

  const rawCppAge = Number(drawdownSettingsCol[8]);
  const cppStartAge = (!isNaN(rawCppAge) && rawCppAge >= 60 && rawCppAge <= 70)
    ? Math.round(rawCppAge)
    : 65;

  const rawOasBase65 = Number(drawdownSettingsCol[9]);
  const oasBase65 = (!isNaN(rawOasBase65) && rawOasBase65 > 0) ? rawOasBase65 : 0;

  const rawOasAge = Number(drawdownSettingsCol[10]);
  const oasStartAge = (!isNaN(rawOasAge) && rawOasAge >= 65 && rawOasAge <= 70)
    ? Math.round(rawOasAge)
    : 65;

  const inflationRate = parsePercentInput_(drawdownSettingsCol[11], 0.02, 0.25);

  return {
    projLength,
    projUnit,
    projMonths,
    provinceCode,
    provinceName,
    lifJurisdiction,
    birthDate,
    birthYear,
    birthMonth,
    birthDay,
    startAge,
    endAge,
    firstYearZeroMin,
    desiredAfterTaxIncome,
    cppBase65,
    cppStartAge,
    oasBase65,
    oasStartAge,
    inflationRate
  };
}

function readAccountsAndLumpSums_(accountsSheet, snapshot) {
  if (snapshot && snapshot.accounts && snapshot.lumpEvents) {
    return {
      accounts: snapshot.accounts.map(a => Object.assign({}, a)),
      lumpEvents: snapshot.lumpEvents.map(ev => Object.assign({}, ev)),
      centerLayout: snapshot.centerLayout
    };
  }
  const ss = accountsSheet.getParent();
  const centerLayout = formatCenterSettingsAndLumps_(accountsSheet);

  const lastAccRow = accountsSheet.getLastRow();
  const accounts = [];
  if (lastAccRow >= 2) {
    const inputData = accountsSheet.getRange(2, 1, lastAccRow - 1, 5).getValues();
    inputData.forEach((row, idx) => {
      const hasAnyValue = row.some(cell => cell !== "" && cell !== null);
      if (hasAnyValue) {
        const parsedName = String(row[0] || "").trim() || `Account ${idx + 1}`;
        accounts.push({
          name: parsedName,
          vehicle: String(row[1] || "").trim(),
          startBal: parseCurrencyInput_(row[2]),
          monthlyContrib: parseCurrencyInput_(row[3]),
          annualReturn: parsePercentInput_(row[4], 0, 1.0),
          sourceRow: idx + 2
        });
      }
    });
  }

  const lumpRowCount = Math.max(1, centerLayout.lumpEndRow - centerLayout.lumpStartRow + 1);
  const lumpRawRows = accountsSheet.getRange(centerLayout.lumpStartRow, 7, lumpRowCount, 3).getValues();
  const lumpEvents = [];

  lumpRawRows.forEach((r) => {
    const parsed = parseLumpSumYearMonth_(r[0], ss);
    const amt = parseCurrencyInput_(r[1]);
    const accName = String(r[2] || "").trim();
    if (parsed && amt !== 0 && accName) {
      lumpEvents.push({
        ymStr: parsed.ymStr,
        amount: amt,
        accountName: accName
      });
    }
  });

  return { accounts, lumpEvents, centerLayout };
}

function readDefinedBenefitPensions_(accountsSheet, snapshot) {
  if (snapshot && snapshot.dbPensions) {
    return snapshot.dbPensions.map(p => Object.assign({}, p));
  }
  const lastRow = accountsSheet.getLastRow();
  if (lastRow < 2) return [];

  const rows = accountsSheet.getRange(2, 16, lastRow - 1, 5).getValues();
  const pensions = [];

  rows.forEach((r, idx) => {
    const hasAnyValue = r.some(cell => cell !== "" && cell !== null);
    if (!hasAnyValue) return;

    const name = String(r[0] || "").trim() || `DB Pension ${idx + 1}`;
    const rawStartAge = Math.round(Number(r[1]));
    const startAge = (!isNaN(rawStartAge) && rawStartAge >= 50 && rawStartAge <= 85) ? rawStartAge : 65;
    const annualBenefit = Math.max(0, parseCurrencyInput_(r[2]));
    const bridgeTo65 = Math.max(0, parseCurrencyInput_(r[3]));
    const indexingShare = Math.max(0, parsePercentInput_(r[4], 1.0, 2.0));

    if (annualBenefit > 0 || bridgeTo65 > 0) {
      pensions.push({
        name,
        startAge,
        annualBenefit,
        bridgeTo65,
        indexingShare
      });
    }
  });

  return pensions;
}

function getDebtRolloverByYm_(accountsSheet, ss, snapshot, precomputedSim, now) {
  const spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();
  let strategy;
  let monthlyTopUp;
  let rolloverEnabled;
  let rolloverAccount;
  let rolloverVehicle;
  let lumpSumSchedule;
  let rawLoans;
  let accountsList;

  if (snapshot && snapshot.rawLoans) {
    strategy = snapshot.strategy;
    monthlyTopUp = snapshot.monthlyTopUp;
    rolloverEnabled = (snapshot.rolloverEnabled !== undefined) ? snapshot.rolloverEnabled : true;
    rolloverAccount = snapshot.rolloverAccount || "Proportional";
    rolloverVehicle = snapshot.rolloverVehicle || "Any";
    lumpSumSchedule = snapshot.lumpSumSchedule;
    rawLoans = snapshot.rawLoans;
    accountsList = snapshot.accounts || [];
  } else {
    const layout = formatDebtsSection_(accountsSheet);
    accountsList = readAccountsAndLumpSums_(accountsSheet).accounts;

    const settingsRange = accountsSheet.getRange(layout.settingsHeaderRow + 1, 12, 5, 1).getValues();
    const strategyRaw = String(settingsRange[0][0] || "Avalanche").trim();
    strategy = (strategyRaw.toLowerCase() === "snowball") ? "Snowball" : "Avalanche";
    monthlyTopUp = Math.max(0, parseCurrencyInput_(settingsRange[1][0]));
    const rToggleRaw = String(settingsRange[2][0] || "On").trim().toLowerCase();
    rolloverEnabled = !(rToggleRaw === "off" || rToggleRaw === "no" || rToggleRaw === "false");
    rolloverAccount = String(settingsRange[3][0] || "Proportional").trim();
    rolloverVehicle = String(settingsRange[4][0] || "Any").trim();

    const lumpRowCount = Math.max(1, layout.lumpEndRow - layout.lumpStartRow + 1);
    const lumpRawRows = accountsSheet.getRange(layout.lumpStartRow, 11, lumpRowCount, 3).getValues();
    lumpSumSchedule = lumpRawRows.map(r => ({
      dateVal: r[0],
      amountVal: r[1],
      targetVal: r[2]
    }));

    rawLoans = [];
    if (layout.lastDebtRow >= 2) {
      const debtRows = accountsSheet.getRange(2, 11, layout.lastDebtRow - 1, 4).getValues();
      debtRows.forEach((r) => {
        const name = String(r[0] || "").trim();
        const bal = parseCurrencyInput_(r[1]);
        const minPay = parseCurrencyInput_(r[2]);
        const rate = parsePercentInput_(r[3], 0, 1.0);
        if (name && bal > 0) {
          rawLoans.push({
            name,
            balance: bal,
            minPayment: Math.max(0, minPay),
            rate: Math.max(0, rate)
          });
        }
      });
    }
  }

  const rolloverTarget = { account: rolloverAccount, vehicle: rolloverVehicle };
  const matchEval = evaluateRolloverMatch_(accountsList, rolloverAccount, rolloverVehicle);
  const rolloverByYm = {};

  if (!rolloverEnabled || rawLoans.length === 0 || (matchEval.isTargeted && !matchEval.isValid)) {
    return { rolloverByYm, hasAnyRollover: false, rolloverTarget, matchEval };
  }

  const sim = precomputedSim || simulateDebtPayoff_(rawLoans, strategy, monthlyTopUp, lumpSumSchedule, spreadsheet, now);
  const freedMonthlyPool = sim.totalMin + sim.topUp;
  if (freedMonthlyPool <= 0 || sim.rows.length === 0) {
    return { rolloverByYm, hasAnyRollover: false, rolloverTarget, matchEval };
  }

  const nowRef = now || new Date();
  const startMonthDate = new Date(nowRef.getFullYear(), nowRef.getMonth() + 1, 1);

  let paidOffMonthIdx = -1;
  for (let i = 0; i < sim.rows.length; i++) {
    if (sim.rows[i].remainingDebt <= 0.005) {
      paidOffMonthIdx = i;
      break;
    }
  }
  if (paidOffMonthIdx === -1) {
    return { rolloverByYm, hasAnyRollover: false, rolloverTarget, matchEval };
  }

  for (let m = paidOffMonthIdx; m < 720; m++) {
    const dt = new Date(startMonthDate.getFullYear(), startMonthDate.getMonth() + m, 1);
    const ymKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    rolloverByYm[ymKey] = freedMonthlyPool;
  }

  return { rolloverByYm, hasAnyRollover: true, rolloverTarget, matchEval };
}

function allocateDebtRollover_(accounts, rolloverPool, rolloverTarget, matchEvalIn) {
  const allocations = new Array(accounts.length).fill(0);
  if (!rolloverPool || rolloverPool <= 0 || accounts.length === 0) {
    return allocations;
  }

  const targetAcc = rolloverTarget ? String(rolloverTarget.account || "").trim() : "";
  const targetVeh = rolloverTarget ? String(rolloverTarget.vehicle || "").trim() : "";
  const matchEval = matchEvalIn || evaluateRolloverMatch_(accounts, targetAcc, targetVeh);

  if (matchEval.isTargeted) {
    // Strict match: if no account/vehicle matches, allocate $0 rather than silently misrouting
    if (!matchEval.isValid) {
      return allocations;
    }

    const matchedIndices = matchEval.matchedIndices;
    const totalMatchedBal = matchedIndices.reduce((s, idx) => s + Math.max(0, accounts[idx].startBal), 0);
    if (totalMatchedBal > 0) {
      matchedIndices.forEach((idx) => {
        allocations[idx] += rolloverPool * (Math.max(0, accounts[idx].startBal) / totalMatchedBal);
      });
    } else {
      const evenShare = rolloverPool / matchedIndices.length;
      matchedIndices.forEach((idx) => {
        allocations[idx] += evenShare;
      });
    }
    return allocations;
  }

  // Proportional mode (default TFSA-cap priority + starting-balance proportional split)
  let remaining = rolloverPool;
  const tfsaMonthlyCap = 7000 / 12;

  const tfsaIndices = [];
  accounts.forEach((acc, idx) => {
    const tag = `${acc.name} ${acc.vehicle}`.toUpperCase();
    if (/\bTFSA\b/.test(tag)) {
      tfsaIndices.push(idx);
    }
  });

  if (tfsaIndices.length > 0) {
    if (accounts.length === tfsaIndices.length) {
      const perTfsa = remaining / tfsaIndices.length;
      tfsaIndices.forEach(idx => { allocations[idx] += perTfsa; });
      return allocations;
    }

    const perTfsaCap = tfsaMonthlyCap / tfsaIndices.length;
    tfsaIndices.forEach((idx) => {
      const addAmt = Math.min(remaining, perTfsaCap);
      allocations[idx] += addAmt;
      remaining -= addAmt;
    });
  }

  if (remaining > 0.0001) {
    const totalStartBal = accounts.reduce((s, a) => s + Math.max(0, a.startBal), 0);
    if (totalStartBal > 0) {
      accounts.forEach((acc, idx) => {
        const share = Math.max(0, acc.startBal) / totalStartBal;
        allocations[idx] += remaining * share;
      });
    } else {
      const evenShare = remaining / accounts.length;
      for (let i = 0; i < accounts.length; i++) {
        allocations[i] += evenShare;
      }
    }
  }

  return allocations;
}

/**
 * Tier 2 Step A: shared, pure helpers (no sheet I/O, no rendering).
 */
function firstDrawdownYear_(cfg) {
  const isBornJan1 = (cfg.birthMonth === 1 && cfg.birthDay === 1);
  return cfg.birthYear + cfg.startAge + (isBornJan1 ? 0 : 1);
}
function infFactorFor_(cfg, calYear, baseCalendarYear) {
  const yearsFromBase = Math.max(0, calYear - baseCalendarYear);
  return Math.pow(1 + cfg.inflationRate, yearsFromBase);
}
function sampleRollover_(accounts, debtModel) {
  const hasAnyRollover = debtModel ? !!debtModel.hasAnyRollover : false;
  const rolloverTarget = debtModel ? debtModel.rolloverTarget : null;
  return hasAnyRollover
    ? allocateDebtRollover_(accounts, 1000, rolloverTarget, debtModel ? debtModel.matchEval : null)
    : new Array(accounts.length).fill(0);
}
function assignProjectionLayout_(accounts, lumpEvents, debtModel) {
  const accountsWithLumps = new Set((lumpEvents || []).map(ev => ev.accountName.toLowerCase()));
  const sampleRolloverAllocs = sampleRollover_(accounts, debtModel);
  let colCursor = 2;
  accounts.forEach((acc, idx) => {
    acc.startCol = colCursor;
    acc.hasLump = accountsWithLumps.has(acc.name.toLowerCase());
    acc.receivesRollover = sampleRolloverAllocs[idx] > 0;
    acc.hasCashFlowCol = (acc.monthlyContrib > 0) || acc.hasLump || acc.receivesRollover;
    acc.width = acc.hasCashFlowCol ? 3 : 2;
    acc.balCol = colCursor;
    acc.contribCol = acc.hasCashFlowCol ? colCursor + 1 : null;
    acc.growthCol = acc.hasCashFlowCol ? colCursor + 2 : colCursor + 1;
    acc.endCol = colCursor + acc.width - 1;
    colCursor += acc.width;
  });
  const totBalCol = colCursor;
  const chartContribCol = totBalCol + 2;
  const chartGrowthCol = totBalCol + 3;
  const totalCols = chartGrowthCol;
  return { totBalCol, chartContribCol, chartGrowthCol, totalCols, accountsWithLumps, sampleRolloverAllocs };
}
