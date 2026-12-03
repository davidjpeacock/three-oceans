/**
 * ============================================================================
 * Three Oceans — Canadian Retirement & Debt Wayfinder
 * File:    ProjectionEngine.gs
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

function buildProjectionSheet(snapshot, inner, debtModelIn) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const opts = inner || {};
  const viewport = opts.skipViewport ? null : captureViewport_(ss);
  const setupSheet = opts.skipEnsure ? ss.getSheetByName("Setup") : ensureSetupSheet_(ss);
  const snap = snapshot || readSetupSnapshot_(setupSheet);

  const debtModel = debtModelIn || computeDebtModel(snap, ss);
  const projection = buildProjectionData(snap, debtModel, debtModel.now);
  if (projection.empty) return projection;

  const projSheet = renderProjectionSheet(ss, projection);

  if (!opts.skipFlush) SpreadsheetApp.flush();
  projSheet.autoResizeColumns(1, projection.totalCols);
  for (let c = 1; c <= projection.totalCols; c++) { projSheet.setColumnWidth(c, projSheet.getColumnWidth(c) + 14); }
  if (!opts.skipOrdering) enforceSheetOrder_(ss);
  if (!opts.skipViewport) restoreViewport_(ss, viewport);
  return projection;
}


/** Tier 2 Step C: render an already-computed projection. No model math here. */
function renderProjectionSheet(ss, projection) {
  const {
    accounts, totalMonths, totalCols, totBalCol, chartContribCol, chartGrowthCol,
    row1Headers, row2Headers, gridValues
  } = projection;
  let projSheet = ss.getSheetByName("Projection");
  if (!projSheet) {
    projSheet = ss.insertSheet("Projection");
  } else {
    projSheet.clear();
  }
  projSheet.setFrozenRows(0);
  projSheet.setFrozenColumns(0);

  projSheet.getRange(1, 1, 2, totalCols)
    .setValues([row1Headers, row2Headers])
    .setFontWeight("bold")
    .setHorizontalAlignment("left");
  projSheet.getRange(2, 1, 1, totalCols).setFontStyle("italic");

  const dataStartRow = 3;
  const lastDataRow = dataStartRow + totalMonths - 1;

  projSheet.getRange(dataStartRow, 1, totalMonths, totalCols).setValues(gridValues);
  projSheet.getRange(dataStartRow, 1, totalMonths, 1)
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setBackground("#DCE7F3");
  projSheet.getRange(dataStartRow, 2, totalMonths, totBalCol - 1).setNumberFormat("$#,##0.00");
  projSheet.getRange(dataStartRow, chartContribCol, totalMonths, 2).setNumberFormat("$#,##0.00");

  projSheet.getRange(1, 1, 2, 1).setBackground("#C5D7EB");
  accounts.forEach((acc, idx) => {
    const isBlue = (idx % 2 === 1);
    projSheet.getRange(1, acc.startCol, totalMonths + 2, acc.width)
      .setBackground(isBlue ? "#DCE7F3" : "#FFFFFF");
    projSheet.getRange(1, acc.startCol, 2, acc.width)
      .setBackground(isBlue ? "#C5D7EB" : "#EDF2F7");
  });

  const totIsBlue = (accounts.length % 2 === 1);
  projSheet.getRange(1, totBalCol, totalMonths + 2, 1)
    .setBackground(totIsBlue ? "#DCE7F3" : "#FFFFFF");
  projSheet.getRange(1, totBalCol, 2, 1)
    .setBackground(totIsBlue ? "#C5D7EB" : "#EDF2F7");

  const dividerCols = [1, ...accounts.map(a => a.endCol), totBalCol];
  applyTableGroupBorders_(projSheet, 1, 2, lastDataRow, dividerCols);

  const borderColor = "#455A64";
  const thick = SpreadsheetApp.BorderStyle.SOLID_THICK;
  projSheet.getRange(1, totBalCol, lastDataRow, 1)
    .setBorder(null, true, null, true, false, false, borderColor, thick);

  projSheet.getRange(1, chartContribCol, totalMonths + 2, 2)
    .setBackground("#F8FAFC")
    .setBorder(true, true, true, true, false, false, borderColor, thick);
  projSheet.getRange(1, chartContribCol, 2, 2)
    .setBackground("#E2E8F0")
    .setBorder(true, true, true, true, false, false, borderColor, thick);

  projSheet.setFrozenRows(2);
  projSheet.setFrozenColumns(1);

  let projChartSheet = ss.getSheetByName("Projection Charts");
  if (!projChartSheet) {
    projChartSheet = ss.insertSheet("Projection Charts");
  } else {
    projChartSheet.clear();
    projChartSheet.getCharts().forEach(c => projChartSheet.removeChart(c));
  }

  const monthDomainRange = projSheet.getRange(1, 1, totalMonths + 2, 1);

  const seriesOptions = {};
  accounts.forEach((acc, idx) => {
    seriesOptions[idx] = { labelInLegend: acc.name };
  });
  seriesOptions[accounts.length] = { labelInLegend: "Total Portfolio" };

  const chart1Builder = projChartSheet.newChart()
    .setChartType(Charts.ChartType.AREA)
    .addRange(monthDomainRange)
    .setNumHeaders(2)
    .setOption("useFirstColumnAsDomain", true)
    .setOption("isStacked", false)
    .setOption("areaOpacity", 0.25)
    .setOption("lineWidth", 2)
    .setOption("series", seriesOptions)
    .setOption("title", "1. Portfolio Growth Projection")
    .setOption("titleTextStyle", { fontSize: 15, bold: true, color: "#1E293B" })
    .setOption("legend", { position: "top", textStyle: { fontSize: 12 } })
    .setOption("hAxis", { title: "Month", slantedText: true, gridlines: { color: "#E2E8F0" } })
    .setOption("vAxis", { title: "Balance ($)", format: "$#,##0", minValue: 0, gridlines: { color: "#E2E8F0" } })
    .setOption("width", 1150)
    .setOption("height", 560)
    .setPosition(2, 2, 0, 0);

  accounts.forEach((acc) => {
    chart1Builder.addRange(projSheet.getRange(1, acc.balCol, totalMonths + 2, 1));
  });
  chart1Builder.addRange(projSheet.getRange(1, totBalCol, totalMonths + 2, 1));

  const contribRange = projSheet.getRange(1, chartContribCol, totalMonths + 2, 1);
  const growthRange = projSheet.getRange(1, chartGrowthCol, totalMonths + 2, 1);

  const chart2 = projChartSheet.newChart()
    .setChartType(Charts.ChartType.COLUMN)
    .addRange(monthDomainRange)
    .addRange(contribRange)
    .addRange(growthRange)
    .setNumHeaders(2)
    .setOption("useFirstColumnAsDomain", true)
    .setOption("isStacked", true)
    .setOption("series", {
      0: { color: "#0D9488", labelInLegend: "Monthly Contributions" },
      1: { color: "#1565C0", labelInLegend: "Monthly Investment Growth" }
    })
    .setOption("title", "2. Monthly Contributions vs. Monthly Investment Growth")
    .setOption("titleTextStyle", { fontSize: 15, bold: true, color: "#1E293B" })
    .setOption("legend", { position: "top", textStyle: { fontSize: 12 } })
    .setOption("hAxis", { title: "Month", slantedText: true, gridlines: { color: "#E2E8F0" } })
    .setOption("vAxis", { title: "Monthly Amount ($)", format: "$#,##0", minValue: 0, gridlines: { color: "#E2E8F0" } })
    .setOption("width", 1150)
    .setOption("height", 560)
    .setPosition(31, 2, 0, 0)
    .build();

  projChartSheet.insertChart(chart1Builder.build());
  projChartSheet.insertChart(chart2);


  return projSheet;
}


