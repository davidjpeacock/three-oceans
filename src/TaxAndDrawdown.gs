/**
 * ============================================================================
 * Three Oceans — Canadian Retirement & Debt Wayfinder
 * File:    TaxAndDrawdown.gs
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

function applyBrackets_(income, brackets, inf) {
  let tax = 0;
  let prevLimit = 0;
  for (let i = 0; i < brackets.length; i++) {
    const limit = brackets[i][0] === Infinity ? Infinity : brackets[i][0] * inf;
    const rate = brackets[i][1];
    if (income > prevLimit) {
      const taxableInBracket = Math.min(income, limit) - prevLimit;
      tax += taxableInBracket * rate;
      prevLimit = limit;
    } else {
      break;
    }
  }
  return tax;
}

function calculateOntarioHealthPremium_(income) {
  if (income <= 20000) return 0;
  if (income <= 25000) return (income - 20000) * 0.06;
  if (income <= 36000) return 300;
  if (income <= 38500) return 300 + (income - 36000) * 0.06;
  if (income <= 48000) return 450;
  if (income <= 48600) return 450 + (income - 48000) * 0.25;
  if (income <= 72000) return 600;
  if (income <= 72600) return 600 + (income - 72000) * 0.25;
  if (income <= 200000) return 750;
  if (income <= 200600) return 750 + (income - 200000) * 0.25;
  return 900;
}

function computeCanadianTaxAndClawback_(netWorldIncome, oasReceived, infFactor, provCode) {
  const f = infFactor || 1;
  const code = (provCode || "ON").toUpperCase();
  const prov = TAX_CONFIG_2026.PROVINCES[code] || TAX_CONFIG_2026.PROVINCES.ON;
  const fed = TAX_CONFIG_2026.FEDERAL;

  const OAS_CLAWBACK_THRESHOLD = 95323 * f;
  const OAS_CLAWBACK_RATE = 0.15;

  const inc = Math.max(0, netWorldIncome);
  const clawback = Math.min(
    oasReceived,
    OAS_CLAWBACK_RATE * Math.max(0, inc - OAS_CLAWBACK_THRESHOLD)
  );
  const t = Math.max(0, inc - clawback);
  if (t <= 0) return Math.max(0, clawback);

  const grossFedTax = applyBrackets_(t, fed.brackets, f);
  const fStart = fed.bpaPhaseoutStart * f;
  const fEnd = fed.bpaPhaseoutEnd * f;
  let fedBpa = fed.bpaMax * f;
  if (t > fStart) {
    const reductionRatio = Math.min(1, (t - fStart) / (fEnd - fStart));
    fedBpa -= (fed.bpaMax - fed.bpaMin) * f * reductionRatio;
  }
  let netFedTax = Math.max(0, grossFedTax - fedBpa * fed.creditRate);

  if (prov.fedAbatementRate) {
    netFedTax = Math.max(0, netFedTax * (1 - prov.fedAbatementRate));
  }

  const grossProvTax = applyBrackets_(t, prov.brackets, f);
  let provBpa = prov.bpa * f;

  if (code === "MB" && t > 200000 * f) {
    const mbRatio = Math.min(1, (t - 200000 * f) / (200000 * f));
    provBpa *= (1 - mbRatio);
  }

  const basicProvTax = Math.max(0, grossProvTax - provBpa * prov.creditRate);
  let totalProvTax = basicProvTax;

  if (prov.surtax) {
    const t1 = prov.surtax.tier1Threshold * f;
    const t2 = prov.surtax.tier2Threshold * f;
    let surtax = 0;
    if (basicProvTax > t1) surtax += (basicProvTax - t1) * prov.surtax.tier1Rate;
    if (basicProvTax > t2) surtax += (basicProvTax - t2) * prov.surtax.tier2Rate;
    totalProvTax += surtax;
  }

  if (prov.hasHealthPremium) {
    totalProvTax += calculateOntarioHealthPremium_(t);
  }

  return Math.max(0, netFedTax + totalProvTax + clawback);
}

function getLifMaxRateByJurisdiction_(age, jurisdiction) {
  const jur = (jurisdiction || "ON").toUpperCase();
  if (age < 50) return 0;

  if (jur === "QC") {
    return age < 55 ? 0.06 : 1.00;
  }

  const tables = {
    STANDARD: [
      0.0623, 0.0627, 0.0631, 0.0635, 0.0640, 0.0651, 0.0657, 0.0663, 0.0670, 0.0677,
      0.0685, 0.0694, 0.0704, 0.0714, 0.0726, 0.0738, 0.0752, 0.0767, 0.0783, 0.0802,
      0.0822, 0.0845, 0.0871, 0.0900, 0.0934, 0.0971, 0.1015, 0.1066, 0.1125, 0.1196,
      0.1282, 0.1387, 0.1519, 0.1690, 0.1919, 0.2240, 0.2723, 0.3529, 0.5146, 1.0000
    ],
    MB_NS: [
      0.0610, 0.0610, 0.0610, 0.0610, 0.0610, 0.0640, 0.0650, 0.0650, 0.0660, 0.0670,
      0.0670, 0.0680, 0.0690, 0.0700, 0.0710, 0.0720, 0.0730, 0.0740, 0.0760, 0.0770,
      0.0790, 0.0810, 0.0830, 0.0850, 0.0880, 0.0910, 0.0940, 0.0980, 0.1030, 0.1080,
      0.1150, 0.1210, 0.1290, 0.1380, 0.1480, 0.1600, 0.1730, 0.1890, 0.2000, 0.2000
    ],
    FED: [
      0.0488, 0.0492, 0.0496, 0.0500, 0.0505, 0.0510, 0.0515, 0.0521, 0.0527, 0.0534,
      0.0542, 0.0550, 0.0559, 0.0568, 0.0579, 0.0591, 0.0604, 0.0619, 0.0635, 0.0653,
      0.0673, 0.0696, 0.0722, 0.0752, 0.0786, 0.0827, 0.0873, 0.0926, 0.0988, 0.1062,
      0.1150, 0.1259, 0.1395, 0.1570, 0.1803, 0.2130, 0.2622, 0.3441, 0.5080, 1.0000
    ]
  };

  let schedule = tables.STANDARD;
  if (jur === "MB" || jur === "NS") schedule = tables.MB_NS;
  if (["FED", "YT", "NT", "NU"].includes(jur)) schedule = tables.FED;

  const idx = Math.min(Math.max(0, age - 50), schedule.length - 1);
  return schedule[idx];
}

function solveGrossNeededForNet_(baseTaxable, oasReceived, targetNet, currentTaxFreeNet, infFactor, provCode) {
  const baseTax = computeCanadianTaxAndClawback_(baseTaxable, oasReceived, infFactor, provCode);
  const currentTotalNet = (baseTaxable - baseTax) + currentTaxFreeNet;
  const netGap = targetNet - currentTotalNet;
  if (netGap <= 0.005) return 0;

  let low = 0;
  let high = netGap * 3 + 50000 * (infFactor || 1);
  for (let iter = 0; iter < 40; iter++) {
    const mid = 0.5 * (low + high);
    const testTaxable = baseTaxable + mid;
    const testTax = computeCanadianTaxAndClawback_(testTaxable, oasReceived, infFactor, provCode);
    const testNet = (testTaxable - testTax) + currentTaxFreeNet;
    if (testNet < targetNet) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return 0.5 * (low + high);
}

function buildDrawdownSchedule(snapshot, inner) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const opts = inner || {};
  const viewport = opts.skipViewport ? null : captureViewport_(ss);
  const accountsSheet = opts.skipEnsure ? ss.getSheetByName("Accounts") : ensureAccountsSheet_(ss);
  const snap = snapshot || readAccountsSnapshot_(accountsSheet);
  const cfg = readAccountsConfig_(accountsSheet, snap);
  const dbPensions = readDefinedBenefitPensions_(accountsSheet, snap);
  const hasDbPensions = dbPensions.length > 0;

  const baseCalendarYear = new Date().getFullYear();
  const isBornJan1 = (cfg.birthMonth === 1 && cfg.birthDay === 1);
  const firstDrawdownYear = cfg.birthYear + cfg.startAge + (isBornJan1 ? 0 : 1);

  let projSheet = ss.getSheetByName("Projection");
  if (!projSheet || projSheet.getLastRow() < 3) {
    buildProjectionSheet(snap, opts);
    projSheet = ss.getSheetByName("Projection");
  }

  let projLastRow = projSheet.getLastRow();
  let matchingProjRow = -1;
  if (projLastRow >= 3) {
    const projDateLabels = projSheet.getRange(3, 1, projLastRow - 2, 1).getDisplayValues();
    for (let i = 0; i < projDateLabels.length; i++) {
      if (projDateLabels[i][0].includes("January " + firstDrawdownYear)) {
        matchingProjRow = i + 3;
        break;
      }
    }
  }

  if (matchingProjRow === -1) {
    buildProjectionSheet(snap, opts);
    projSheet = ss.getSheetByName("Projection");
    projLastRow = projSheet.getLastRow();
    const projDateLabels = projSheet.getRange(3, 1, projLastRow - 2, 1).getDisplayValues();
    for (let i = 0; i < projDateLabels.length; i++) {
      if (projDateLabels[i][0].includes("January " + firstDrawdownYear)) {
        matchingProjRow = i + 3;
        break;
      }
    }
    if (matchingProjRow === -1) matchingProjRow = projLastRow;
  }

  const BASE_OAS_CLAWBACK_THRESHOLD = 95323;
  const craFixedMinByAge = {
    71: 0.0528, 72: 0.0540, 73: 0.0553, 74: 0.0567, 75: 0.0582,
    76: 0.0598, 77: 0.0617, 78: 0.0636, 79: 0.0658, 80: 0.0682,
    81: 0.0708, 82: 0.0738, 83: 0.0771, 84: 0.0808, 85: 0.0851,
    86: 0.0899, 87: 0.0955, 88: 0.1021, 89: 0.1099, 90: 0.1192,
    91: 0.1306, 92: 0.1449, 93: 0.1634, 94: 0.1879, 95: 0.2000
  };
  const getCraMinRate = (age) => {
    const capped = Math.min(Math.max(50, age), 95);
    return (capped <= 70) ? (1 / (90 - capped)) : craFixedMinByAge[capped];
  };

  const { accounts: rawAccounts, lumpEvents } = readAccountsAndLumpSums_(accountsSheet, snap);
  const { hasAnyRollover, rolloverTarget } = getDebtRolloverByYm_(accountsSheet, ss, snap);
  const sampleRolloverAllocs = hasAnyRollover
    ? allocateDebtRollover_(rawAccounts, 1000, rolloverTarget)
    : new Array(rawAccounts.length).fill(0);

  const accountsWithLumps = new Set(lumpEvents.map(ev => ev.accountName.toLowerCase()));
  const projRowValues = projSheet.getRange(matchingProjRow, 1, 1, projSheet.getLastColumn()).getValues()[0];

  const accounts = [];
  let projColCursor = 2;

  rawAccounts.forEach((rawAcc, idx) => {
    const hasLump = accountsWithLumps.has(rawAcc.name.toLowerCase());
    const receivesRollover = sampleRolloverAllocs[idx] > 0;
    const hasCashFlowCol = (rawAcc.monthlyContrib > 0) || hasLump || receivesRollover;
    const combinedUpper = (rawAcc.name + " " + rawAcc.vehicle).toUpperCase();

    const typeMatch = combinedUpper.match(/\b(RRIF|RRSP|LIRA|LIF|TFSA)\b/);
    if (typeMatch) {
      const matchedType = typeMatch[1];
      let category = "RRIF";
      if (matchedType === "LIF" || matchedType === "LIRA") {
        category = "LIF";
      } else if (matchedType === "TFSA") {
        category = "TFSA";
      }

      accounts.push({
        name: rawAcc.name,
        vehicle: rawAcc.vehicle,
        annualReturn: rawAcc.annualReturn,
        sourceRow: rawAcc.sourceRow,
        initialBal: Number(projRowValues[projColCursor - 1]) || 0,
        category
      });
    }

    projColCursor += hasCashFlowCol ? 3 : 2;
  });

  if (accounts.length === 0 && !hasDbPensions) return;

  let colCursor = 3;
  const govStartCol = colCursor;
  const totGovCol = govStartCol + 2;
  colCursor += 3;

  const dbStartCol = hasDbPensions ? colCursor : null;
  const totDbCol = hasDbPensions ? colCursor + 2 : null;
  if (hasDbPensions) {
    colCursor += 3;
  }

  accounts.forEach((acc) => {
    acc.startCol = colCursor;
    if (acc.category === "RRIF") {
      acc.width = 6;
      acc.endCol = colCursor + 5;
    } else if (acc.category === "LIF") {
      acc.width = 8;
      acc.endCol = colCursor + 7;
    } else {
      acc.width = 3;
      acc.endCol = colCursor + 2;
    }
    colCursor += acc.width;
  });

  const sumStartCol = colCursor;
  const sumEndBalCol = sumStartCol + 4;
  const mainTableTotalCols = sumEndBalCol;
  const chartDataStartCol = mainTableTotalCols + 2;
  const chartHelperCols = hasDbPensions ? 14 : 13;
  const totalSheetCols = chartDataStartCol + chartHelperCols - 1;

  let drawdownSheet = ss.getSheetByName("Drawdown");
  if (!drawdownSheet) {
    drawdownSheet = ss.insertSheet("Drawdown");
  } else {
    drawdownSheet.clear();
  }
  drawdownSheet.setFrozenRows(0);
  drawdownSheet.setFrozenColumns(0);

  const cppLabel = (cfg.provinceCode === "QC") ? "QPP" : "CPP";
  const cppAdjFactor = (cfg.cppStartAge < 65)
    ? 1 - (65 - cfg.cppStartAge) * 0.072
    : 1 + (cfg.cppStartAge - 65) * 0.084;
  const oasAdjFactor = 1 + (cfg.oasStartAge - 65) * 0.072;

  const cppAdjPctStr = `${cppAdjFactor >= 1 ? "+" : ""}${((cppAdjFactor - 1) * 100).toFixed(1)}%`;
  const oasAdjPctStr = `${oasAdjFactor >= 1 ? "+" : ""}${((oasAdjFactor - 1) * 100).toFixed(1)}%`;

  const totalBaseDb = dbPensions.reduce((s, p) => s + p.annualBenefit, 0);
  const bannerCells = [
    `Residence: ${cfg.provinceName} (${cfg.provinceCode})`,
    `LIF Jur: ${cfg.lifJurisdiction}`,
    `Ages ${cfg.startAge}–${cfg.endAge}`,
    `1st-Yr 0 Min: ${cfg.firstYearZeroMin}`,
    `Target Net (${baseCalendarYear}$): $${Math.round(cfg.desiredAfterTaxIncome).toLocaleString()}`,
    `${cppLabel} @${cfg.cppStartAge} (${cppAdjPctStr}): $${Math.round(cfg.cppBase65 * cppAdjFactor).toLocaleString()}`,
    `OAS @${cfg.oasStartAge} (${oasAdjPctStr}): $${Math.round(cfg.oasBase65 * oasAdjFactor).toLocaleString()}`,
    ...(hasDbPensions ? [`DB Pension (${baseCalendarYear}$): $${Math.round(totalBaseDb).toLocaleString()}/yr`] : []),
    `Inflation: ${(cfg.inflationRate * 100).toFixed(2)}%/yr`
  ];
  drawdownSheet.getRange(1, 1, 1, bannerCells.length)
    .setValues([bannerCells])
    .setFontWeight("bold")
    .setBackground("#EDF2F7");

  const headerTopRow = 3;
  const headerSubRow = 4;
  const dataStartRow = 5;
  const drawdownYears = Math.max(1, cfg.endAge - cfg.startAge + 1);
  const lastDataRow = dataStartRow + drawdownYears - 1;

  const row3 = new Array(totalSheetCols).fill("");
  const row4 = new Array(totalSheetCols).fill("");

  row3[0] = "Year";
  row4[0] = "Calendar";
  row3[1] = "Age";
  row4[1] = "Jan 1";

  row3[2] = cppLabel;
  row4[2] = `Age ${cfg.cppStartAge} (${cppAdjPctStr})`;
  row3[3] = "OAS";
  row4[3] = `Age ${cfg.oasStartAge} (${oasAdjPctStr})`;
  row3[4] = "Gov Benefits";
  row4[4] = "Taxable Total";

  if (hasDbPensions) {
    const dc = dbStartCol - 1;
    row3[dc] = "DB Lifetime";     row4[dc] = "Indexed Benefit";
    row3[dc + 1] = "DB Bridge";     row4[dc + 1] = "Until Age 65";
    row3[dc + 2] = "DB Pension";    row4[dc + 2] = "Taxable Total";
  }

  accounts.forEach((acc) => {
    const c = acc.startCol - 1;
    const rateLabel = `${(acc.annualReturn * 100).toFixed(2)}%`;
    if (acc.category === "RRIF") {
      row3[c] = acc.name;        row4[c] = "Start Bal";
      row3[c + 1] = "CRA Min %"; row4[c + 1] = "Factor";
      row3[c + 2] = "CRA Min $"; row4[c + 2] = "Mandatory";
      row3[c + 3] = "Extra Draw";row4[c + 3] = "Pre-Clawback";
      row3[c + 4] = "Overflow";  row4[c + 4] = "Post-TFSA";
      row3[c + 5] = "End Bal";   row4[c + 5] = rateLabel;
    } else if (acc.category === "LIF") {
      row3[c] = acc.name;                         row4[c] = "Start Bal";
      row3[c + 1] = "CRA Min %";                  row4[c + 1] = "Floor";
      row3[c + 2] = `${cfg.lifJurisdiction} Max %`; row4[c + 2] = "LIF Cap";
      row3[c + 3] = "Min Draw $";                 row4[c + 3] = "Mandatory";
      row3[c + 4] = "Max Draw $";                 row4[c + 4] = "LIF Ceiling";
      row3[c + 5] = "Extra Draw";                 row4[c + 5] = "Pre-Clawback";
      row3[c + 6] = "Overflow";                   row4[c + 6] = "Post-TFSA";
      row3[c + 7] = "End Bal";                    row4[c + 7] = rateLabel;
    } else {
      row3[c] = acc.name;         row4[c] = "Start Bal";
      row3[c + 1] = "Withdrawal"; row4[c + 1] = "Tax-Free Shield";
      row3[c + 2] = "End Bal";    row4[c + 2] = rateLabel;
    }
  });

  const sc = sumStartCol - 1;
  row3[sc] = "Portfolio Draw";                  row4[sc] = "All Accounts";
  row3[sc + 1] = "Total Gross";                 row4[sc + 1] = hasDbPensions ? "Port + Gov + DB" : "Port + Gov";
  row3[sc + 2] = `Est. ${cfg.provinceCode} Tax`;row4[sc + 2] = "Incl. OAS Clawback";
  row3[sc + 3] = "Net Income";                  row4[sc + 3] = "After-Tax";
  row3[sc + 4] = "Total End Bal";               row4[sc + 4] = "Remaining";

  const cc = chartDataStartCol - 1;
  if (hasDbPensions) {
    row3[cc] = "Chart Series";                    row4[cc] = "Age";
    row3[cc + 1] = `${cppLabel} + OAS`;           row4[cc + 1] = `${cppLabel} + OAS`;
    row3[cc + 2] = "DB Pension";                  row4[cc + 2] = "DB Pension";
    row3[cc + 3] = "LIF Draw";                    row4[cc + 3] = "LIF Draw";
    row3[cc + 4] = "RRIF Draw";                   row4[cc + 4] = "RRIF Draw";
    row3[cc + 5] = "TFSA Draw";                   row4[cc + 5] = "TFSA Draw";
    row3[cc + 6] = "Total Gross";                 row4[cc + 6] = "Total Gross";
    row3[cc + 7] = `Est. ${cfg.provinceCode} Tax`;row4[cc + 7] = `Est. ${cfg.provinceCode} Tax`;
    row3[cc + 8] = "Net Income";                  row4[cc + 8] = "Net After-Tax";
    row3[cc + 9] = "Target Net";                  row4[cc + 9] = "Indexed Target";
    row3[cc + 10] = "Total End Bal";              row4[cc + 10] = "Remaining Portfolio";
    row3[cc + 11] = "LIF End Bal";                row4[cc + 11] = "LIF Balance";
    row3[cc + 12] = "RRIF End Bal";               row4[cc + 12] = "RRIF Balance";
    row3[cc + 13] = "TFSA End Bal";               row4[cc + 13] = "TFSA Balance";
  } else {
    row3[cc] = "Chart Series";                   row4[cc] = "Age";
    row3[cc + 1] = `${cppLabel} + OAS`;          row4[cc + 1] = `${cppLabel} + OAS`;
    row3[cc + 2] = "LIF Draw";                   row4[cc + 2] = "LIF Draw";
    row3[cc + 3] = "RRIF Draw";                  row4[cc + 3] = "RRIF Draw";
    row3[cc + 4] = "TFSA Draw";                  row4[cc + 4] = "TFSA Draw";
    row3[cc + 5] = "Total Gross";                row4[cc + 5] = "Total Gross";
    row3[cc + 6] = `Est. ${cfg.provinceCode} Tax`;row4[cc + 6] = `Est. ${cfg.provinceCode} Tax`;
    row3[cc + 7] = "Net Income";                 row4[cc + 7] = "Net After-Tax";
    row3[cc + 8] = "Target Net";                 row4[cc + 8] = "Indexed Target";
    row3[cc + 9] = "Total End Bal";              row4[cc + 9] = "Remaining Portfolio";
    row3[cc + 10] = "LIF End Bal";               row4[cc + 10] = "LIF Balance";
    row3[cc + 11] = "RRIF End Bal";              row4[cc + 11] = "RRIF Balance";
    row3[cc + 12] = "TFSA End Bal";              row4[cc + 12] = "TFSA Balance";
  }

  drawdownSheet.getRange(headerTopRow, 1, 2, totalSheetCols)
    .setValues([row3, row4])
    .setFontWeight("bold")
    .setHorizontalAlignment("left");
  drawdownSheet.getRange(headerSubRow, 1, 1, totalSheetCols).setFontStyle("italic");

  const runningBals = accounts.map(a => a.initialBal);
  const prevLifStartBals = accounts.map(() => 0);
  const prevLifTotalDraws = accounts.map(() => 0);

  const outputGrid = new Array(drawdownYears);

  for (let y = 0; y < drawdownYears; y++) {
    const calYear = firstDrawdownYear + y;
    const age = cfg.startAge + y;
    const yearsFromBase = Math.max(0, calYear - baseCalendarYear);
    const infFactor = Math.pow(1 + cfg.inflationRate, yearsFromBase);

    const indexedTargetNet = cfg.desiredAfterTaxIncome * infFactor;
    const indexedClawbackThreshold = BASE_OAS_CLAWBACK_THRESHOLD * infFactor;

    const rowArr = new Array(totalSheetCols).fill("");

    const cppVal = (age >= cfg.cppStartAge)
      ? cfg.cppBase65 * cppAdjFactor * infFactor
      : 0;
    const oasBaseAtStart = (age >= cfg.oasStartAge)
      ? cfg.oasBase65 * oasAdjFactor * infFactor
      : 0;
    const oasVal = (age >= 75) ? oasBaseAtStart * 1.1 : oasBaseAtStart;
    const totGov = cppVal + oasVal;

    let dbLifetimeSum = 0;
    let dbBridgeSum = 0;
    dbPensions.forEach((p) => {
      if (age >= p.startAge) {
        const effInfFactor = Math.pow(1 + cfg.inflationRate * p.indexingShare, yearsFromBase);
        dbLifetimeSum += p.annualBenefit * effInfFactor;
        if (age < 65) {
          dbBridgeSum += p.bridgeTo65 * effInfFactor;
        }
      }
    });
    const totDb = dbLifetimeSum + dbBridgeSum;

    rowArr[0] = calYear;
    rowArr[1] = age;
    rowArr[2] = cppVal;
    rowArr[3] = oasVal;
    rowArr[4] = totGov;

    if (hasDbPensions) {
      const dc = dbStartCol - 1;
      rowArr[dc] = dbLifetimeSum;
      rowArr[dc + 1] = dbBridgeSum;
      rowArr[dc + 2] = totDb;
    }

    const accState = accounts.map((acc, i) => {
      const startBal = runningBals[i];
      const craRate = (y === 0 && cfg.firstYearZeroMin === "Yes") ? 0 : getCraMinRate(age);
      if (acc.category === "RRIF") {
        const minDol = Math.min(startBal, startBal * craRate);
        return { startBal, minPct: craRate, minDol, extraDol: 0, overflowDol: 0, endBal: 0 };
      } else if (acc.category === "LIF") {
        const maxPct = getLifMaxRateByJurisdiction_(age, cfg.lifJurisdiction);
        const minDol = Math.min(startBal, startBal * craRate);
        let maxDol = Math.min(startBal, startBal * maxPct);
        if (y > 0 && maxPct < 1.0) {
          const priorYearEarnings = Math.max(0, prevLifStartBals[i] - prevLifTotalDraws[i]) * acc.annualReturn;
          maxDol = Math.min(startBal, Math.max(startBal * maxPct, priorYearEarnings));
        }
        return { startBal, minPct: craRate, maxPct, minDol, maxDol, extraDol: 0, overflowDol: 0, endBal: 0 };
      } else {
        return { startBal, drawDol: 0, endBal: 0 };
      }
    });

    let taxableSoFar = totGov + totDb;
    accounts.forEach((acc, i) => {
      if (acc.category === "LIF" || acc.category === "RRIF") {
        taxableSoFar += accState[i].minDol;
      }
    });

    if (indexedTargetNet > 0) {
      ["LIF", "RRIF"].forEach((targetCat) => {
        accounts.forEach((acc, i) => {
          if (acc.category !== targetCat) return;
          const st = accState[i];
          const availRoom = (acc.category === "LIF")
            ? Math.max(0, st.maxDol - st.minDol)
            : Math.max(0, st.startBal - st.minDol);
          if (availRoom <= 0) return;

          const clawbackRoom = (oasVal > 0)
            ? Math.max(0, indexedClawbackThreshold - taxableSoFar)
            : availRoom;
          if (clawbackRoom <= 0) return;

          const grossNeeded = solveGrossNeededForNet_(
            taxableSoFar,
            oasVal,
            indexedTargetNet,
            0,
            infFactor,
            cfg.provinceCode
          );
          const draw = Math.min(availRoom, clawbackRoom, grossNeeded);
          st.extraDol = draw;
          taxableSoFar += draw;
        });
      });
    }

    let tfsaTotalDraw = 0;
    if (indexedTargetNet > 0) {
      accounts.forEach((acc, i) => {
        if (acc.category !== "TFSA") return;
        const st = accState[i];
        const currentTax = computeCanadianTaxAndClawback_(taxableSoFar, oasVal, infFactor, cfg.provinceCode);
        const currentNet = (taxableSoFar - currentTax) + tfsaTotalDraw;
        const netShortfall = Math.max(0, indexedTargetNet - currentNet);
        const draw = Math.min(st.startBal, netShortfall);
        st.drawDol = draw;
        tfsaTotalDraw += draw;
      });
    }

    if (indexedTargetNet > 0) {
      ["LIF", "RRIF"].forEach((targetCat) => {
        accounts.forEach((acc, i) => {
          if (acc.category !== targetCat) return;
          const st = accState[i];
          const availOverflow = (acc.category === "LIF")
            ? Math.max(0, st.maxDol - st.minDol - st.extraDol)
            : Math.max(0, st.startBal - st.minDol - st.extraDol);
          if (availOverflow <= 0) return;

          const grossNeeded = solveGrossNeededForNet_(
            taxableSoFar,
            oasVal,
            indexedTargetNet,
            tfsaTotalDraw,
            infFactor,
            cfg.provinceCode
          );
          const draw = Math.min(availOverflow, grossNeeded);
          st.overflowDol = draw;
          taxableSoFar += draw;
        });
      });
    }

    let lifDrawSum = 0;
    let rrifDrawSum = 0;
    let lifEndBalSum = 0;
    let rrifEndBalSum = 0;
    let tfsaEndBalSum = 0;
    let totalEndBal = 0;

    accounts.forEach((acc, i) => {
      const st = accState[i];
      const c = acc.startCol - 1;

      if (acc.category === "RRIF") {
        const totalDraw = st.minDol + st.extraDol + st.overflowDol;
        st.endBal = Math.max(0, (st.startBal - totalDraw) * (1 + acc.annualReturn));
        rrifDrawSum += totalDraw;
        rrifEndBalSum += st.endBal;

        rowArr[c] = st.startBal;
        rowArr[c + 1] = st.minPct;
        rowArr[c + 2] = st.minDol;
        rowArr[c + 3] = st.extraDol;
        rowArr[c + 4] = st.overflowDol;
        rowArr[c + 5] = st.endBal;
      } else if (acc.category === "LIF") {
        const totalDraw = st.minDol + st.extraDol + st.overflowDol;
        st.endBal = Math.max(0, (st.startBal - totalDraw) * (1 + acc.annualReturn));
        lifDrawSum += totalDraw;
        lifEndBalSum += st.endBal;
        prevLifStartBals[i] = st.startBal;
        prevLifTotalDraws[i] = totalDraw;

        rowArr[c] = st.startBal;
        rowArr[c + 1] = st.minPct;
        rowArr[c + 2] = st.maxPct;
        rowArr[c + 3] = st.minDol;
        rowArr[c + 4] = st.maxDol;
        rowArr[c + 5] = st.extraDol;
        rowArr[c + 6] = st.overflowDol;
        rowArr[c + 7] = st.endBal;
      } else {
        st.endBal = Math.max(0, (st.startBal - st.drawDol) * (1 + acc.annualReturn));
        tfsaEndBalSum += st.endBal;
        rowArr[c] = st.startBal;
        rowArr[c + 1] = st.drawDol;
        rowArr[c + 2] = st.endBal;
      }

      runningBals[i] = st.endBal;
      totalEndBal += st.endBal;
    });

    const portfolioDraw = lifDrawSum + rrifDrawSum + tfsaTotalDraw;
    const totalGross = portfolioDraw + totGov + totDb;
    const estProvTax = computeCanadianTaxAndClawback_(taxableSoFar, oasVal, infFactor, cfg.provinceCode);
    const netIncome = totalGross - estProvTax;

    rowArr[sc] = portfolioDraw;
    rowArr[sc + 1] = totalGross;
    rowArr[sc + 2] = estProvTax;
    rowArr[sc + 3] = netIncome;
    rowArr[sc + 4] = totalEndBal;

    if (hasDbPensions) {
      rowArr[cc] = age;
      rowArr[cc + 1] = totGov;
      rowArr[cc + 2] = totDb;
      rowArr[cc + 3] = lifDrawSum;
      rowArr[cc + 4] = rrifDrawSum;
      rowArr[cc + 5] = tfsaTotalDraw;
      rowArr[cc + 6] = totalGross;
      rowArr[cc + 7] = estProvTax;
      rowArr[cc + 8] = netIncome;
      rowArr[cc + 9] = indexedTargetNet;
      rowArr[cc + 10] = totalEndBal;
      rowArr[cc + 11] = lifEndBalSum;
      rowArr[cc + 12] = rrifEndBalSum;
      rowArr[cc + 13] = tfsaEndBalSum;
    } else {
      rowArr[cc] = age;
      rowArr[cc + 1] = totGov;
      rowArr[cc + 2] = lifDrawSum;
      rowArr[cc + 3] = rrifDrawSum;
      rowArr[cc + 4] = tfsaTotalDraw;
      rowArr[cc + 5] = totalGross;
      rowArr[cc + 6] = estProvTax;
      rowArr[cc + 7] = netIncome;
      rowArr[cc + 8] = indexedTargetNet;
      rowArr[cc + 9] = totalEndBal;
      rowArr[cc + 10] = lifEndBalSum;
      rowArr[cc + 11] = rrifEndBalSum;
      rowArr[cc + 12] = tfsaEndBalSum;
    }

    outputGrid[y] = rowArr;
  }

  drawdownSheet.getRange(dataStartRow, 1, drawdownYears, totalSheetCols).setValues(outputGrid);

  drawdownSheet.getRange(dataStartRow, 1, drawdownYears, 2)
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setNumberFormat("0");
  drawdownSheet.getRange(dataStartRow, 3, drawdownYears, 3).setNumberFormat("$#,##0.00");

  if (hasDbPensions) {
    drawdownSheet.getRange(dataStartRow, dbStartCol, drawdownYears, 3).setNumberFormat("$#,##0.00");
  }

  accounts.forEach((acc) => {
    if (acc.category === "RRIF") {
      drawdownSheet.getRange(dataStartRow, acc.startCol, drawdownYears, 1).setNumberFormat("$#,##0.00");
      drawdownSheet.getRange(dataStartRow, acc.startCol + 1, drawdownYears, 1).setNumberFormat("0.00%");
      drawdownSheet.getRange(dataStartRow, acc.startCol + 2, drawdownYears, 4).setNumberFormat("$#,##0.00");
    } else if (acc.category === "LIF") {
      drawdownSheet.getRange(dataStartRow, acc.startCol, drawdownYears, 1).setNumberFormat("$#,##0.00");
      drawdownSheet.getRange(dataStartRow, acc.startCol + 1, drawdownYears, 2).setNumberFormat("0.00%");
      drawdownSheet.getRange(dataStartRow, acc.startCol + 3, drawdownYears, 5).setNumberFormat("$#,##0.00");
    } else {
      drawdownSheet.getRange(dataStartRow, acc.startCol, drawdownYears, 3).setNumberFormat("$#,##0.00");
    }
  });

  drawdownSheet.getRange(dataStartRow, sumStartCol, drawdownYears, 5)
    .setFontWeight("normal")
    .setNumberFormat("$#,##0.00");

  drawdownSheet.getRange(dataStartRow, chartDataStartCol, drawdownYears, 1)
    .setNumberFormat("0")
    .setHorizontalAlignment("left");
  drawdownSheet.getRange(dataStartRow, chartDataStartCol + 1, drawdownYears, chartHelperCols - 1)
    .setNumberFormat("$#,##0.00");

  drawdownSheet.getRange(headerTopRow, 1, 2, 2).setBackground("#C5D7EB");
  drawdownSheet.getRange(dataStartRow, 1, drawdownYears, 2).setBackground("#DCE7F3");

  drawdownSheet.getRange(headerTopRow, govStartCol, drawdownYears + 2, 3).setBackground("#FFFFFF");
  drawdownSheet.getRange(headerTopRow, govStartCol, 2, 3).setBackground("#EDF2F7");

  let colorToggleOffset = 0;
  if (hasDbPensions) {
    drawdownSheet.getRange(headerTopRow, dbStartCol, drawdownYears + 2, 3).setBackground("#DCE7F3");
    drawdownSheet.getRange(headerTopRow, dbStartCol, 2, 3).setBackground("#C5D7EB");
    colorToggleOffset = 1;
  }

  accounts.forEach((acc, index) => {
    const isBlue = ((index + colorToggleOffset) % 2 === 0);
    drawdownSheet.getRange(headerTopRow, acc.startCol, drawdownYears + 2, acc.width)
      .setBackground(isBlue ? "#DCE7F3" : "#FFFFFF");
    drawdownSheet.getRange(headerTopRow, acc.startCol, 2, acc.width)
      .setBackground(isBlue ? "#C5D7EB" : "#EDF2F7");
  });

  const sumIsBlue = ((accounts.length + colorToggleOffset) % 2 === 0);
  drawdownSheet.getRange(headerTopRow, sumStartCol, drawdownYears + 2, 5)
    .setBackground(sumIsBlue ? "#DCE7F3" : "#FFFFFF");
  drawdownSheet.getRange(headerTopRow, sumStartCol, 2, 5)
    .setBackground(sumIsBlue ? "#C5D7EB" : "#EDF2F7");

  const groupEndCols = [
    2,
    totGovCol,
    ...(hasDbPensions ? [totDbCol] : []),
    ...accounts.map(a => a.endCol),
    sumEndBalCol
  ];
  applyTableGroupBorders_(drawdownSheet, headerTopRow, headerSubRow, lastDataRow, groupEndCols);

  const borderColor = "#455A64";
  const thick = SpreadsheetApp.BorderStyle.SOLID_THICK;
  drawdownSheet.getRange(headerTopRow, chartDataStartCol, drawdownYears + 2, chartHelperCols)
    .setBackground("#F8FAFC")
    .setBorder(true, true, true, true, false, false, borderColor, thick);
  drawdownSheet.getRange(headerTopRow, chartDataStartCol, 2, chartHelperCols)
    .setBackground("#E2E8F0")
    .setBorder(true, true, true, true, false, false, borderColor, thick);

  buildDrawdownCharts_(ss, drawdownSheet, headerSubRow, drawdownYears, chartDataStartCol, hasDbPensions, cfg);

  drawdownSheet.setFrozenRows(4);
  drawdownSheet.setFrozenColumns(2);

  if (!opts.skipFlush) SpreadsheetApp.flush();
  drawdownSheet.autoResizeColumns(1, totalSheetCols);
  for (let c = 1; c <= totalSheetCols; c++) {
    drawdownSheet.setColumnWidth(c, drawdownSheet.getColumnWidth(c) + 14);
  }
  if (!opts.skipOrdering) enforceSheetOrder_(ss);
  if (!opts.skipViewport) restoreViewport_(ss, viewport);
}

function buildDrawdownCharts_(ss, drawdownSheet, headerSubRow, drawdownYears, chartDataStartCol, hasDbPensions, cfg) {
  const cAgeCol = chartDataStartCol;
  const cGrossCol = chartDataStartCol + (hasDbPensions ? 6 : 5);
  const cTaxCol = chartDataStartCol + (hasDbPensions ? 7 : 6);
  const cNetCol = chartDataStartCol + (hasDbPensions ? 8 : 7);
  const cTgtCol = chartDataStartCol + (hasDbPensions ? 9 : 8);
  const cTotBalCol = chartDataStartCol + (hasDbPensions ? 10 : 9);
  const cLifBalCol = chartDataStartCol + (hasDbPensions ? 11 : 10);
  const cRrifBalCol = chartDataStartCol + (hasDbPensions ? 12 : 11);
  const cTfsaBalCol = chartDataStartCol + (hasDbPensions ? 13 : 12);

  let chartSheet = ss.getSheetByName("Drawdown Charts");
  if (!chartSheet) {
    chartSheet = ss.insertSheet("Drawdown Charts");
  } else {
    chartSheet.clear();
    chartSheet.getCharts().forEach(c => chartSheet.removeChart(c));
  }

  const ageRange = drawdownSheet.getRange(headerSubRow, cAgeCol, drawdownYears + 1, 1);

  const lifBalRange = drawdownSheet.getRange(headerSubRow, cLifBalCol, drawdownYears + 1, 1);
  const rrifBalRange = drawdownSheet.getRange(headerSubRow, cRrifBalCol, drawdownYears + 1, 1);
  const tfsaBalRange = drawdownSheet.getRange(headerSubRow, cTfsaBalCol, drawdownYears + 1, 1);
  const totBalRange = drawdownSheet.getRange(headerSubRow, cTotBalCol, drawdownYears + 1, 1);

  const chart1 = chartSheet.newChart()
    .setChartType(Charts.ChartType.COMBO)
    .addRange(ageRange)
    .addRange(lifBalRange)
    .addRange(rrifBalRange)
    .addRange(tfsaBalRange)
    .addRange(totBalRange)
    .setNumHeaders(1)
    .setOption("useFirstColumnAsDomain", true)
    .setOption("title", `1. Remaining Portfolio Balance (${cfg.provinceName}): Account Balances & Combined Total`)
    .setOption("titleTextStyle", { fontSize: 15, bold: true, color: "#1E293B" })
    .setOption("legend", { position: "top", textStyle: { fontSize: 12 } })
    .setOption("isStacked", false)
    .setOption("series", {
      0: { type: "area", color: "#1565C0", areaOpacity: 0.16, lineWidth: 2, labelInLegend: "LIF Balance" },
      1: { type: "area", color: "#0288D1", areaOpacity: 0.16, lineWidth: 2, labelInLegend: "RRIF Balance" },
      2: { type: "area", color: "#F59E0B", areaOpacity: 0.16, lineWidth: 2, labelInLegend: "TFSA Balance" },
      3: { type: "line", color: "#1E293B", lineWidth: 3, pointSize: 4, labelInLegend: "Total Remaining Balance" }
    })
    .setOption("hAxis", {
      title: "Age (Jan 1)",
      slantedText: false,
      gridlines: { color: "#E2E8F0" }
    })
    .setOption("vAxis", {
      title: "Remaining Balance ($)",
      format: "$#,##0",
      minValue: 0,
      gridlines: { color: "#E2E8F0" }
    })
    .setOption("width", 1150)
    .setOption("height", 520)
    .setPosition(2, 2, 0, 0)
    .build();

  const c2Cols = hasDbPensions ? 7 : 6;
  const c2Series = hasDbPensions
    ? {
        0: { type: "bars", color: "#2E7D32" },
        1: { type: "bars", color: "#00897B" },
        2: { type: "bars", color: "#1565C0" },
        3: { type: "bars", color: "#0288D1" },
        4: { type: "bars", color: "#F59E0B" },
        5: { type: "line", color: "#334155", lineWidth: 2, lineDashStyle: [4, 4], pointSize: 3 }
      }
    : {
        0: { type: "bars", color: "#2E7D32" },
        1: { type: "bars", color: "#1565C0" },
        2: { type: "bars", color: "#0288D1" },
        3: { type: "bars", color: "#F59E0B" },
        4: { type: "line", color: "#334155", lineWidth: 2, lineDashStyle: [4, 4], pointSize: 3 }
      };

  const chart2Range = drawdownSheet.getRange(headerSubRow, cAgeCol, drawdownYears + 1, c2Cols);
  const chart2 = chartSheet.newChart()
    .setChartType(Charts.ChartType.COMBO)
    .addRange(chart2Range)
    .setNumHeaders(1)
    .setOption("useFirstColumnAsDomain", true)
    .setOption("title", `2. Annual Retirement Income & Withdrawals by Source (${cfg.provinceName})`)
    .setOption("titleTextStyle", { fontSize: 15, bold: true, color: "#1E293B" })
    .setOption("legend", { position: "top", textStyle: { fontSize: 12 } })
    .setOption("isStacked", true)
    .setOption("seriesType", "bars")
    .setOption("series", c2Series)
    .setOption("hAxis", {
      title: "Age (Jan 1)",
      slantedText: false,
      gridlines: { color: "#E2E8F0" }
    })
    .setOption("vAxis", {
      title: "Annual Income & Withdrawals ($)",
      format: "$#,##0",
      minValue: 0,
      gridlines: { color: "#E2E8F0" }
    })
    .setOption("width", 1150)
    .setOption("height", 520)
    .setPosition(29, 2, 0, 0)
    .build();

  const netRange = drawdownSheet.getRange(headerSubRow, cNetCol, drawdownYears + 1, 1);
  const taxRange = drawdownSheet.getRange(headerSubRow, cTaxCol, drawdownYears + 1, 1);
  const grossRange = drawdownSheet.getRange(headerSubRow, cGrossCol, drawdownYears + 1, 1);
  const targetRange = drawdownSheet.getRange(headerSubRow, cTgtCol, drawdownYears + 1, 1);

  const chart3 = chartSheet.newChart()
    .setChartType(Charts.ChartType.COMBO)
    .addRange(ageRange)
    .addRange(netRange)
    .addRange(taxRange)
    .addRange(grossRange)
    .addRange(targetRange)
    .setNumHeaders(1)
    .setOption("useFirstColumnAsDomain", true)
    .setOption("title", `3. Cash Flow & Tax Impact (${cfg.provinceName}): Gross, Est. ${cfg.provinceCode} Tax (incl. OAS Clawback) & Net vs. Target`)
    .setOption("titleTextStyle", { fontSize: 15, bold: true, color: "#1E293B" })
    .setOption("legend", { position: "top", textStyle: { fontSize: 12 } })
    .setOption("isStacked", true)
    .setOption("seriesType", "bars")
    .setOption("series", {
      0: { type: "bars", color: "#0D9488" },
      1: { type: "bars", color: "#E11D48" },
      2: { type: "line", color: "#475569", lineWidth: 2, lineDashStyle: [4, 4], pointSize: 3 },
      3: { type: "line", color: "#15803D", lineWidth: 3, pointSize: 0 }
    })
    .setOption("hAxis", {
      title: "Age (Jan 1)",
      slantedText: false,
      gridlines: { color: "#E2E8F0" }
    })
    .setOption("vAxis", {
      title: "Annual Cash Flow & Taxes ($)",
      format: "$#,##0",
      minValue: 0,
      gridlines: { color: "#E2E8F0" }
    })
    .setOption("width", 1150)
    .setOption("height", 520)
    .setPosition(56, 2, 0, 0)
    .build();

  chartSheet.insertChart(chart1);
  chartSheet.insertChart(chart2);
  chartSheet.insertChart(chart3);
}
