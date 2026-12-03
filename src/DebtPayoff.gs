/**
 * ============================================================================
 * Three Oceans — Canadian Retirement & Debt Wayfinder
 * File:    DebtPayoff.gs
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

function simulateDebtPayoff_(rawLoans, strategy, monthlyTopUp, lumpSumSchedule, spreadsheet, now) {
  const ss = spreadsheet || SpreadsheetApp.getActiveSpreadsheet();
  const loans = rawLoans.map(l => ({
    name: l.name,
    initialBalance: l.balance,
    balance: l.balance,
    minPayment: l.minPayment,
    rate: l.rate,
    totalInterestPaid: 0
  }));

  const strat = String(strategy || "Avalanche").trim().toLowerCase();
  if (strat === "snowball") {
    loans.sort((a, b) => a.balance - b.balance);
  } else {
    loans.sort((a, b) => b.rate - a.rate);
  }

  const totalMin = loans.reduce((sum, l) => sum + l.minPayment, 0);
  const topUp = Math.max(0, Number(monthlyTopUp) || 0);
  const effectiveBudget = totalMin + topUp;

  const lumpEntriesByYm = {};
  const validEntries = [];
  (lumpSumSchedule || []).forEach((item) => {
    const parsed = parseLumpSumYearMonth_(item.dateVal, ss);
    const amt = Math.max(0, parseCurrencyInput_(item.amountVal));
    const rawTarget = String(item.targetVal || "").trim();
    const isStrategyTarget = !rawTarget || rawTarget.toLowerCase() === "active strategy";
    if (parsed && amt > 0) {
      if (!lumpEntriesByYm[parsed.ymStr]) {
        lumpEntriesByYm[parsed.ymStr] = [];
      }
      lumpEntriesByYm[parsed.ymStr].push({
        amount: amt,
        targetName: isStrategyTarget ? "" : rawTarget
      });
      validEntries.push({
        ymStr: parsed.ymStr,
        amount: amt,
        targetLabel: isStrategyTarget ? "" : rawTarget
      });
    }
  });
  validEntries.sort((a, b) => a.ymStr.localeCompare(b.ymStr));

  const totalWindfallScheduled = validEntries.reduce((s, e) => s + e.amount, 0);

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  const nowRef = now || new Date();
  const startMonthDate = new Date(nowRef.getFullYear(), nowRef.getMonth() + 1, 1);

  const d = loans.map(l => l.balance);
  let activeCount = loans.length;
  let month = 0;
  let cumulativeInterest = 0;
  const rows = [];

  while (activeCount > 0 && month < 360) {
    const dt = new Date(startMonthDate.getFullYear(), startMonthDate.getMonth() + month, 1);
    const label = `${monthNames[dt.getMonth()]} ${dt.getFullYear()}`;
    const ymKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    month++;

    const monthLumps = lumpEntriesByYm[ymKey] || [];
    let generalWindfall = 0;
    const targetedWindfalls = [];

    monthLumps.forEach((entry) => {
      if (entry.targetName) {
        targetedWindfalls.push({ targetName: entry.targetName.toLowerCase(), amount: entry.amount });
      } else {
        generalWindfall += entry.amount;
      }
    });

    let pool = effectiveBudget + generalWindfall;
    const interestArr = new Array(loans.length).fill(0);
    const paymentArr = new Array(loans.length).fill(0);

    for (let c = 0; c < loans.length; c++) {
      if (d[c] > 0.005) {
        interestArr[c] = d[c] * (loans[c].rate / 12);
        const minDue = Math.min(d[c] + interestArr[c], loans[c].minPayment);
        paymentArr[c] = minDue;
        pool -= minDue;
      } else {
        d[c] = 0;
      }
    }

    targetedWindfalls.forEach((tw) => {
      const targetIdx = loans.findIndex(l => l.name.toLowerCase() === tw.targetName);
      if (targetIdx !== -1 && d[targetIdx] > 0.005) {
        const remainingOwed = Math.max(0, (d[targetIdx] + interestArr[targetIdx]) - paymentArr[targetIdx]);
        const applied = Math.min(remainingOwed, tw.amount);
        paymentArr[targetIdx] += applied;
        pool += (tw.amount - applied);
      } else {
        pool += tw.amount;
      }
    });

    // Snapshot each loan's total obligation for the month. Cascading overage
    // can settle the same loan more than once, so d[c] must not re-add interest.
    const owedArr = d.map((balance, c) => balance + interestArr[c]);

    let firstPass = true;
    while ((pool > 0.0001 || firstPass) && activeCount > 0) {
      for (let c = 0; c < loans.length; c++) {
        if (pool > 0.0001 && d[c] > 0.005) {
          paymentArr[c] += pool;
          pool = 0;
        }
      }
      for (let c = 0; c < loans.length; c++) {
        if (d[c] > 0.005) {
          const totalOwed = owedArr[c];
          if (paymentArr[c] < totalOwed - 0.005) {
            d[c] = totalOwed - paymentArr[c];
          } else {
            const overage = paymentArr[c] - totalOwed;
            paymentArr[c] = totalOwed;
            d[c] = 0;
            activeCount--;
            pool += overage;
          }
        }
      }
      firstPass = false;
    }

    let monthPaySum = 0;
    let monthPrincSum = 0;
    let monthIntSum = 0;
    let monthEndBalSum = 0;

    const perLoan = loans.map((loan, c) => {
      const paid = paymentArr[c];
      const intPaid = interestArr[c];
      const princPaid = Math.max(0, paid - intPaid);
      const endBal = Math.max(0, d[c]);
      loan.balance = endBal;
      loan.totalInterestPaid += intPaid;

      monthPaySum += paid;
      monthPrincSum += princPaid;
      monthIntSum += intPaid;
      monthEndBalSum += endBal;

      return { paid, princPaid, intPaid, endBal };
    });

    cumulativeInterest += monthIntSum;

    rows.push({
      label,
      perLoan,
      totalPayment: monthPaySum,
      totalPrincipal: monthPrincSum,
      totalInterest: monthIntSum,
      cumulativeInterest,
      remainingDebt: monthEndBalSum
    });

    if (monthEndBalSum <= 0.005) break;
  }

  const finalLabel = rows.length > 0 ? rows[rows.length - 1].label : "N/A";
  return {
    loans,
    rows,
    totalMin,
    topUp,
    effectiveBudget,
    validEntries,
    totalWindfallScheduled,
    monthsToPayoff: rows.length,
    payoffDateLabel: finalLabel,
    totalInterestPaid: cumulativeInterest
  };
}

function buildDebtPayoffSheet(snapshot, inner, debtModelIn) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const opts = inner || {};
  const viewport = opts.skipViewport ? null : captureViewport_(ss);
  const setupSheet = opts.skipEnsure ? ss.getSheetByName("Setup") : ensureSetupSheet_(ss);
  const snap = snapshot || readSetupSnapshot_(setupSheet);

  let strategy;
  let monthlyTopUp;
  let rolloverEnabled;
  let rolloverAccount;
  let rolloverVehicle;
  let lumpSumSchedule;
  let rawLoans;
  let activeAccounts;

  if (snap && snap.rawLoans) {
    strategy = snap.strategy;
    monthlyTopUp = snap.monthlyTopUp;
    rolloverEnabled = (snap.rolloverEnabled !== undefined) ? snap.rolloverEnabled : true;
    rolloverAccount = snap.rolloverAccount || "Proportional";
    rolloverVehicle = snap.rolloverVehicle || "Any";
    lumpSumSchedule = snap.lumpSumSchedule;
    rawLoans = snap.rawLoans;
    activeAccounts = snap.accounts || [];
  } else {
    const layout = formatDebtsSection_(setupSheet);
    activeAccounts = readAccountsAndLumpSums_(setupSheet).accounts;

    const settingsRange = setupSheet.getRange(layout.settingsHeaderRow + 1, 12, 5, 1).getValues();
    const strategyRaw = String(settingsRange[0][0] || "Avalanche").trim();
    strategy = (strategyRaw.toLowerCase() === "snowball") ? "Snowball" : "Avalanche";
    monthlyTopUp = Math.max(0, parseCurrencyInput_(settingsRange[1][0]));
    const rToggleRaw = String(settingsRange[2][0] || "On").trim().toLowerCase();
    rolloverEnabled = !(rToggleRaw === "off" || rToggleRaw === "no" || rToggleRaw === "false");
    rolloverAccount = String(settingsRange[3][0] || "Proportional").trim();
    rolloverVehicle = String(settingsRange[4][0] || "Any").trim();

    const lumpRowCount = Math.max(1, layout.lumpEndRow - layout.lumpStartRow + 1);
    const lumpRawRows = setupSheet.getRange(layout.lumpStartRow, 11, lumpRowCount, 3).getValues();
    lumpSumSchedule = lumpRawRows.map(r => ({
      dateVal: r[0],
      amountVal: r[1],
      targetVal: r[2]
    }));

    rawLoans = [];
    if (layout.lastDebtRow >= 2) {
      const debtRows = setupSheet.getRange(2, 11, layout.lastDebtRow - 1, 4).getValues();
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

  if (rawLoans.length === 0) {
    if (!opts.skipOrdering) enforceSheetOrder_(ss);
    if (!opts.skipViewport) restoreViewport_(ss, viewport);
    return;
  }

  let debtSheet = ss.getSheetByName("Debt Payoff");
  if (!debtSheet) {
    debtSheet = ss.insertSheet("Debt Payoff");
  } else {
    debtSheet.clear();
  }
  debtSheet.setFrozenRows(0);
  debtSheet.setFrozenColumns(0);

  // Tier 2 Step B: reuse precomputed debt model when provided (no behavior change otherwise)
  const debtModel = debtModelIn || null;
  const sim = debtModel ? debtModel.sim : simulateDebtPayoff_(rawLoans, strategy, monthlyTopUp, lumpSumSchedule, ss);
  const baselineSim = debtModel ? debtModel.baselineSim : simulateDebtPayoff_(rawLoans, strategy, 0, [], ss);

  const interestSaved = Math.max(0, baselineSim.totalInterestPaid - sim.totalInterestPaid);
  const monthsSaved = Math.max(0, baselineSim.monthsToPayoff - sim.monthsToPayoff);

  let lumpNote = "Lump Sums: $0";
  if (sim.validEntries.length === 1) {
    const e = sim.validEntries[0];
    const tgtSuffix = e.targetLabel ? ` -> ${e.targetLabel}` : "";
    lumpNote = `Lump Sum: $${Math.round(e.amount).toLocaleString()} (${e.ymStr}${tgtSuffix})`;
  } else if (sim.validEntries.length > 1) {
    const entriesSummary = sim.validEntries
      .map(e => e.targetLabel ? `${e.ymStr} -> ${e.targetLabel}` : e.ymStr)
      .join(", ");
    lumpNote = `Lump Sums (${sim.validEntries.length}): $${Math.round(sim.totalWindfallScheduled).toLocaleString()} (${entriesSummary})`;
  }

  const matchEval = debtModel ? debtModel.matchEval : evaluateRolloverMatch_(activeAccounts, rolloverAccount, rolloverVehicle);
  let rolloverBanner = "Rollover: Off";
  if (rolloverEnabled) {
    rolloverBanner = matchEval.isValid
      ? `Rollover: On (${matchEval.displayDesc})`
      : `Rollover: On (Unmatched: ${matchEval.mismatchDesc})`;
  }

  const bannerCells = [
    `Strategy: ${strategy}`,
    `Monthly Top-Up: +$${Math.round(sim.topUp).toLocaleString()}/mo`,
    `Total Minimums: $${Math.round(sim.totalMin).toLocaleString()}/mo`,
    rolloverBanner,
    lumpNote,
    `Debt-Free: ${sim.payoffDateLabel} (${sim.monthsToPayoff} mos)`,
    `Total Interest: $${Math.round(sim.totalInterestPaid).toLocaleString()}`,
    `Saved vs. Minimums: $${Math.round(interestSaved).toLocaleString()} (${monthsSaved} mos faster)`
  ];
  debtSheet.getRange(1, 1, 1, bannerCells.length)
    .setValues([bannerCells])
    .setFontWeight("bold")
    .setBackground("#EDF2F7");

  if (rolloverEnabled && !matchEval.isValid) {
    debtSheet.getRange(1, 4).setBackground("#FADBD8");
  }

  let colCursor = 2;
  const loanCols = sim.loans.map((loan) => {
    const startCol = colCursor;
    const endCol = colCursor + 3;
    colCursor += 4;
    return { loan, startCol, endCol };
  });

  const totStartCol = colCursor;
  const totEndCol = totStartCol + 4;
  const mainTableTotalCols = totEndCol;
  const baselineCol = mainTableTotalCols + 2;
  const totalSheetCols = baselineCol;

  const headerTopRow = 3;
  const headerSubRow = 4;
  const dataStartRow = 5;
  const numMonths = sim.rows.length;
  const lastDataRow = dataStartRow + numMonths - 1;

  const row3 = new Array(totalSheetCols).fill("");
  const row4 = new Array(totalSheetCols).fill("");

  row3[0] = "Month";
  row4[0] = "Date";

  loanCols.forEach(({ loan, startCol }, idx) => {
    const c = startCol - 1;
    const priorityTag = (idx === 0) ? " [Target #1]" : "";
    row3[c] = `${loan.name}${priorityTag}`;
    row4[c] = "Payment";
    row3[c + 1] = `Min: $${Math.round(loan.minPayment).toLocaleString()}`;
    row4[c + 1] = "Principal";
    row3[c + 2] = "Interest";
    row4[c + 2] = "Paid";
    row3[c + 3] = `${(loan.rate * 100).toFixed(2)}% APR`;
    row4[c + 3] = "End Bal";
  });

  const tc = totStartCol - 1;
  row3[tc] = "Total Payment";        row4[tc] = "Monthly Outflow";
  row3[tc + 1] = "Total Principal";  row4[tc + 1] = "Debt Reduced";
  row3[tc + 2] = "Total Interest";   row4[tc + 2] = "Monthly Cost";
  row3[tc + 3] = "Cumulative Int.";  row4[tc + 3] = "Running Total";
  row3[tc + 4] = "Remaining Debt";   row4[tc + 4] = "Total Balance";

  row3[baselineCol - 1] = "Minimums Only";
  row4[baselineCol - 1] = "Baseline Balance";

  debtSheet.getRange(headerTopRow, 1, 2, totalSheetCols)
    .setValues([row3, row4])
    .setFontWeight("bold")
    .setHorizontalAlignment("left");
  debtSheet.getRange(headerSubRow, 1, 1, totalSheetCols).setFontStyle("italic");

  const outputGrid = new Array(numMonths);
  for (let m = 0; m < numMonths; m++) {
    const r = sim.rows[m];
    const rowArr = new Array(totalSheetCols).fill("");
    rowArr[0] = r.label;

    r.perLoan.forEach((p, idx) => {
      const c = loanCols[idx].startCol - 1;
      rowArr[c] = p.paid;
      rowArr[c + 1] = p.princPaid;
      rowArr[c + 2] = p.intPaid;
      rowArr[c + 3] = p.endBal;
    });

    rowArr[tc] = r.totalPayment;
    rowArr[tc + 1] = r.totalPrincipal;
    rowArr[tc + 2] = r.totalInterest;
    rowArr[tc + 3] = r.cumulativeInterest;
    rowArr[tc + 4] = r.remainingDebt;

    rowArr[baselineCol - 1] = (m < baselineSim.rows.length)
      ? baselineSim.rows[m].remainingDebt
      : 0;

    outputGrid[m] = rowArr;
  }

  debtSheet.getRange(dataStartRow, 1, numMonths, totalSheetCols).setValues(outputGrid);

  debtSheet.getRange(dataStartRow, 1, numMonths, 1)
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setBackground("#DCE7F3");

  debtSheet.getRange(dataStartRow, 2, numMonths, totalSheetCols - 1)
    .setFontWeight("normal")
    .setNumberFormat("$#,##0.00");

  debtSheet.getRange(headerTopRow, 1, 2, 1).setBackground("#C5D7EB");

  loanCols.forEach(({ startCol }, idx) => {
    const isBlue = (idx % 2 === 1);
    debtSheet.getRange(headerTopRow, startCol, numMonths + 2, 4)
      .setBackground(isBlue ? "#DCE7F3" : "#FFFFFF");
    debtSheet.getRange(headerTopRow, startCol, 2, 4)
      .setBackground(isBlue ? "#C5D7EB" : "#EDF2F7");
  });

  const totIsBlue = (loanCols.length % 2 === 1);
  debtSheet.getRange(headerTopRow, totStartCol, numMonths + 2, 5)
    .setBackground(totIsBlue ? "#DCE7F3" : "#FFFFFF");
  debtSheet.getRange(headerTopRow, totStartCol, 2, 5)
    .setBackground(totIsBlue ? "#C5D7EB" : "#EDF2F7");

  const groupEndCols = [1, ...loanCols.map(lc => lc.endCol), totEndCol];
  applyTableGroupBorders_(debtSheet, headerTopRow, headerSubRow, lastDataRow, groupEndCols);

  const borderColor = "#455A64";
  const thick = SpreadsheetApp.BorderStyle.SOLID_THICK;
  debtSheet.getRange(headerTopRow, baselineCol, numMonths + 2, 1)
    .setBackground("#F8FAFC")
    .setBorder(true, true, true, true, false, false, borderColor, thick);
  debtSheet.getRange(headerTopRow, baselineCol, 2, 1)
    .setBackground("#E2E8F0")
    .setBorder(true, true, true, true, false, false, borderColor, thick);

  debtSheet.setFrozenRows(4);
  debtSheet.setFrozenColumns(1);

  buildDebtCharts_(ss, debtSheet, headerSubRow, numMonths, loanCols, totStartCol, baselineCol, strategy);

  if (!opts.skipFlush) SpreadsheetApp.flush();
  debtSheet.autoResizeColumns(1, totalSheetCols);
  for (let c = 1; c <= totalSheetCols; c++) {
    debtSheet.setColumnWidth(c, debtSheet.getColumnWidth(c) + 14);
  }
  if (!opts.skipOrdering) enforceSheetOrder_(ss);
  if (!opts.skipViewport) restoreViewport_(ss, viewport);
}

function buildDebtCharts_(ss, debtSheet, headerSubRow, numMonths, loanCols, totStartCol, baselineCol, strategy) {
  let chartSheet = ss.getSheetByName("Debt Charts");
  if (!chartSheet) {
    chartSheet = ss.insertSheet("Debt Charts");
  } else {
    chartSheet.clear();
    chartSheet.getCharts().forEach(c => chartSheet.removeChart(c));
  }

  const monthRange = debtSheet.getRange(headerSubRow, 1, numMonths + 1, 1);

  const c1Series = {};
  loanCols.forEach(({ loan }, idx) => {
    c1Series[idx] = {
      type: "area",
      areaOpacity: 0.18,
      lineWidth: 2,
      labelInLegend: loan.name
    };
  });
  c1Series[loanCols.length] = {
    type: "line",
    color: "#1E293B",
    lineWidth: 3,
    labelInLegend: `Remaining Debt (${strategy})`
  };
  c1Series[loanCols.length + 1] = {
    type: "line",
    color: "#94A3B8",
    lineWidth: 2,
    lineDashStyle: [5, 5],
    labelInLegend: "Minimums-Only Baseline"
  };

  const chart1Builder = chartSheet.newChart()
    .setChartType(Charts.ChartType.COMBO)
    .addRange(monthRange)
    .setNumHeaders(1)
    .setOption("useFirstColumnAsDomain", true)
    .setOption("isStacked", false)
    .setOption("series", c1Series)
    .setOption("title", `1. ${strategy} Debt Payoff Trajectory vs. Minimums-Only Baseline`)
    .setOption("titleTextStyle", { fontSize: 15, bold: true, color: "#1E293B" })
    .setOption("legend", { position: "top", textStyle: { fontSize: 12 } })
    .setOption("hAxis", { title: "Month", slantedText: true, gridlines: { color: "#E2E8F0" } })
    .setOption("vAxis", { title: "Balance ($)", format: "$#,##0", minValue: 0, gridlines: { color: "#E2E8F0" } })
    .setOption("width", 1150)
    .setOption("height", 560)
    .setPosition(2, 2, 0, 0);

  loanCols.forEach(({ endCol }) => {
    chart1Builder.addRange(debtSheet.getRange(headerSubRow, endCol, numMonths + 1, 1));
  });
  chart1Builder.addRange(debtSheet.getRange(headerSubRow, totStartCol + 4, numMonths + 1, 1));
  chart1Builder.addRange(debtSheet.getRange(headerSubRow, baselineCol, numMonths + 1, 1));

  const princRange = debtSheet.getRange(headerSubRow, totStartCol + 1, numMonths + 1, 1);
  const intRange = debtSheet.getRange(headerSubRow, totStartCol + 2, numMonths + 1, 1);

  const chart2 = chartSheet.newChart()
    .setChartType(Charts.ChartType.COLUMN)
    .addRange(monthRange)
    .addRange(princRange)
    .addRange(intRange)
    .setNumHeaders(1)
    .setOption("useFirstColumnAsDomain", true)
    .setOption("isStacked", true)
    .setOption("series", {
      0: { color: "#0D9488", labelInLegend: "Principal Paid" },
      1: { color: "#E11D48", labelInLegend: "Interest Paid" }
    })
    .setOption("title", "2. Monthly Debt Payment Breakdown: Principal vs. Interest")
    .setOption("titleTextStyle", { fontSize: 15, bold: true, color: "#1E293B" })
    .setOption("legend", { position: "top", textStyle: { fontSize: 12 } })
    .setOption("hAxis", { title: "Month", slantedText: true, gridlines: { color: "#E2E8F0" } })
    .setOption("vAxis", { title: "Monthly Payment ($)", format: "$#,##0", minValue: 0, gridlines: { color: "#E2E8F0" } })
    .setOption("width", 1150)
    .setOption("height", 560)
    .setPosition(31, 2, 0, 0)
    .build();

  chartSheet.insertChart(chart1Builder.build());
  chartSheet.insertChart(chart2);
}


/**
 * Tier 2 Step B: compute the entire debt model ONCE.
 * `simulateDebtPayoff_` runs exactly twice (`sim` + minimums-only `baselineSim`);
 * `evaluateRolloverMatch_` once; rollover (`rolloverByYm`/`hasAnyRollover`) once;
 * reuses `sim` inside `getDebtRolloverByYm_`.
 */
