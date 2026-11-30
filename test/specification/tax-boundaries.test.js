import { describe, expect, it } from "vitest";

import { createRuntime } from "../harness/load-gas.js";

const FED_BPA_PHASEOUT_SLOPE = ((16452 - 14829) / (258482 - 181440)) * 0.14;
const MB_BPA_PHASEOUT_SLOPE = (15780 / 200000) * 0.108;

describe("tax boundary specification", () => {
  const runtime = createRuntime();
  const { to } = runtime;

  const tax = (income, province, oas = 0) =>
    to.computeCanadianTaxAndClawback_(income, oas, 1, province);
  const marginal = (income, province, oas = 0) =>
    tax(income + 1, province, oas) - tax(income, province, oas);

  it("matches hand-calculated totals at selected incomes", () => {
    // Each value was checked independently against the 2026 bracket tables,
    // BPA credits, Ontario surtax/health premium, and QC abatement.
    const cases = [
      ["ON", 100000, 21520.5544],
      ["ON", 200000, 64721.980775],
      ["QC", 100000, 25647.395375],
      ["AB", 100000, 21347.205],
      ["BC", 100000, 20295.006],
      ["MB", 200000, 67596.049015]
    ];

    for (const [province, income, expected] of cases) {
      expect(tax(income, province)).toBeCloseTo(expected, 2);
    }
  });

  it("changes marginal rates at federal and provincial bracket boundaries", () => {
    const cases = [
      ["AB", 58523, 0.285],
      ["AB", 61200, 0.305],
      ["AB", 117045, 0.36],
      ["AB", 154259, 0.38],
      ["AB", 181439, 0.38],
      ["AB", 181440, 0.29 + 0.12 + FED_BPA_PHASEOUT_SLOPE],
      ["AB", 185111, 0.29 + 0.13 + FED_BPA_PHASEOUT_SLOPE],
      ["AB", 200000, 0.29 + 0.13 + FED_BPA_PHASEOUT_SLOPE],
      ["AB", 246813, 0.29 + 0.14 + FED_BPA_PHASEOUT_SLOPE],
      ["AB", 258482, 0.33 + 0.14],
      ["ON", 53891, 0.14 + 0.0915],
      ["ON", 100000, 0.205 + 0.0915 * 1.2],
      ["ON", 190000, 0.29 + 0.1216 * 1.56 + FED_BPA_PHASEOUT_SLOPE],
      ["QC", 54345, 0.19 + 0.14 * 0.835],
      ["QC", 108680, 0.24 + 0.205 * 0.835],
      ["MB", 199999, 0.29 + 0.174 + FED_BPA_PHASEOUT_SLOPE],
      ["MB", 200000, 0.29 + 0.174 + FED_BPA_PHASEOUT_SLOPE + MB_BPA_PHASEOUT_SLOPE],
      ["MB", 300000, 0.33 + 0.174 + MB_BPA_PHASEOUT_SLOPE],
      ["MB", 400000, 0.33 + 0.174]
    ];

    for (const [province, income, expected] of cases) {
      expect(marginal(income, province)).toBeCloseTo(expected, 9);
    }
  });

  it("models OAS clawback at the threshold and caps it at OAS received", () => {
    expect(tax(95323, "ON", 8000)).toBeCloseTo(tax(95323, "ON", 0), 10);

    const firstDollarClawback = tax(95324, "ON", 8000) - tax(95324, "ON", 0);
    expect(firstDollarClawback).toBeGreaterThan(0);
    expect(firstDollarClawback).toBeCloseTo(0.1028, 3);

    const onCapDifference = tax(500000, "ON", 8000) - tax(500000, "ON", 0);
    expect(onCapDifference).toBeCloseTo(3717.632, 2);

    const qcCapDifference = tax(500000, "QC", 8000) - tax(500000, "QC", 0);
    expect(qcCapDifference).toBeCloseTo(3735.6, 2);
  });

  it("falls back to Ontario for an unknown province code", () => {
    expect(tax(100000, "XX")).toBe(tax(100000, "ON"));
    expect(tax(100000, "on")).toBe(tax(100000, "ON"));
  });

  it("applies progressive brackets with inflation scaling", () => {
    const brackets = [
      [50000, 0.1],
      [100000, 0.2],
      [Infinity, 0.3]
    ];

    expect(to.applyBrackets_(0, brackets, 1)).toBe(0);
    expect(to.applyBrackets_(-1000, brackets, 1)).toBe(0);
    expect(to.applyBrackets_(40000, brackets, 1)).toBe(4000);
    expect(to.applyBrackets_(60000, brackets, 1)).toBe(5000 + 10000 * 0.2);
    expect(to.applyBrackets_(150000, brackets, 1)).toBe(5000 + 10000 + 50000 * 0.3);
    expect(to.applyBrackets_(100000, brackets, 2)).toBe(10000);
  });

  it("matches Ontario health premium boundaries", () => {
    const cases = [
      [19999, 0],
      [20000, 0],
      [20001, 0.06],
      [25000, 300],
      [25001, 300],
      [36000, 300],
      [36001, 300.06],
      [38500, 450],
      [38501, 450],
      [48000, 450],
      [48001, 450.25],
      [48600, 600],
      [48601, 600],
      [72000, 600],
      [72001, 600.25],
      [72600, 750],
      [72601, 750],
      [200000, 750],
      [200001, 750.25],
      [200600, 900],
      [200601, 900]
    ];

    for (const [income, expected] of cases) {
      expect(to.calculateOntarioHealthPremium_(income)).toBeCloseTo(expected, 6);
    }
  });
});
