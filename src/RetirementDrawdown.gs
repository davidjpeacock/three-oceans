/**
 * ============================================================================
 * Three Oceans — Canadian Retirement & Debt Wayfinder
 * File:    RetirementDrawdown.gs
 * Version: 0.8.1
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

const CRA_FIXED_MIN_RATE_BY_AGE = {
  71: 0.0528, 72: 0.0540, 73: 0.0553, 74: 0.0567, 75: 0.0582,
  76: 0.0598, 77: 0.0617, 78: 0.0636, 79: 0.0658, 80: 0.0682,
  81: 0.0708, 82: 0.0738, 83: 0.0771, 84: 0.0808, 85: 0.0851,
  86: 0.0899, 87: 0.0955, 88: 0.1021, 89: 0.1099, 90: 0.1192,
  91: 0.1306, 92: 0.1449, 93: 0.1634, 94: 0.1879, 95: 0.2000
};

function getCraMinimumRate_(age) {
  const capped = Math.min(Math.max(50, age), 95);
  return (capped <= 70) ? (1 / (90 - capped)) : CRA_FIXED_MIN_RATE_BY_AGE[capped];
}

function accountTaxCategory_(account) {
  const name = account && account.name !== undefined ? String(account.name) : "";
  const vehicle = account && account.vehicle !== undefined ? String(account.vehicle) : "";
  const typeMatch = `${name} ${vehicle}`.toUpperCase().match(/\b(RRIF|RRSP|LIRA|LIF|TFSA)\b/);
  if (!typeMatch) return null;

  return typeMatch[1];
}

function buildDrawdownData(config, rawAccounts, lumpEvents, dbPensions, debtModel, projection) {
  const hasDbPensions = dbPensions.length > 0;
  const baseCalendarYear = (debtModel.now || new Date()).getFullYear();
  const firstDrawdownCalendarYear = firstDrawdownYear_(config);

  const OAS_CLAWBACK_THRESHOLD_2026 = 95323;

  const clampConversionAge = (value, fallback) => {
    const age = Number(value);
    return (!isNaN(age) && age >= 50 && age <= 71) ? Math.round(age) : fallback;
  };
  const rrspConversionAge = clampConversionAge(config.rrspConversionAge, 71);
  const liraConversionAge = clampConversionAge(config.liraConversionAge, 71);
  const rawLiraUnlockPercent = (config.liraUnlockPercent === undefined || config.liraUnlockPercent === null)
    ? 0
    : Math.min(1, Math.max(0, Number(config.liraUnlockPercent)));
  const liraUnlockPercent = Math.min(
    rawLiraUnlockPercent,
    getLiraUnlockCapByJurisdiction_(config.lifJurisdiction, liraConversionAge)
  );

  assignProjectionLayout_(rawAccounts, lumpEvents, debtModel);
  const projectionRowValues = projection.matchingMonth ? projection.matchingMonth.row : [];
  const accounts = [];

  rawAccounts.forEach((rawAccount) => {
    const category = accountTaxCategory_(rawAccount);
    if (!category) return;

    const startingBalance = Number(projectionRowValues[rawAccount.balCol - 1]) || 0;
    const common = {
      vehicle: rawAccount.vehicle,
      annualReturn: rawAccount.annualReturn,
      sourceRow: rawAccount.sourceRow
    };

    if (category === "LIRA" && liraUnlockPercent > 0) {
      const lockedShare = 1 - liraUnlockPercent;
      if (lockedShare > 0) {
        accounts.push(Object.assign({}, common, {
          name: `${rawAccount.name} (Locked)`,
          category: "LIRA",
          conversionTurnAge: liraConversionAge,
          availableFromTurnAge: liraConversionAge,
          initialBalance: startingBalance * lockedShare
        }));
      }
      accounts.push(Object.assign({}, common, {
        name: `${rawAccount.name} (Unlocked)`,
        category: "RRSP",
        conversionTurnAge: rrspConversionAge,
        availableFromTurnAge: liraConversionAge,
        initialBalance: startingBalance * liraUnlockPercent
      }));
      return;
    }

    const conversionTurnAge = (category === "RRSP")
      ? rrspConversionAge
      : ((category === "LIRA") ? liraConversionAge : null);
    const availableFromTurnAge = (category === "LIRA") ? liraConversionAge : 0;
    accounts.push(Object.assign({}, common, {
      name: rawAccount.name,
      category,
      conversionTurnAge,
      availableFromTurnAge,
      initialBalance: startingBalance
    }));
  });

  if (accounts.length === 0 && !hasDbPensions) return { empty: true };

  let columnCursor = 3;
  const governmentStartColumn = columnCursor;
  const totalGovernmentColumn = governmentStartColumn + 2;
  columnCursor += 3;

  const dbPensionStartColumn = hasDbPensions ? columnCursor : null;
  const totalDbPensionColumn = hasDbPensions ? columnCursor + 2 : null;
  if (hasDbPensions) {
    columnCursor += 3;
  }

  accounts.forEach((account) => {
    account.startColumn = columnCursor;
    if (account.category === "RRIF" || account.category === "RRSP") {
      account.width = 6;
      account.endColumn = columnCursor + 5;
    } else if (account.category === "LIF" || account.category === "LIRA") {
      account.width = 8;
      account.endColumn = columnCursor + 7;
    } else {
      account.width = 3;
      account.endColumn = columnCursor + 2;
    }
    columnCursor += account.width;
  });

  const summaryStartColumn = columnCursor;
  const summaryEndBalanceColumn = summaryStartColumn + 4;
  const mainTableLastColumn = summaryEndBalanceColumn;
  const chartDataStartColumn = mainTableLastColumn + 2;
  const chartHelperColumnCount = hasDbPensions ? 16 : 15;
  const totalSheetColumnCount = chartDataStartColumn + chartHelperColumnCount - 1;

  const cppLabel = (config.provinceCode === "QC") ? "QPP" : "CPP";
  const cppAdjustmentFactor = (config.cppStartAge < 65)
    ? 1 - (65 - config.cppStartAge) * 0.072
    : 1 + (config.cppStartAge - 65) * 0.084;
  const oasAdjustmentFactor = 1 + (config.oasStartAge - 65) * 0.072;

  const cppAdjustmentLabel = `${cppAdjustmentFactor >= 1 ? "+" : ""}${((cppAdjustmentFactor - 1) * 100).toFixed(1)}%`;
  const oasAdjustmentLabel = `${oasAdjustmentFactor >= 1 ? "+" : ""}${((oasAdjustmentFactor - 1) * 100).toFixed(1)}%`;

  const totalBaseDbPension = dbPensions.reduce((sum, pension) => sum + pension.annualBenefit, 0);
  const bannerCells = [
    `Residence: ${config.provinceName} (${config.provinceCode})`,
    `LIF Jur: ${config.lifJurisdiction}`,
    `Ages ${config.startAge}–${config.endAge}`,
    `RRSP->RRIF @${rrspConversionAge} | LIRA->LIF @${liraConversionAge} | Unlock ${Math.round(liraUnlockPercent * 100)}%`,
    `Target Net (${baseCalendarYear}$): $${Math.round(config.desiredAfterTaxIncome).toLocaleString()}`,
    `${cppLabel} @${config.cppStartAge} (${cppAdjustmentLabel}): $${Math.round(config.cppBase65 * cppAdjustmentFactor).toLocaleString()}`,
    `OAS @${config.oasStartAge} (${oasAdjustmentLabel}): $${Math.round(config.oasBase65 * oasAdjustmentFactor).toLocaleString()}`,
    ...(hasDbPensions ? [`DB Pension (${baseCalendarYear}$): $${Math.round(totalBaseDbPension).toLocaleString()}/yr`] : []),
    `Inflation: ${(config.inflationRate * 100).toFixed(2)}%/yr`
  ];
  const headerTopRow = 3;
  const headerSubRow = 4;
  const dataStartRow = 5;
  const drawdownYearCount = Math.max(1, config.endAge - config.startAge + 1);
  const lastDataRow = dataStartRow + drawdownYearCount - 1;

  const headerLabels = new Array(totalSheetColumnCount).fill("");
  const headerSubLabels = new Array(totalSheetColumnCount).fill("");

  headerLabels[0] = "Year";
  headerSubLabels[0] = "Calendar";
  headerLabels[1] = "Age";
  headerSubLabels[1] = "Jan 1";

  headerLabels[2] = cppLabel;
  headerSubLabels[2] = `Age ${config.cppStartAge} (${cppAdjustmentLabel})`;
  headerLabels[3] = "OAS";
  headerSubLabels[3] = `Age ${config.oasStartAge} (${oasAdjustmentLabel})`;
  headerLabels[4] = "Gov Benefits";
  headerSubLabels[4] = "Taxable Total";

  if (hasDbPensions) {
    const dbColumn = dbPensionStartColumn - 1;
    headerLabels[dbColumn] = "DB Lifetime";     headerSubLabels[dbColumn] = "Indexed Benefit";
    headerLabels[dbColumn + 1] = "DB Bridge";     headerSubLabels[dbColumn + 1] = "Until Age 65";
    headerLabels[dbColumn + 2] = "DB Pension";    headerSubLabels[dbColumn + 2] = "Taxable Total";
  }

  accounts.forEach((account) => {
    const column = account.startColumn - 1;
    const rateLabel = `${(account.annualReturn * 100).toFixed(2)}%`;
    if (account.category === "RRIF" || account.category === "RRSP") {
      const isRrsp = (account.category === "RRSP");
      headerLabels[column] = account.name;        headerSubLabels[column] = "Start Bal";
      headerLabels[column + 1] = "CRA Min %";     headerSubLabels[column + 1] = isRrsp ? `RRIF After Age ${rrspConversionAge}` : "Factor";
      headerLabels[column + 2] = "CRA Min $";     headerSubLabels[column + 2] = "Mandatory";
      headerLabels[column + 3] = "Extra Draw";    headerSubLabels[column + 3] = "Pre-Clawback";
      headerLabels[column + 4] = "Overflow";      headerSubLabels[column + 4] = "Post-TFSA";
      headerLabels[column + 5] = "End Bal";       headerSubLabels[column + 5] = rateLabel;
    } else if (account.category === "LIF" || account.category === "LIRA") {
      const isLira = (account.category === "LIRA");
      headerLabels[column] = account.name;                         headerSubLabels[column] = isLira ? `Locked Until Age ${liraConversionAge}` : "Start Bal";
      headerLabels[column + 1] = "CRA Min %";                  headerSubLabels[column + 1] = "Floor";
      headerLabels[column + 2] = `${config.lifJurisdiction} Max %`; headerSubLabels[column + 2] = "LIF Cap";
      headerLabels[column + 3] = "Min Draw $";                 headerSubLabels[column + 3] = "Mandatory";
      headerLabels[column + 4] = "Max Draw $";                 headerSubLabels[column + 4] = "LIF Ceiling";
      headerLabels[column + 5] = "Extra Draw";                 headerSubLabels[column + 5] = "Pre-Clawback";
      headerLabels[column + 6] = "Overflow";                   headerSubLabels[column + 6] = "Post-TFSA";
      headerLabels[column + 7] = "End Bal";                    headerSubLabels[column + 7] = rateLabel;
    } else {
      headerLabels[column] = account.name;         headerSubLabels[column] = "Start Bal";
      headerLabels[column + 1] = "Withdrawal"; headerSubLabels[column + 1] = "Tax-Free Shield";
      headerLabels[column + 2] = "End Bal";    headerSubLabels[column + 2] = rateLabel;
    }
  });

  const summaryColumn = summaryStartColumn - 1;
  headerLabels[summaryColumn] = "Portfolio Draw";                  headerSubLabels[summaryColumn] = "All Accounts";
  headerLabels[summaryColumn + 1] = "Total Gross";                 headerSubLabels[summaryColumn + 1] = hasDbPensions ? "Port + Gov + DB" : "Port + Gov";
  headerLabels[summaryColumn + 2] = `Est. ${config.provinceCode} Tax`;headerSubLabels[summaryColumn + 2] = "Incl. OAS Clawback";
  headerLabels[summaryColumn + 3] = "Net Income";                  headerSubLabels[summaryColumn + 3] = "After-Tax";
  headerLabels[summaryColumn + 4] = "Total End Bal";               headerSubLabels[summaryColumn + 4] = "Remaining";

  const chartColumn = chartDataStartColumn - 1;
  if (hasDbPensions) {
    headerLabels[chartColumn] = "Chart Series";                    headerSubLabels[chartColumn] = "Age";
    headerLabels[chartColumn + 1] = `${cppLabel} + OAS`;           headerSubLabels[chartColumn + 1] = `${cppLabel} + OAS`;
    headerLabels[chartColumn + 2] = "DB Pension";                  headerSubLabels[chartColumn + 2] = "DB Pension";
    headerLabels[chartColumn + 3] = "LIF Draw";                    headerSubLabels[chartColumn + 3] = "LIF Draw";
    headerLabels[chartColumn + 4] = "RRIF Draw";                   headerSubLabels[chartColumn + 4] = "RRIF Draw";
    headerLabels[chartColumn + 5] = "RRSP Draw";                   headerSubLabels[chartColumn + 5] = "RRSP Draw";
    headerLabels[chartColumn + 6] = "TFSA Draw";                   headerSubLabels[chartColumn + 6] = "TFSA Draw";
    headerLabels[chartColumn + 7] = "Total Gross";                 headerSubLabels[chartColumn + 7] = "Total Gross";
    headerLabels[chartColumn + 8] = `Est. ${config.provinceCode} Tax`;headerSubLabels[chartColumn + 8] = `Est. ${config.provinceCode} Tax`;
    headerLabels[chartColumn + 9] = "Net Income";                  headerSubLabels[chartColumn + 9] = "Net After-Tax";
    headerLabels[chartColumn + 10] = "Target Net";                 headerSubLabels[chartColumn + 10] = "Indexed Target";
    headerLabels[chartColumn + 11] = "Total End Bal";              headerSubLabels[chartColumn + 11] = "Remaining Portfolio";
    headerLabels[chartColumn + 12] = "Locked-In End Bal";          headerSubLabels[chartColumn + 12] = "LIRA + LIF Balance";
    headerLabels[chartColumn + 13] = "RRIF End Bal";               headerSubLabels[chartColumn + 13] = "RRIF Balance";
    headerLabels[chartColumn + 14] = "RRSP End Bal";               headerSubLabels[chartColumn + 14] = "RRSP Balance";
    headerLabels[chartColumn + 15] = "TFSA End Bal";               headerSubLabels[chartColumn + 15] = "TFSA Balance";
  } else {
    headerLabels[chartColumn] = "Chart Series";                   headerSubLabels[chartColumn] = "Age";
    headerLabels[chartColumn + 1] = `${cppLabel} + OAS`;          headerSubLabels[chartColumn + 1] = `${cppLabel} + OAS`;
    headerLabels[chartColumn + 2] = "LIF Draw";                   headerSubLabels[chartColumn + 2] = "LIF Draw";
    headerLabels[chartColumn + 3] = "RRIF Draw";                  headerSubLabels[chartColumn + 3] = "RRIF Draw";
    headerLabels[chartColumn + 4] = "RRSP Draw";                  headerSubLabels[chartColumn + 4] = "RRSP Draw";
    headerLabels[chartColumn + 5] = "TFSA Draw";                  headerSubLabels[chartColumn + 5] = "TFSA Draw";
    headerLabels[chartColumn + 6] = "Total Gross";                headerSubLabels[chartColumn + 6] = "Total Gross";
    headerLabels[chartColumn + 7] = `Est. ${config.provinceCode} Tax`;headerSubLabels[chartColumn + 7] = `Est. ${config.provinceCode} Tax`;
    headerLabels[chartColumn + 8] = "Net Income";                 headerSubLabels[chartColumn + 8] = "Net After-Tax";
    headerLabels[chartColumn + 9] = "Target Net";                 headerSubLabels[chartColumn + 9] = "Indexed Target";
    headerLabels[chartColumn + 10] = "Total End Bal";             headerSubLabels[chartColumn + 10] = "Remaining Portfolio";
    headerLabels[chartColumn + 11] = "Locked-In End Bal";         headerSubLabels[chartColumn + 11] = "LIRA + LIF Balance";
    headerLabels[chartColumn + 12] = "RRIF End Bal";              headerSubLabels[chartColumn + 12] = "RRIF Balance";
    headerLabels[chartColumn + 13] = "RRSP End Bal";              headerSubLabels[chartColumn + 13] = "RRSP Balance";
    headerLabels[chartColumn + 14] = "TFSA End Bal";              headerSubLabels[chartColumn + 14] = "TFSA Balance";
  }

  const runningBalances = accounts.map((account) => account.initialBalance);
  const previousLifStartingBalances = accounts.map(() => 0);
  const previousLifTotalDraws = accounts.map(() => 0);

  const dataGrid = new Array(drawdownYearCount);

  for (let yearIndex = 0; yearIndex < drawdownYearCount; yearIndex++) {
    const calendarYear = firstDrawdownCalendarYear + yearIndex;
    const age = config.startAge + yearIndex;
    const yearsFromBase = Math.max(0, calendarYear - baseCalendarYear);
    const inflationFactor = inflationFactorForYear_(config, calendarYear, baseCalendarYear);

    const indexedTargetIncome = config.desiredAfterTaxIncome * inflationFactor;
    const indexedClawbackThreshold = OAS_CLAWBACK_THRESHOLD_2026 * inflationFactor;

    const rowValues = new Array(totalSheetColumnCount).fill("");

    const cppBenefit = (age >= config.cppStartAge)
      ? config.cppBase65 * cppAdjustmentFactor * inflationFactor
      : 0;
    const oasBaseAtStart = (age >= config.oasStartAge)
      ? config.oasBase65 * oasAdjustmentFactor * inflationFactor
      : 0;
    const oasBenefit = (age >= 75) ? oasBaseAtStart * 1.1 : oasBaseAtStart;
    const totalGovernmentBenefits = cppBenefit + oasBenefit;

    let dbLifetimeTotal = 0;
    let dbBridgeTotal = 0;
    dbPensions.forEach((pension) => {
      if (age >= pension.startAge) {
        const effectiveInflationFactor = Math.pow(1 + config.inflationRate * pension.indexingShare, yearsFromBase);
        dbLifetimeTotal += pension.annualBenefit * effectiveInflationFactor;
        if (age < 65) {
          dbBridgeTotal += pension.bridgeTo65 * effectiveInflationFactor;
        }
      }
    });
    const totalDbPension = dbLifetimeTotal + dbBridgeTotal;

    rowValues[0] = calendarYear;
    rowValues[1] = age;
    rowValues[2] = cppBenefit;
    rowValues[3] = oasBenefit;
    rowValues[4] = totalGovernmentBenefits;

    if (hasDbPensions) {
      const dbColumn = dbPensionStartColumn - 1;
      rowValues[dbColumn] = dbLifetimeTotal;
      rowValues[dbColumn + 1] = dbBridgeTotal;
      rowValues[dbColumn + 2] = totalDbPension;
    }

    const turnedAge = turnedAgeForYear_(config, age);
    const accountStates = accounts.map((account, accountIndex) => {
      const startingBalance = runningBalances[accountIndex];
      const available = (account.availableFromTurnAge === undefined) || turnedAge >= account.availableFromTurnAge;
      const isLira = (account.category === "LIRA");
      const isLif = (account.category === "LIF") || (isLira && available);
      const isRrifAccount = (account.category === "RRIF");
      const isRrspAccount = (account.category === "RRSP");
      const isRrifIncome = isRrifAccount ||
        (isRrspAccount && account.conversionTurnAge !== null && turnedAge > account.conversionTurnAge);
      const rrifMinimumApplies = available && (
        isRrifIncome ||
        account.category === "LIF" ||
        (isLira && turnedAge > account.conversionTurnAge)
      );

      const minimumRate = rrifMinimumApplies ? getCraMinimumRate_(age) : 0;
      const minimumDraw = available ? Math.min(startingBalance, startingBalance * minimumRate) : 0;
      let maximumRate = available ? 1 : 0;
      let maximumDraw = available ? startingBalance : 0;

      if (isLif) {
        maximumRate = getLifMaxRateByJurisdiction_(age, config.lifJurisdiction);
        maximumDraw = Math.min(startingBalance, startingBalance * maximumRate);
        const isFirstLifYear = (account.category === "LIF" && yearIndex === 0) ||
          (isLira && turnedAge === account.conversionTurnAge);
        if (!isFirstLifYear && maximumRate < 1.0) {
          const priorYearEarnings = Math.max(0, previousLifStartingBalances[accountIndex] - previousLifTotalDraws[accountIndex]) * account.annualReturn;
          maximumDraw = Math.min(startingBalance, Math.max(startingBalance * maximumRate, priorYearEarnings));
        }
      }

      const drawGroup = isLif ? "LIF" : (isRrifAccount ? "RRIF" : (isRrspAccount ? "RRSP" : null));
      const availableRoom = available ? Math.max(0, maximumDraw - minimumDraw) : 0;

      return {
        startingBalance,
        available,
        isLif,
        isRrifAccount,
        isRrspAccount,
        isRrifIncome,
        drawGroup,
        minimumRate,
        minimumDraw,
        maximumRate,
        maximumDraw,
        availableRoom,
        withdrawal: 0,
        extraDraw: 0,
        overflowDraw: 0,
        endingBalance: 0
      };
    });

    let taxableIncome = totalGovernmentBenefits + totalDbPension;
    accounts.forEach((account, accountIndex) => {
      taxableIncome += accountStates[accountIndex].minimumDraw;
    });

    if (indexedTargetIncome > 0) {
      ["LIF", "RRIF", "RRSP"].forEach((targetGroup) => {
        accounts.forEach((account, accountIndex) => {
          const accountState = accountStates[accountIndex];
          if (accountState.drawGroup !== targetGroup) return;
          const availableRoom = Math.max(0, accountState.availableRoom - accountState.extraDraw);
          if (availableRoom <= 0) return;

          const clawbackRoom = (oasBenefit > 0)
            ? Math.max(0, indexedClawbackThreshold - taxableIncome)
            : availableRoom;
          if (clawbackRoom <= 0) return;

          const grossNeeded = solveGrossNeededForNet_(
            taxableIncome,
            oasBenefit,
            indexedTargetIncome,
            0,
            inflationFactor,
            config.provinceCode
          );
          const withdrawalAmount = Math.min(availableRoom, clawbackRoom, grossNeeded);
          accountState.extraDraw = withdrawalAmount;
          taxableIncome += withdrawalAmount;
        });
      });
    }

    let tfsaTotalWithdrawal = 0;
    if (indexedTargetIncome > 0) {
      accounts.forEach((account, accountIndex) => {
        if (account.category !== "TFSA") return;
        const accountState = accountStates[accountIndex];
        const currentTax = computeCanadianTaxAndClawback_(taxableIncome, oasBenefit, inflationFactor, config.provinceCode);
        const currentNet = (taxableIncome - currentTax) + tfsaTotalWithdrawal;
        const netShortfall = Math.max(0, indexedTargetIncome - currentNet);
        const withdrawalAmount = Math.min(accountState.startingBalance, netShortfall);
        accountState.withdrawal = withdrawalAmount;
        tfsaTotalWithdrawal += withdrawalAmount;
      });
    }

    if (indexedTargetIncome > 0) {
      ["LIF", "RRIF", "RRSP"].forEach((targetGroup) => {
        accounts.forEach((account, accountIndex) => {
          const accountState = accountStates[accountIndex];
          if (accountState.drawGroup !== targetGroup) return;
          const availableOverflow = Math.max(0, accountState.availableRoom - accountState.extraDraw - accountState.overflowDraw);
          if (availableOverflow <= 0) return;

          const grossNeeded = solveGrossNeededForNet_(
            taxableIncome,
            oasBenefit,
            indexedTargetIncome,
            tfsaTotalWithdrawal,
            inflationFactor,
            config.provinceCode
          );
          const withdrawalAmount = Math.min(availableOverflow, grossNeeded);
          accountState.overflowDraw = withdrawalAmount;
          taxableIncome += withdrawalAmount;
        });
      });
    }

    let lifDrawTotal = 0;
    let rrifDrawTotal = 0;
    let rrspDrawTotal = 0;
    let lifEndingBalanceTotal = 0;
    let rrifEndingBalanceTotal = 0;
    let rrspEndingBalanceTotal = 0;
    let tfsaEndingBalanceTotal = 0;
    let totalEndingBalance = 0;

    accounts.forEach((account, accountIndex) => {
      const accountState = accountStates[accountIndex];
      const column = account.startColumn - 1;

      if (account.category === "RRIF" || account.category === "RRSP") {
        const totalWithdrawal = accountState.minimumDraw + accountState.extraDraw + accountState.overflowDraw;
        accountState.endingBalance = Math.max(0, (accountState.startingBalance - totalWithdrawal) * (1 + account.annualReturn));
        if (accountState.isRrifIncome) {
          rrifDrawTotal += totalWithdrawal;
          rrifEndingBalanceTotal += accountState.endingBalance;
        } else {
          rrspDrawTotal += totalWithdrawal;
          rrspEndingBalanceTotal += accountState.endingBalance;
        }

        rowValues[column] = accountState.startingBalance;
        rowValues[column + 1] = accountState.minimumRate;
        rowValues[column + 2] = accountState.minimumDraw;
        rowValues[column + 3] = accountState.extraDraw;
        rowValues[column + 4] = accountState.overflowDraw;
        rowValues[column + 5] = accountState.endingBalance;
      } else if (account.category === "LIF" || account.category === "LIRA") {
        const totalWithdrawal = accountState.minimumDraw + accountState.extraDraw + accountState.overflowDraw;
        accountState.endingBalance = Math.max(0, (accountState.startingBalance - totalWithdrawal) * (1 + account.annualReturn));
        lifDrawTotal += totalWithdrawal;
        lifEndingBalanceTotal += accountState.endingBalance;
        previousLifStartingBalances[accountIndex] = accountState.startingBalance;
        previousLifTotalDraws[accountIndex] = totalWithdrawal;

        rowValues[column] = accountState.startingBalance;
        rowValues[column + 1] = accountState.minimumRate;
        rowValues[column + 2] = accountState.maximumRate;
        rowValues[column + 3] = accountState.minimumDraw;
        rowValues[column + 4] = accountState.maximumDraw;
        rowValues[column + 5] = accountState.extraDraw;
        rowValues[column + 6] = accountState.overflowDraw;
        rowValues[column + 7] = accountState.endingBalance;
      } else {
        accountState.endingBalance = Math.max(0, (accountState.startingBalance - accountState.withdrawal) * (1 + account.annualReturn));
        tfsaEndingBalanceTotal += accountState.endingBalance;
        rowValues[column] = accountState.startingBalance;
        rowValues[column + 1] = accountState.withdrawal;
        rowValues[column + 2] = accountState.endingBalance;
      }

      runningBalances[accountIndex] = accountState.endingBalance;
      totalEndingBalance += accountState.endingBalance;
    });

    const portfolioWithdrawal = lifDrawTotal + rrifDrawTotal + rrspDrawTotal + tfsaTotalWithdrawal;
    const totalGross = portfolioWithdrawal + totalGovernmentBenefits + totalDbPension;
    const estimatedTax = computeCanadianTaxAndClawback_(taxableIncome, oasBenefit, inflationFactor, config.provinceCode);
    const netIncome = totalGross - estimatedTax;

    rowValues[summaryColumn] = portfolioWithdrawal;
    rowValues[summaryColumn + 1] = totalGross;
    rowValues[summaryColumn + 2] = estimatedTax;
    rowValues[summaryColumn + 3] = netIncome;
    rowValues[summaryColumn + 4] = totalEndingBalance;

    if (hasDbPensions) {
      rowValues[chartColumn] = age;
      rowValues[chartColumn + 1] = totalGovernmentBenefits;
      rowValues[chartColumn + 2] = totalDbPension;
      rowValues[chartColumn + 3] = lifDrawTotal;
      rowValues[chartColumn + 4] = rrifDrawTotal;
      rowValues[chartColumn + 5] = rrspDrawTotal;
      rowValues[chartColumn + 6] = tfsaTotalWithdrawal;
      rowValues[chartColumn + 7] = totalGross;
      rowValues[chartColumn + 8] = estimatedTax;
      rowValues[chartColumn + 9] = netIncome;
      rowValues[chartColumn + 10] = indexedTargetIncome;
      rowValues[chartColumn + 11] = totalEndingBalance;
      rowValues[chartColumn + 12] = lifEndingBalanceTotal;
      rowValues[chartColumn + 13] = rrifEndingBalanceTotal;
      rowValues[chartColumn + 14] = rrspEndingBalanceTotal;
      rowValues[chartColumn + 15] = tfsaEndingBalanceTotal;
    } else {
      rowValues[chartColumn] = age;
      rowValues[chartColumn + 1] = totalGovernmentBenefits;
      rowValues[chartColumn + 2] = lifDrawTotal;
      rowValues[chartColumn + 3] = rrifDrawTotal;
      rowValues[chartColumn + 4] = rrspDrawTotal;
      rowValues[chartColumn + 5] = tfsaTotalWithdrawal;
      rowValues[chartColumn + 6] = totalGross;
      rowValues[chartColumn + 7] = estimatedTax;
      rowValues[chartColumn + 8] = netIncome;
      rowValues[chartColumn + 9] = indexedTargetIncome;
      rowValues[chartColumn + 10] = totalEndingBalance;
      rowValues[chartColumn + 11] = lifEndingBalanceTotal;
      rowValues[chartColumn + 12] = rrifEndingBalanceTotal;
      rowValues[chartColumn + 13] = rrspEndingBalanceTotal;
      rowValues[chartColumn + 14] = tfsaEndingBalanceTotal;
    }

    dataGrid[yearIndex] = rowValues;
  }

  return {
    empty: false,
    config,
    accounts,
    dbPensions,
    hasDbPensions,
    baseCalendarYear,
    firstDrawdownCalendarYear,
    bannerCells,
    headerTopRow,
    headerSubRow,
    dataStartRow,
    drawdownYearCount,
    lastDataRow,
    totalSheetColumnCount,
    governmentStartColumn,
    totalGovernmentColumn,
    dbPensionStartColumn,
    totalDbPensionColumn,
    summaryStartColumn,
    summaryEndBalanceColumn,
    chartDataStartColumn,
    chartHelperColumnCount,
    headerLabels,
    headerSubLabels,
    dataGrid
  };
}

function renderDrawdownSheet(spreadsheet, drawdown, options, viewport) {
  const {
    config,
    accounts,
    hasDbPensions,
    bannerCells,
    headerTopRow,
    headerSubRow,
    dataStartRow,
    drawdownYearCount,
    lastDataRow,
    totalSheetColumnCount,
    governmentStartColumn,
    totalGovernmentColumn,
    dbPensionStartColumn,
    totalDbPensionColumn,
    summaryStartColumn,
    summaryEndBalanceColumn,
    chartDataStartColumn,
    chartHelperColumnCount,
    headerLabels,
    headerSubLabels,
    dataGrid
  } = drawdown;

  let drawdownSheet = spreadsheet.getSheetByName("Drawdown");
  if (!drawdownSheet) {
    drawdownSheet = spreadsheet.insertSheet("Drawdown");
  } else {
    drawdownSheet.clear();
  }
  drawdownSheet.setFrozenRows(0);
  drawdownSheet.setFrozenColumns(0);

  drawdownSheet.getRange(1, 1, 1, bannerCells.length)
    .setValues([bannerCells])
    .setFontWeight("bold")
    .setBackground("#EDF2F7");

  drawdownSheet.getRange(headerTopRow, 1, 2, totalSheetColumnCount)
    .setValues([headerLabels, headerSubLabels])
    .setFontWeight("bold")
    .setHorizontalAlignment("left");
  drawdownSheet.getRange(headerSubRow, 1, 1, totalSheetColumnCount).setFontStyle("italic");

  drawdownSheet.getRange(dataStartRow, 1, drawdownYearCount, totalSheetColumnCount).setValues(dataGrid);

  drawdownSheet.getRange(dataStartRow, 1, drawdownYearCount, 2)
    .setFontWeight("bold")
    .setHorizontalAlignment("left")
    .setNumberFormat("0");
  drawdownSheet.getRange(dataStartRow, 3, drawdownYearCount, 3).setNumberFormat("$#,##0.00");

  if (hasDbPensions) {
    drawdownSheet.getRange(dataStartRow, dbPensionStartColumn, drawdownYearCount, 3).setNumberFormat("$#,##0.00");
  }

  accounts.forEach((account) => {
    if (account.category === "RRIF" || account.category === "RRSP") {
      drawdownSheet.getRange(dataStartRow, account.startColumn, drawdownYearCount, 1).setNumberFormat("$#,##0.00");
      drawdownSheet.getRange(dataStartRow, account.startColumn + 1, drawdownYearCount, 1).setNumberFormat("0.00%");
      drawdownSheet.getRange(dataStartRow, account.startColumn + 2, drawdownYearCount, 4).setNumberFormat("$#,##0.00");
    } else if (account.category === "LIF" || account.category === "LIRA") {
      drawdownSheet.getRange(dataStartRow, account.startColumn, drawdownYearCount, 1).setNumberFormat("$#,##0.00");
      drawdownSheet.getRange(dataStartRow, account.startColumn + 1, drawdownYearCount, 2).setNumberFormat("0.00%");
      drawdownSheet.getRange(dataStartRow, account.startColumn + 3, drawdownYearCount, 5).setNumberFormat("$#,##0.00");
    } else {
      drawdownSheet.getRange(dataStartRow, account.startColumn, drawdownYearCount, 3).setNumberFormat("$#,##0.00");
    }
  });

  drawdownSheet.getRange(dataStartRow, summaryStartColumn, drawdownYearCount, 5)
    .setFontWeight("normal")
    .setNumberFormat("$#,##0.00");

  drawdownSheet.getRange(dataStartRow, chartDataStartColumn, drawdownYearCount, 1)
    .setNumberFormat("0")
    .setHorizontalAlignment("left");
  drawdownSheet.getRange(dataStartRow, chartDataStartColumn + 1, drawdownYearCount, chartHelperColumnCount - 1)
    .setNumberFormat("$#,##0.00");

  drawdownSheet.getRange(headerTopRow, 1, 2, 2).setBackground("#C5D7EB");
  drawdownSheet.getRange(dataStartRow, 1, drawdownYearCount, 2).setBackground("#DCE7F3");

  drawdownSheet.getRange(headerTopRow, governmentStartColumn, drawdownYearCount + 2, 3).setBackground("#FFFFFF");
  drawdownSheet.getRange(headerTopRow, governmentStartColumn, 2, 3).setBackground("#EDF2F7");

  let colorToggleOffset = 0;
  if (hasDbPensions) {
    drawdownSheet.getRange(headerTopRow, dbPensionStartColumn, drawdownYearCount + 2, 3).setBackground("#DCE7F3");
    drawdownSheet.getRange(headerTopRow, dbPensionStartColumn, 2, 3).setBackground("#C5D7EB");
    colorToggleOffset = 1;
  }

  accounts.forEach((account, index) => {
    const isBlue = ((index + colorToggleOffset) % 2 === 0);
    drawdownSheet.getRange(headerTopRow, account.startColumn, drawdownYearCount + 2, account.width)
      .setBackground(isBlue ? "#DCE7F3" : "#FFFFFF");
    drawdownSheet.getRange(headerTopRow, account.startColumn, 2, account.width)
      .setBackground(isBlue ? "#C5D7EB" : "#EDF2F7");
  });

  const sumIsBlue = ((accounts.length + colorToggleOffset) % 2 === 0);
  drawdownSheet.getRange(headerTopRow, summaryStartColumn, drawdownYearCount + 2, 5)
    .setBackground(sumIsBlue ? "#DCE7F3" : "#FFFFFF");
  drawdownSheet.getRange(headerTopRow, summaryStartColumn, 2, 5)
    .setBackground(sumIsBlue ? "#C5D7EB" : "#EDF2F7");

  const groupEndCols = [
    2,
    totalGovernmentColumn,
    ...(hasDbPensions ? [totalDbPensionColumn] : []),
    ...accounts.map((account) => account.endColumn),
    summaryEndBalanceColumn
  ];
  applyTableGroupBorders_(drawdownSheet, headerTopRow, headerSubRow, lastDataRow, groupEndCols);

  const borderColor = "#455A64";
  const thick = SpreadsheetApp.BorderStyle.SOLID_THICK;
  drawdownSheet.getRange(headerTopRow, chartDataStartColumn, drawdownYearCount + 2, chartHelperColumnCount)
    .setBackground("#F8FAFC")
    .setBorder(true, true, true, true, false, false, borderColor, thick);
  drawdownSheet.getRange(headerTopRow, chartDataStartColumn, 2, chartHelperColumnCount)
    .setBackground("#E2E8F0")
    .setBorder(true, true, true, true, false, false, borderColor, thick);

  buildDrawdownCharts_(spreadsheet, drawdownSheet, headerSubRow, drawdownYearCount, chartDataStartColumn, hasDbPensions, config);

  drawdownSheet.setFrozenRows(4);
  drawdownSheet.setFrozenColumns(2);

  if (!options.skipFlush) SpreadsheetApp.flush();
  drawdownSheet.autoResizeColumns(1, totalSheetColumnCount);
  for (let columnIndex = 1; columnIndex <= totalSheetColumnCount; columnIndex++) {
    drawdownSheet.setColumnWidth(columnIndex, drawdownSheet.getColumnWidth(columnIndex) + 14);
  }
  if (!options.skipOrdering) enforceSheetOrder_(spreadsheet);
  if (!options.skipViewport) restoreViewport_(spreadsheet, viewport);
}

function buildDrawdownSheet(snapshot, options, debtModelOverride, projectionOverride) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  const resolvedOptions = options || {};
  const viewport = resolvedOptions.skipViewport ? null : captureViewport_(spreadsheet);
  const setupSheet = resolvedOptions.skipEnsure
    ? spreadsheet.getSheetByName("Setup")
    : ensureSetupSheet_(spreadsheet);
  const resolvedSnapshot = snapshot || readSetupSnapshot_(setupSheet);
  const config = readSetupConfig_(setupSheet, resolvedSnapshot);
  const dbPensions = readDefinedBenefitPensions_(setupSheet, resolvedSnapshot);
  const debtModel = debtModelOverride || computeDebtModel(resolvedSnapshot, spreadsheet);
  const projection = projectionOverride || buildProjectionData(resolvedSnapshot, debtModel, debtModel.now);
  const { accounts: setupAccounts, lumpEvents } = readAccountsAndLumpSums_(setupSheet, resolvedSnapshot);
  const drawdown = buildDrawdownData(config, setupAccounts, lumpEvents, dbPensions, debtModel, projection);

  if (drawdown.empty) return;
  renderDrawdownSheet(spreadsheet, drawdown, resolvedOptions, viewport);
}

function buildDrawdownCharts_(spreadsheet, drawdownSheet, headerSubRow, drawdownYearCount, chartDataStartColumn, hasDbPensions, config) {
  const ageColumn = chartDataStartColumn;
  const grossIncomeColumn = chartDataStartColumn + (hasDbPensions ? 7 : 6);
  const taxColumn = chartDataStartColumn + (hasDbPensions ? 8 : 7);
  const netIncomeColumn = chartDataStartColumn + (hasDbPensions ? 9 : 8);
  const targetNetColumn = chartDataStartColumn + (hasDbPensions ? 10 : 9);
  const totalBalanceColumn = chartDataStartColumn + (hasDbPensions ? 11 : 10);
  const lifBalanceColumn = chartDataStartColumn + (hasDbPensions ? 12 : 11);
  const rrifBalanceColumn = chartDataStartColumn + (hasDbPensions ? 13 : 12);
  const rrspBalanceColumn = chartDataStartColumn + (hasDbPensions ? 14 : 13);
  const tfsaBalanceColumn = chartDataStartColumn + (hasDbPensions ? 15 : 14);

  let chartSheet = spreadsheet.getSheetByName("Drawdown Charts");
  if (!chartSheet) {
    chartSheet = spreadsheet.insertSheet("Drawdown Charts");
  } else {
    chartSheet.clear();
    chartSheet.getCharts().forEach((chart) => chartSheet.removeChart(chart));
  }

  const ageRange = drawdownSheet.getRange(headerSubRow, ageColumn, drawdownYearCount + 1, 1);

  const lifBalRange = drawdownSheet.getRange(headerSubRow, lifBalanceColumn, drawdownYearCount + 1, 1);
  const rrifBalRange = drawdownSheet.getRange(headerSubRow, rrifBalanceColumn, drawdownYearCount + 1, 1);
  const rrspBalRange = drawdownSheet.getRange(headerSubRow, rrspBalanceColumn, drawdownYearCount + 1, 1);
  const tfsaBalRange = drawdownSheet.getRange(headerSubRow, tfsaBalanceColumn, drawdownYearCount + 1, 1);
  const totBalRange = drawdownSheet.getRange(headerSubRow, totalBalanceColumn, drawdownYearCount + 1, 1);

  const balanceChart = chartSheet.newChart()
    .setChartType(Charts.ChartType.COMBO)
    .addRange(ageRange)
    .addRange(lifBalRange)
    .addRange(rrifBalRange)
    .addRange(rrspBalRange)
    .addRange(tfsaBalRange)
    .addRange(totBalRange)
    .setNumHeaders(1)
    .setOption("useFirstColumnAsDomain", true)
    .setOption("title", `1. Remaining Portfolio Balance (${config.provinceName}): Account Balances & Combined Total`)
    .setOption("titleTextStyle", { fontSize: 15, bold: true, color: "#1E293B" })
    .setOption("legend", { position: "top", textStyle: { fontSize: 12 } })
    .setOption("isStacked", false)
    .setOption("series", {
      0: { type: "area", color: "#1565C0", areaOpacity: 0.16, lineWidth: 2, labelInLegend: "Locked-In Balance" },
      1: { type: "area", color: "#0288D1", areaOpacity: 0.16, lineWidth: 2, labelInLegend: "RRIF Balance" },
      2: { type: "area", color: "#7E57C2", areaOpacity: 0.16, lineWidth: 2, labelInLegend: "RRSP Balance" },
      3: { type: "area", color: "#F59E0B", areaOpacity: 0.16, lineWidth: 2, labelInLegend: "TFSA Balance" },
      4: { type: "line", color: "#1E293B", lineWidth: 3, pointSize: 4, labelInLegend: "Total Remaining Balance" }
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

  const incomeChartColumnCount = hasDbPensions ? 8 : 7;
  const incomeChartSeries = hasDbPensions
    ? {
        0: { type: "bars", color: "#2E7D32" },
        1: { type: "bars", color: "#00897B" },
        2: { type: "bars", color: "#1565C0" },
        3: { type: "bars", color: "#0288D1" },
        4: { type: "bars", color: "#7E57C2" },
        5: { type: "bars", color: "#F59E0B" },
        6: { type: "line", color: "#334155", lineWidth: 2, lineDashStyle: [4, 4], pointSize: 3 }
      }
    : {
        0: { type: "bars", color: "#2E7D32" },
        1: { type: "bars", color: "#1565C0" },
        2: { type: "bars", color: "#0288D1" },
        3: { type: "bars", color: "#7E57C2" },
        4: { type: "bars", color: "#F59E0B" },
        5: { type: "line", color: "#334155", lineWidth: 2, lineDashStyle: [4, 4], pointSize: 3 }
      };

  const chart2Range = drawdownSheet.getRange(headerSubRow, ageColumn, drawdownYearCount + 1, incomeChartColumnCount);
  const incomeChart = chartSheet.newChart()
    .setChartType(Charts.ChartType.COMBO)
    .addRange(chart2Range)
    .setNumHeaders(1)
    .setOption("useFirstColumnAsDomain", true)
    .setOption("title", `2. Annual Retirement Income & Withdrawals by Source (${config.provinceName})`)
    .setOption("titleTextStyle", { fontSize: 15, bold: true, color: "#1E293B" })
    .setOption("legend", { position: "top", textStyle: { fontSize: 12 } })
    .setOption("isStacked", true)
    .setOption("seriesType", "bars")
    .setOption("series", incomeChartSeries)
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

  const netRange = drawdownSheet.getRange(headerSubRow, netIncomeColumn, drawdownYearCount + 1, 1);
  const taxRange = drawdownSheet.getRange(headerSubRow, taxColumn, drawdownYearCount + 1, 1);
  const grossRange = drawdownSheet.getRange(headerSubRow, grossIncomeColumn, drawdownYearCount + 1, 1);
  const targetRange = drawdownSheet.getRange(headerSubRow, targetNetColumn, drawdownYearCount + 1, 1);

  const cashFlowChart = chartSheet.newChart()
    .setChartType(Charts.ChartType.COMBO)
    .addRange(ageRange)
    .addRange(netRange)
    .addRange(taxRange)
    .addRange(grossRange)
    .addRange(targetRange)
    .setNumHeaders(1)
    .setOption("useFirstColumnAsDomain", true)
    .setOption("title", `3. Cash Flow & Tax Impact (${config.provinceName}): Gross, Est. ${config.provinceCode} Tax (incl. OAS Clawback) & Net vs. Target`)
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

  chartSheet.insertChart(balanceChart);
  chartSheet.insertChart(incomeChart);
  chartSheet.insertChart(cashFlowChart);
}

/**
 * Shared drawdown time and inflation helpers.
 */
function isBornJanuaryFirst_(config) {
  return config.birthMonth === 1 && config.birthDay === 1;
}
function turnedAgeForYear_(config, age) {
  return age + (isBornJanuaryFirst_(config) ? 0 : 1);
}
function firstDrawdownYear_(config) {
  return config.birthYear + config.startAge + (isBornJanuaryFirst_(config) ? 0 : 1);
}
function inflationFactorForYear_(config, calYear, baseCalendarYear) {
  const yearsFromBase = Math.max(0, calYear - baseCalendarYear);
  return Math.pow(1 + config.inflationRate, yearsFromBase);
}