function computeDebtModel(snapshot, ss, now) {
  const spreadsheet = ss || SpreadsheetApp.getActiveSpreadsheet();
  const snap = snapshot || {};
  const rawLoans = (snap.rawLoans || []).map(l => ({ name: l.name, balance: l.balance, minPayment: l.minPayment, rate: l.rate }));
  const strategyRaw = String(snap.strategy || "Avalanche").trim();
  const strategy = (strategyRaw.toLowerCase() === "snowball") ? "Snowball" : "Avalanche";
  const monthlyTopUp = Math.max(0, Number(snap.monthlyTopUp) || 0);
  const rolloverEnabled = (snap.rolloverEnabled !== undefined) ? snap.rolloverEnabled : true;
  const rolloverAccount = snap.rolloverAccount || "Proportional";
  const rolloverVehicle = snap.rolloverVehicle || "Any";
  const lumpSumSchedule = snap.lumpSumSchedule || [];
  const accountsList = snap.accounts || [];
  const baseNow = now || new Date();

  const sim = simulateDebtPayoff_(rawLoans, strategy, monthlyTopUp, lumpSumSchedule, spreadsheet, baseNow);
  const baselineSim = simulateDebtPayoff_(rawLoans, strategy, 0, [], spreadsheet, baseNow);
  const rollover = getDebtRolloverByYm_(null, spreadsheet, snap, sim, baseNow);
  const matchEval = rollover.matchEval || evaluateRolloverMatch_(accountsList, rolloverAccount, rolloverVehicle);

  const interestSaved = Math.max(0, baselineSim.totalInterestPaid - sim.totalInterestPaid);
  const monthsSaved = Math.max(0, baselineSim.monthsToPayoff - sim.monthsToPayoff);
  const freedMonthlyPool = sim.totalMin + sim.topUp;
  let paidOffMonthIdx = -1;
  for (let i = 0; i < sim.rows.length; i++) { if (sim.rows[i].remainingDebt <= 0.005) { paidOffMonthIdx = i; break; } }

  return {
    rawLoans, strategy, monthlyTopUp, lumpSumSchedule, accountsList,
    rolloverEnabled, rolloverAccount, rolloverVehicle,
    rolloverTarget: rollover.rolloverTarget || { account: rolloverAccount, vehicle: rolloverVehicle },
    matchEval, sim, baselineSim,
    totalMin: sim.totalMin, topUp: sim.topUp, effectiveBudget: sim.effectiveBudget,
    validEntries: sim.validEntries, totalWindfallScheduled: sim.totalWindfallScheduled,
    monthsToPayoff: sim.monthsToPayoff, payoffDateLabel: sim.payoffDateLabel, totalInterestPaid: sim.totalInterestPaid,
    interestSaved, monthsSaved, freedMonthlyPool, paidOffMonthIdx,
    hasAnyRollover: rollover.hasAnyRollover, rolloverByYm: rollover.rolloverByYm, now: baseNow
  };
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

function getDebtRolloverByYm_(setupSheet, ss, snapshot, precomputedSim, now) {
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
    const layout = formatDebtsSection_(setupSheet);
    accountsList = readAccountsAndLumpSums_(setupSheet).accounts;

    const settingsRange = setupSheet.getRange(layout.settingsHeaderRow + 1, 12, 5, 1).getValues();
    const strategyRaw = String(settingsRange[0][0] || "Avalanche").trim();
    strategy = (strategyRaw.toLowerCase() === "snowball") ? "Snowball" : "Avalanche";
    monthlyTopUp = Math.max(0, parseCurrencyInput_(settingsRange[1][0]));
    const rToggleRaw = String(settingsRange[2][0] || "On").trim().toLowerCase();
    rolloverEnabled = !(rToggleRaw === "off" || rToggleRaw === "no" || rToggleRaw === "false");
    rolloverAccount = String(settingsRange[3][0] || "Proportional").trim();
    rolloverVehicle = String(settingsRange[4][0] || "Any").trim();

    const lumpRowCount = Math.max(1, layout.lumpEndRow - layout.lumpStartRow + 1);
    const lumpRawRows = setupSheet.getRange(layout.lumpStartRow, 11, lumpRowCount, 3).getValues();
    lumpSumSchedule = lumpRawRows.map(r => ({
      dateVal: r[0],
      amountVal: r[1],
      targetVal: r[2]
    }));

    rawLoans = [];
    if (layout.lastDebtRow >= 2) {
      const debtRows = setupSheet.getRange(2, 11, layout.lastDebtRow - 1, 4).getValues();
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

function sampleRollover_(accounts, debtModel) {
  const hasAnyRollover = debtModel ? !!debtModel.hasAnyRollover : false;
  const rolloverTarget = debtModel ? debtModel.rolloverTarget : null;
  return hasAnyRollover
    ? allocateDebtRollover_(accounts, 1000, rolloverTarget, debtModel ? debtModel.matchEval : null)
    : new Array(accounts.length).fill(0);
}