/**
 * Tier 2 Step C: pure projection model. No SpreadsheetApp, no rendering.
 */
function buildProjectionData(snapshot, debtModel, now) {
  const snap = snapshot || {};
  const cfg = snap.cfg || {};
  const accounts = (snap.accounts || []).map(a => Object.assign({}, a));
  const lumpEvents = (snap.lumpEvents || []).map(ev => Object.assign({}, ev));
  const out = { empty: accounts.length === 0, cfg, accounts, lumpEvents, dataStartRow: 3 };
  if (accounts.length === 0) return out;

  const rolloverByYm = debtModel ? (debtModel.rolloverByYm || {}) : {};
  const rolloverTarget = debtModel ? debtModel.rolloverTarget : null;
  const matchEval = debtModel ? debtModel.matchEval : null;
  const hasAnyRollover = debtModel ? !!debtModel.hasAnyRollover : false;
  const dm = { hasAnyRollover, rolloverTarget, matchEval };

  const lumpByYmAndAcc = {};
  lumpEvents.forEach((ev) => {
    const accKey = ev.accountName.toLowerCase();
    if (!lumpByYmAndAcc[ev.ymStr]) { lumpByYmAndAcc[ev.ymStr] = {}; }
    lumpByYmAndAcc[ev.ymStr][accKey] = (lumpByYmAndAcc[ev.ymStr][accKey] || 0) + ev.amount;
  });

  const nowRef = now || (debtModel && debtModel.now) || new Date();
  const startMonthDate = new Date(nowRef.getFullYear(), nowRef.getMonth() + 1, 1);
  const firstDrawdownYear = firstDrawdownYear_(cfg);
  const targetJanDate = new Date(firstDrawdownYear, 0, 1);
  const monthsToDrawdown = Math.max(0, (targetJanDate.getFullYear() - startMonthDate.getFullYear()) * 12 + (targetJanDate.getMonth() - startMonthDate.getMonth()));
  const totalMonths = Math.max(cfg.projMonths, monthsToDrawdown + 1);

  const { totBalCol, chartContribCol, chartGrowthCol, totalCols } = assignProjectionLayout_(accounts, lumpEvents, dm);

  const row1Headers = ["Month"]; const row2Headers = ["Date"];
  accounts.forEach((acc) => {
    row1Headers.push(acc.name); row2Headers.push("Balance");
    if (acc.hasCashFlowCol) { row1Headers.push(acc.vehicle); row2Headers.push((acc.hasLump || acc.receivesRollover) ? "Net Cash Flow" : "Monthly Contrib"); }
    row1Headers.push(`${(acc.annualReturn * 100).toFixed(2)}%`); row2Headers.push("Monthly Growth");
  });
  row1Headers.push("Total Portfolio"); row2Headers.push("Combined Balance");
  row1Headers.push("", "Monthly Cash Flow", "Monthly Growth"); row2Headers.push("", "Monthly Contributions", "Monthly Investment Growth");

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const runningBals = accounts.map(a => a.startBal);
  const monthlyRates = accounts.map(a => Math.pow(1 + a.annualReturn, 1 / 12) - 1);

  const gridValues = new Array(totalMonths);
  const months = new Array(totalMonths);
  for (let m = 0; m < totalMonths; m++) {
    const d = new Date(startMonthDate.getFullYear(), startMonthDate.getMonth() + m, 1);
    const label = `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
    const ymKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const monthLumps = lumpByYmAndAcc[ymKey] || {};
    const monthRolloverPool = rolloverByYm[ymKey] || 0;
    const rolloverAllocs = allocateDebtRollover_(accounts, monthRolloverPool, rolloverTarget, debtModel.matchEval);

    const rowArr = new Array(totalCols).fill("");
    rowArr[0] = label;

    let combinedEndBal = 0;
    let combinedNetFlow = 0;
    let combinedGrowth = 0;

    for (let i = 0; i < accounts.length; i++) {
      const acc = accounts[i];
      const startB = runningBals[i];
      const baseContrib = acc.monthlyContrib + rolloverAllocs[i];
      const lumpDelta = monthLumps[acc.name.toLowerCase()] || 0;

      const effectiveBase = Math.max(0, startB + baseContrib + lumpDelta);
      const actualNetFlow = effectiveBase - startB;
      const growth = effectiveBase * monthlyRates[i];
      const endB = effectiveBase + growth;

      runningBals[i] = endB;
      combinedEndBal += endB;
      combinedNetFlow += actualNetFlow;
      combinedGrowth += growth;

      let c = acc.startCol - 1;
      rowArr[c++] = endB;
      if (acc.hasCashFlowCol) {
        rowArr[c++] = actualNetFlow;
      }
      rowArr[c] = growth;
    }

    rowArr[totBalCol - 1] = combinedEndBal;
    rowArr[chartContribCol - 1] = combinedNetFlow;
    rowArr[chartGrowthCol - 1] = combinedGrowth;
    gridValues[m] = rowArr;
    months[m] = { label, ymKey, row: rowArr, combinedEndBal, combinedNetFlow, combinedGrowth };
  }



  const totalMonthsCount = totalMonths;
  const matchingJanIndex = months.findIndex(mm => mm.label.includes("January " + firstDrawdownYear));
  const matchingMonth = (matchingJanIndex !== -1) ? months[matchingJanIndex] : months[totalMonthsCount - 1];
  return Object.assign(out, {
    debtModel, totalMonths, startMonthDate, firstDrawdownYear, monthsToDrawdown,
    totBalCol, chartContribCol, chartGrowthCol, totalCols, row1Headers, row2Headers, gridValues, months,
    matchingJanIndex, matchingMonth, matchingProjRowFallback: totalMonthsCount - 1, projLastRowEquivalent: 2 + totalMonthsCount
  });
}

/**
 * Assign Projection column layout. Shared by Projection and Drawdown.
 */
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
