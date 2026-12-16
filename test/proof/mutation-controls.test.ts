import { describe, expect, it } from "vitest";

import {
  allocateDebtRollover,
  buildDebtModel,
  evaluateRolloverMatch,
  simulateDebtPayoff,
} from "../../src/model/debt";
import { buildCapacityReport } from "../../src/model/capacity";
import { buildDrawdown, rdspTaxableShare } from "../../src/model/drawdown";
import { addMonths, yearMonth } from "../../src/model/dates";
import { computeGis } from "../../src/model/gis";
import { computeHouseholdTax } from "../../src/model/household-tax";
import { GIS_2026 } from "../../src/model/tax-config";
import { buildProjection } from "../../src/model/projection";
import {
  applyBrackets,
  calculateOntarioHealthPremium,
  computeCanadianTaxAndClawback,
  getCraMinimumRate,
  getLifMaxRateByJurisdiction,
  solveGrossNeededForNet,
} from "../../src/model/tax";
import { buildColumnRegistry } from "../../src/model/columns";
import { buildTimeline } from "../../src/model/timeline";
import { liraUnlockCapFor } from "../../src/model/tax-config";
import type { Loan } from "../../src/schema/scenario";
import {
  consumeContribution,
  contributionRoom,
} from "../../src/model/spousal";
import {
  bracketTax,
  referenceMarginalRate,
  referenceSolveGrossNeededForNet,
  referenceTax,
} from "./reference/tax";
import { referenceDebt } from "./reference/debt";
import { LIF_ANCHORS } from "./reference/lif";
import { compoundBalance, monthlyRate } from "./reference/projection";
import {
  TODAY,
  account,
  baseScenario,
  buildModel,
  householdScenario,
  loan,
  pension,
} from "../fixtures/scenarios";
import { assertProofClose } from "./tolerance";

type MutationControl = {
  readonly id: string;
  readonly rule: string;
  readonly check: (mutate: boolean) => void;
};

function marginal(
  fn: (income: number) => number,
  income: number,
): number {
  return fn(income + 1) - fn(income);
}

function taxAt(
  income: number,
  oas: number,
  factor: number,
  province: string,
  age = 70,
): number {
  return computeCanadianTaxAndClawback({
    netWorldIncome: income,
    oasReceived: oas,
    inflationFactor: factor,
    provinceCode: province,
    age,
  });
}

function oneYearDrawdown(
  type: "RRSP" | "RRIF" | "LIF" | "TFSA",
  startBalance: number,
  target: number,
  overrides: {
    rrspConversionAge?: number;
    oas?: number;
  } = {},
) {
  const scenario = baseScenario({
    birthDate: "1970-06-15",
    planStartAge: 65,
    planEndAge: 65,
    rrspConversionAge: overrides.rrspConversionAge ?? 71,
    desiredAfterTaxIncome: target,
    desiredIncomeUnit: "Annual",
    inflationRate: 0,
    oas: { baseAt65: overrides.oas ?? 0, startAge: 65 },
    accounts: [
      account("a_1", type, {
        startBalance,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0,
      }),
    ],
  });
  const projection = buildProjection(scenario, TODAY);
  return buildDrawdown(scenario, TODAY, projection).rows[0];
}

function survivorModel() {
  const scenario = householdScenario({
    birthDate: "1970-06-15",
    planStartAge: 65,
    planEndAge: 90,
    desiredAfterTaxIncome: 60_000,
    desiredIncomeUnit: "Annual",
    inflationRate: 0,
    accounts: [
      account("p1_rrsp", "RRSP", {
        owner: "person_1",
        startBalance: 400_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0,
      }),
      account("p2_rrsp", "RRSP", {
        owner: "person_2",
        startBalance: 300_000,
        contributionAmount: 0,
        contributionFrequency: "Monthly",
        annualReturn: 0,
      }),
    ],
    partner: {
      birthDate: "1970-06-15",
      planStartAge: 65,
      planEndAge: 85,
    },
    survivor: { spendingPercent: 0.7, cppSurvivorPercent: 0.6 },
  });
  const projection = buildProjection(scenario, TODAY);
  return {
    scenario,
    drawdown: buildDrawdown(scenario, TODAY, projection),
  };
}

function valueOf(
  row: { values: Readonly<Record<string, number | string | boolean>> } | undefined,
  key: string,
): number {
  const value = row?.values[key];
  return typeof value === "number" ? value : 0;
}

const CONTROLS: MutationControl[] = [
  {
    id: "tax-bracket-rate",
    rule: "federal and provincial bracket rates",
    check: (mutate) => {
      const brackets = [
        [50_000, 0.1],
        [Infinity, 0.2],
      ] as const;
      const actual = applyBrackets(75_000, brackets, 1);
      const expected = bracketTax(75_000, brackets, 1);
      assertProofClose(actual, mutate ? expected + 1 : expected, "bracket rate");
    },
  },
  {
    id: "tax-bracket-threshold",
    rule: "bracket thresholds",
    check: (mutate) => {
      const actual = applyBrackets(
        50_000,
        [
          [60_000, 0.1],
          [Infinity, 0.2],
        ],
        1,
      );
      assertProofClose(actual, mutate ? 6_000 : 5_000, "bracket threshold");
    },
  },
  {
    id: "tax-federal-bpa-slope",
    rule: "federal BPA phaseout",
    check: (mutate) => {
      const actual = marginal(
        (income) => taxAt(income, 0, 1, "AB"),
        200_000,
      );
      const expected = referenceMarginalRate(200_000, "AB", 70);
      const bpaSlope = ((16_452 - 14_829) / (258_482 - 181_440)) * 0.14;
      assertProofClose(
        actual,
        mutate ? expected - bpaSlope : expected,
        "federal BPA slope",
        "tax",
      );
    },
  },
  {
    id: "tax-manitoba-bpa-slope",
    rule: "Manitoba BPA phaseout",
    check: (mutate) => {
      const actual = marginal(
        (income) => taxAt(income, 0, 1, "MB"),
        300_000,
      );
      const expected = referenceMarginalRate(300_000, "MB", 70);
      const bpaSlope = (15_780 / 200_000) * 0.108;
      assertProofClose(
        actual,
        mutate ? expected - bpaSlope : expected,
        "Manitoba BPA slope",
        "tax",
      );
    },
  },
  {
    id: "tax-ontario-surtax",
    rule: "Ontario surtax",
    check: (mutate) => {
      const actual = taxAt(100_000, 0, 1, "ON");
      const expected = referenceTax(100_000, 0, 1, "ON", 70);
      assertProofClose(
        actual,
        mutate ? expected - 100 : expected,
        "Ontario surtax",
        "tax",
      );
    },
  },
  {
    id: "tax-health-premium",
    rule: "Ontario health premium top band",
    check: (mutate) => {
      const actual = calculateOntarioHealthPremium(300_000);
      assertProofClose(actual, mutate ? 750 : 900, "health premium");
    },
  },
  {
    id: "tax-oas-clawback-rate",
    rule: "OAS clawback rate",
    check: (mutate) => {
      const actual = taxAt(150_000, 8_000, 1, "ON");
      const expected = referenceTax(150_000, 8_000, 1, "ON", 70);
      assertProofClose(
        actual,
        mutate ? expected - 500 : expected,
        "OAS clawback",
        "tax",
      );
    },
  },
  {
    id: "tax-gross-up-solver",
    rule: "gross-up bisection",
    check: (mutate) => {
      const actual = solveGrossNeededForNet(0, 0, 50_000, 0, 1, "ON", 70);
      const expected = referenceSolveGrossNeededForNet(
        0,
        0,
        50_000,
        0,
        1,
        70,
        "ON",
      );
      assertProofClose(
        actual,
        mutate ? expected * 1.01 : expected,
        "gross-up",
        "bisectionNet",
      );
    },
  },
  {
    id: "lif-age-floor",
    rule: "LIF age floor",
    check: (mutate) => {
      const actual = getLifMaxRateByJurisdiction(49, "ON");
      assertProofClose(actual, mutate ? 0.0623 : 0, "LIF age floor", "rate");
    },
  },
  {
    id: "lif-index",
    rule: "LIF schedule index",
    check: (mutate) => {
      const actual = getLifMaxRateByJurisdiction(65, "ON");
      const expected = LIF_ANCHORS.standard[65] ?? 0;
      assertProofClose(
        actual,
        mutate ? expected + 0.001 : expected,
        "LIF index",
        "rate",
      );
    },
  },
  {
    id: "cra-reciprocal",
    rule: "CRA reciprocal minimum",
    check: (mutate) => {
      const actual = getCraMinimumRate(60);
      const expected = 1 / (90 - 60);
      assertProofClose(
        actual,
        mutate ? 1 / (91 - 60) : expected,
        "CRA reciprocal",
        "rate",
      );
    },
  },
  {
    id: "cra-age-cap",
    rule: "CRA age-95 cap",
    check: (mutate) => {
      const actual = getCraMinimumRate(100);
      assertProofClose(actual, mutate ? 0.25 : 0.2, "CRA cap", "rate");
    },
  },
  {
    id: "lira-unlock-age-gate",
    rule: "LIRA unlock age gate",
    check: (mutate) => {
      const actual = liraUnlockCapFor("ON", 54);
      assertProofClose(actual, mutate ? 0.5 : 0, "LIRA age gate", "rate");
    },
  },
  {
    id: "debt-interest",
    rule: "monthly debt interest",
    check: (mutate) => {
      const loans = [loan("l_1", { balance: 1_000, paymentAmount: 500, rate: 0.12 })];
      const actual = simulateDebtPayoff(loans, "Avalanche", 0, [], TODAY)
        .totalInterestPaid;
      const expected = referenceDebt(loans, "Avalanche", 0, [], TODAY)
        .totalInterestPaid;
      assertProofClose(actual, mutate ? 0 : expected, "debt interest");
    },
  },
  {
    id: "debt-payment-frequency",
    rule: "per-payment cadence conversion",
    check: (mutate) => {
      const loans = [
        loan("l_1", {
          balance: 10_000,
          paymentMode: "Payment",
          paymentAmount: 500,
          paymentFrequency: "BiWeekly",
          rate: 0.06,
        }),
      ];
      const actual = simulateDebtPayoff(
        loans,
        "Avalanche",
        0,
        [],
        TODAY,
      ).totalMin;
      const expected = referenceDebt(loans, "Avalanche", 0, [], TODAY)
        .totalMin;
      assertProofClose(
        actual,
        mutate ? 500 : expected,
        "payment frequency",
      );
    },
  },
  {
    id: "debt-term-mode",
    rule: "term-mode payment derivation",
    check: (mutate) => {
      const loans: Loan[] = [
        {
          id: "l_1",
          name: "Mortgage",
          balance: 500_000,
          paymentMode: "Term",
          amortizationTerm: 25,
          termUnit: "Years",
          paymentFrequency: "BiWeekly",
          rate: 0.05,
          recycleFreedPayment: true,
        },
      ];
      const actual = simulateDebtPayoff(
        loans,
        "Avalanche",
        0,
        [],
        TODAY,
      ).totalMin;
      const expected = referenceDebt(loans, "Avalanche", 0, [], TODAY)
        .totalMin;
      assertProofClose(actual, mutate ? expected + 100 : expected, "term mode");
    },
  },
  {
    id: "projection-contribution-frequency",
    rule: "per-payment contribution cadence conversion",
    check: (mutate) => {
      const projection = buildProjection(
        baseScenario({
          horizon: { length: 12, unit: "Months" },
          accounts: [
            account("a_1", "TFSA", {
              retirement: false,
              startBalance: 0,
              annualReturn: 0,
              contributionAmount: 500,
              contributionFrequency: "BiWeekly",
            }),
          ],
        }),
        TODAY,
      );
      const actual = projection.months[11]?.balances["a_1"] ?? 0;
      assertProofClose(
        actual,
        mutate ? 6_000 : 13_000,
        "contribution frequency",
      );
    },
  },
  {
    id: "projection-rrsp-stop",
    rule: "RRSP conversion-year contribution stop",
    check: (mutate) => {
      const projection = buildProjection(
        baseScenario({
          birthDate: "1955-06-15",
          planStartAge: 75,
          rrspConversionAge: 71,
          horizon: { length: 10, unit: "Years" },
          accounts: [
            account("a_1", "RRSP", {
              startBalance: 0,
              contributionAmount: 100,
              contributionFrequency: "Monthly",
              annualReturn: 0,
            }),
          ],
        }),
        TODAY,
      );
      const january = projection.ymIndex.get("2027-01");
      if (january === undefined) throw new Error("missing projection month");
      const actual = projection.months[january]?.netFlows.a_1 ?? 0;
      assertProofClose(actual, mutate ? 100 : 0, "RRSP stop");
    },
  },
  {
    id: "projection-ineligible-contribution",
    rule: "no regular contributions on an ineligible account",
    check: (mutate) => {
      const projection = buildProjection(
        baseScenario({
          horizon: { length: 12, unit: "Months" },
          accounts: [
            account("a_1", "LIRA", {
              startBalance: 0,
              annualReturn: 0,
            }),
          ],
        }),
        TODAY,
      );
      const actual = projection.months[11]?.netFlows.a_1 ?? 0;
      assertProofClose(actual, mutate ? 100 : 0, "ineligible contribution");
    },
  },
  {
    id: "debt-ordering",
    rule: "Snowball ordering",
    check: (mutate) => {
      const loans = [
        loan("l_high", { balance: 2_000, paymentAmount: 0, rate: 0.2 }),
        loan("l_low", { balance: 500, paymentAmount: 0, rate: 0.05 }),
      ];
      const result = simulateDebtPayoff(loans, "Snowball", 100, [], TODAY);
      const paidToLow =
        result.rows[0]?.perLoan.find((entry) => entry.loanId === "l_low")
          ?.paid ?? 0;
      assertProofClose(paidToLow, mutate ? 0 : 100, "snowball ordering");
    },
  },
  {
    id: "debt-360-cap",
    rule: "360-month debt cap",
    check: (mutate) => {
      const result = simulateDebtPayoff(
        [loan("l_1", { balance: 10_000, paymentAmount: 100, rate: 0.24 })],
        "Avalanche",
        0,
        [],
        TODAY,
      );
      expect(result.rows).toHaveLength(mutate ? 720 : 360);
    },
  },
  {
    id: "debt-targeted-missing",
    rule: "strict targeted lump-sum handling",
    check: (mutate) => {
      const loans = [
        loan("l_1", { balance: 1_000, paymentAmount: 50, rate: 0.12 }),
        loan("l_2", { balance: 500, paymentAmount: 50, rate: 0.06 }),
      ];
      const lumpSums = [{ id: "ls_1", date: "2026-02-01", amount: 2_000, target: "missing" }];
      const actual = simulateDebtPayoff(
        loans,
        "Avalanche",
        0,
        lumpSums,
        TODAY,
      ).rows[0]?.totalPayment ?? 0;
      const expected = referenceDebt(
        loans,
        "Avalanche",
        0,
        lumpSums,
        TODAY,
      ).rows[0]?.totalPayment ?? 0;
      assertProofClose(
        actual,
        mutate ? expected - 100 : expected,
        "targeted missing",
      );
    },
  },
  {
    id: "rollover-tfsa-cap",
    rule: "TFSA rollover capacity",
    check: (mutate) => {
      const accounts = [
        account("a_tfsa", "TFSA", { startBalance: 500 }),
        account("a_rrsp", "RRSP", { startBalance: 2_000 }),
      ];
      const match = evaluateRolloverMatch(accounts, "Proportional", "Any");
      const actual = allocateDebtRollover(accounts, 1_000, match).a_tfsa ?? 0;
      const cap = 7000 / 12;
      const expected = cap + (1_000 - cap) * 0.2;
      assertProofClose(actual, mutate ? 500 : expected, "TFSA cap");
    },
  },
  {
    id: "rollover-invalid-target",
    rule: "strict rollover target",
    check: (mutate) => {
      const accounts = [account("a_1", "TFSA", { startBalance: 1_000 })];
      const match = evaluateRolloverMatch(accounts, "a_404", "Any");
      const total = Object.values(
        allocateDebtRollover(accounts, 1_000, match),
      ).reduce((sum, value) => sum + value, 0);
      assertProofClose(total, mutate ? 1_000 : 0, "invalid rollover target");
    },
  },
  {
    id: "rollover-payoff-start",
    rule: "rollover start month",
    check: (mutate) => {
      const model = buildDebtModel(
        baseScenario({
          accounts: [account("a_1", "TFSA", { startBalance: 1_000 })],
          debts: {
            loans: [loan("l_1", { balance: 1_000, paymentAmount: 100, rate: 0 })],
            rollover: {
              enabled: true,
              account: "Proportional",
              vehicle: "Any",
            },
          },
        }),
        TODAY,
      );
      const payoff = model.sim.rows[model.paidOffMonthIdx]?.ym ?? "";
      const actual = Object.keys(model.rollover.rolloverByYm)[0] ?? "";
      const expected = mutate
        ? addMonths(
            yearMonth(Number(payoff.slice(0, 4)), Number(payoff.slice(5, 7))),
            1,
          ).ym
        : payoff;
      expect(actual).toBe(expected);
    },
  },
  {
    id: "projection-monthly-rate",
    rule: "effective monthly return",
    check: (mutate) => {
      const scenario = baseScenario({
        birthDate: "1990-06-15",
        planStartAge: 50,
        planEndAge: 55,
        horizon: { length: 1, unit: "Months" },
        accounts: [
          account("a_1", "RRSP", {
            startBalance: 1_000,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            annualReturn: 0.12,
          }),
        ],
      });
      const actual =
        buildProjection(scenario, TODAY).months[0]?.balances.a_1 ?? 0;
      const expected = compoundBalance(1_000, 0, 0.12, 1);
      assertProofClose(
        actual,
        mutate ? 1_000 * (1 + 0.12 / 12) : expected,
        "monthly rate",
      );
    },
  },
  {
    id: "projection-timing",
    rule: "start-of-month contribution timing",
    check: (mutate) => {
      const scenario = baseScenario({
        birthDate: "1990-06-15",
        planStartAge: 50,
        planEndAge: 55,
        horizon: { length: 1, unit: "Months" },
        accounts: [
          account("a_1", "RRSP", {
            startBalance: 1_000,
            contributionAmount: 100,
            contributionFrequency: "Monthly",
            annualReturn: 0.12,
          }),
        ],
      });
      const actual =
        buildProjection(scenario, TODAY).months[0]?.balances.a_1 ?? 0;
      const rate = monthlyRate(0.12);
      const expected = 1_100 * (1 + rate);
      assertProofClose(
        actual,
        mutate ? 1_000 * (1 + rate) + 100 : expected,
        "contribution timing",
      );
    },
  },
  {
    id: "projection-zero-floor",
    rule: "projection zero floor",
    check: (mutate) => {
      const scenario = baseScenario({
        birthDate: "1990-06-15",
        planStartAge: 50,
        planEndAge: 55,
        horizon: { length: 1, unit: "Months" },
        accounts: [
          account("a_1", "RRSP", {
            startBalance: 1_000,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            annualReturn: 0.12,
          }),
        ],
        events: [{ id: "e_1", date: "2026-02-01", amount: -5_000, account: "a_1" }],
      });
      const actual =
        buildProjection(scenario, TODAY).months[0]?.balances.a_1 ?? 0;
      assertProofClose(actual, mutate ? -4_000 : 0, "zero floor");
    },
  },
  {
    id: "spousal-owner-instead-of-contributor",
    rule: "spousal attribution goes to the contributor",
    check: (mutate) => {
      const history = new Map([[2026, 100]]);
      const actual = consumeContribution(history, 2026, 100);
      assertProofClose(actual, mutate ? 0 : 100, "contributor routing");
    },
  },
  {
    id: "spousal-no-cap",
    rule: "spousal attribution cap",
    check: (mutate) => {
      const history = new Map([[2026, 50]]);
      const actual = consumeContribution(history, 2026, 100);
      assertProofClose(actual, mutate ? 100 : 50, "attribution cap");
    },
  },
  {
    id: "spousal-window-off-by-one",
    rule: "three-year attribution window",
    check: (mutate) => {
      const history = new Map([
        [2024, 100],
        [2025, 100],
        [2026, 100],
      ]);
      const actual = contributionRoom(history, 2026);
      assertProofClose(actual, mutate ? 200 : 300, "window membership");
    },
  },
  {
    id: "spousal-reset-on-conversion",
    rule: "attribution ledger follows RRSP to RRIF conversion",
    check: (mutate) => {
      const base = baseScenario({
        birthDate: "1970-06-15",
        planStartAge: 64,
        planEndAge: 70,
        rrspConversionAge: 65,
        desiredAfterTaxIncome: 0,
        desiredIncomeUnit: "Annual",
        inflationRate: 0,
        accounts: [
          account("a_1", "RRSP", {
            owner: "person_1",
            contributor: "person_2",
            startBalance: 500_000,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            annualReturn: 0,
          }),
        ],
        events: [
          { id: "e_1", date: "2034-06-15", amount: 5_000, account: "a_1" },
          { id: "e_2", date: "2035-01-05", amount: 6_000, account: "a_1" },
        ],
      });
      const first = base.household.persons[0]!;
      const scenario = {
        ...base,
        household: {
          ...base.household,
          survivor: {
            spendingPercent: 0.7,
            cppSurvivorPercent: 0.6,
          },
          persons: [
            first,
            {
              ...first,
              id: "person_2",
              cpp: { baseAt65: 0, unit: "Annual" as const, startAge: 65 },
              oas: { baseAt65: 0, unit: "Annual" as const, startAge: 65 },
            },
          ],
        },
      };
      const projection = buildProjection(scenario, TODAY);
      const drawdown = buildDrawdown(scenario, TODAY, projection);
      const actual = drawdown.attributionByYear.get(2036)?.a_1 ?? 0;
      assertProofClose(actual, mutate ? 0 : 11_000, "RRIF carry");
    },
  },
  {
    id: "drawdown-cra-minimum",
    rule: "drawdown CRA minimum",
    check: (mutate) => {
      const row = oneYearDrawdown("RRIF", 100_000, 0);
      assertProofClose(
        valueOf(row, "account.a_1.craMin"),
        mutate ? 3_600 : 4_000,
        "drawdown minimum",
      );
    },
  },
  {
    id: "drawdown-lif-cap",
    rule: "drawdown LIF maximum",
    check: (mutate) => {
      const row = oneYearDrawdown("LIF", 100_000, 0);
      assertProofClose(
        valueOf(row, "account.a_1.maxDraw"),
        mutate ? 100_000 : 7_380,
        "drawdown LIF cap",
      );
    },
  },
  {
    id: "retirement-allocation-blend",
    rule: "retirement allocation blend",
    check: (mutate) => {
      const start = 100_000;
      const annualReturn = 0.06;
      const movedReturn = 0.02;
      const share = 0.5;
      const blended = annualReturn + share * (movedReturn - annualReturn);
      const model = buildModel(
        baseScenario({
          planStartAge: 55,
          planEndAge: 56,
          desiredAfterTaxIncome: 0,
          accounts: [
            account("a_1", "RRSP", {
              startBalance: start,
              annualReturn,
              retirementAllocation: { share, annualReturn: movedReturn },
            }),
          ],
        }),
      );
      assertProofClose(
        valueOf(model.drawdown.rows[0], "account.a_1.endBalance"),
        mutate ? start * (1 + annualReturn) : start * (1 + blended),
        "retirement allocation blend",
        "identity",
      );
    },
  },
  {
    id: "drawdown-conversion-timing",
    rule: "conversion-year minimum timing",
    check: (mutate) => {
      const row = oneYearDrawdown("RRSP", 500_000, 0, {
        rrspConversionAge: 66,
      });
      assertProofClose(
        valueOf(row, "account.a_1.craMin"),
        mutate ? 4_000 : 0,
        "conversion timing",
      );
    },
  },
  {
    id: "drawdown-tfsa-shield",
    rule: "TFSA shield stops at the clawback threshold",
    check: (mutate) => {
      const scenario = baseScenario({
        birthDate: "1970-06-15",
        planStartAge: 65,
        planEndAge: 65,
        desiredAfterTaxIncome: 120_000,
        desiredIncomeUnit: "Annual",
        inflationRate: 0,
        oas: { baseAt65: 20_000, unit: "Annual" as const, startAge: 65 },
        accounts: [
          account("a_1", "RRIF", {
            startBalance: 500_000,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            annualReturn: 0,
          }),
          account("a_2", "TFSA", {
            startBalance: 100_000,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            annualReturn: 0,
          }),
        ],
      });
      const projection = buildProjection(scenario, TODAY);
      const row = buildDrawdown(scenario, TODAY, projection).rows[0];
      const expected = 95_323 - 40_000;
      assertProofClose(
        valueOf(row, "account.a_1.extraDraw"),
        mutate ? expected + 1_000 : expected,
        "TFSA shield",
      );
    },
  },
  {
    id: "drawdown-db-indexing",
    rule: "DB pension indexing share",
    check: (mutate) => {
      const scenario = baseScenario({
        birthDate: "1966-06-15",
        planStartAge: 60,
        planEndAge: 70,
        desiredAfterTaxIncome: 0,
        desiredIncomeUnit: "Annual",
        inflationRate: 0.02,
        pensions: [
          pension("p_1", {
            startAge: 60,
            benefitAmount: 10_000,
            benefitUnit: "Annual",
            bridgeTo65: 0,
            indexingShare: 0,
          }),
        ],
      });
      const projection = buildProjection(scenario, TODAY);
      const row = buildDrawdown(scenario, TODAY, projection).rows.find(
        (entry) => entry.values["timeline.year"] === 2030,
      );
      assertProofClose(
        valueOf(row, "pension.lifetime"),
        mutate ? 10_000 * Math.pow(1.02, 4) : 10_000,
        "DB indexing",
      );
    },
  },
  {
    id: "capacity-bracket",
    rule: "sustainable-income bracket",
    check: (mutate) => {
      const scenario = baseScenario({
        planStartAge: 65,
        planEndAge: 75,
        desiredAfterTaxIncome: 40_000,
        desiredIncomeUnit: "Annual",
        inflationRate: 0,
        accounts: [
          account("a_1", "RRSP", {
            startBalance: 300_000,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            annualReturn: 0.05,
          }),
        ],
      });
      const report = buildCapacityReport(scenario, TODAY);
      if (!report) throw new Error("missing capacity report");

      // The reported capacity is feasible; one more dollar is not. A mutated
      // bracket that tests one dollar below the capacity is still feasible.
      const target = mutate
        ? report.sustainableIncome - 1
        : report.sustainableIncome + 1;
      const projection = buildProjection(scenario, TODAY);
      const drawdown = buildDrawdown(
        {
          ...scenario,
          assumptions: {
            ...scenario.assumptions,
            desiredAfterTaxIncome: target,
            desiredIncomeUnit: "Annual",
          },
        },
        TODAY,
        projection,
      );
      const met = drawdown.rows.every(
        (row) =>
          Number(row.values["summary.netIncome"] ?? 0) + 0.5 >=
          Number(row.values["series.targetNet"] ?? 0),
      );
      expect(met).toBe(false);
    },
  },
  {
    id: "drawdown-debt-phase",
    rule: "debt-funded target phase",
    check: (mutate) => {
      const scenario = baseScenario({
        birthDate: "1961-06-15",
        planStartAge: 65,
        planEndAge: 68,
        desiredAfterTaxIncome: 60_000,
        desiredIncomeUnit: "Annual",
        inflationRate: 0,
        accounts: [
          account("a_1", "TFSA", {
            startBalance: 400_000,
            contributionAmount: 0,
            contributionFrequency: "Monthly",
            annualReturn: 0,
          }),
        ],
        debts: {
          strategy: "Avalanche",
          topUpAmount: 0,
          topUpFrequency: "Monthly",
          loans: [
            loan("l_1", {
              balance: 36_000,
              paymentMode: "Payment",
              paymentAmount: 1_000,
              paymentFrequency: "Monthly",
              rate: 0,
            }),
          ],
        },
      });
      const projection = buildProjection(scenario, TODAY);
      const drawdown = buildDrawdown(scenario, TODAY, projection);
      const row = drawdown.rows.find(
        (entry) => entry.values["timeline.year"] === 2029,
      );
      if (!row) throw new Error("missing payoff year");

      // The loan clears in January 2029, so that year carries one payment.
      // The mutation uses a full year of payments instead.
      expect(Number(row.values["series.targetNet"] ?? 0)).toBe(
        mutate ? 72_000 : 61_000,
      );
    },
  },
  {
    id: "timeline-period-coverage",
    rule: "monthly period coverage",
    check: (mutate) => {
      const scenario = baseScenario({
        planStartAge: 65,
        planEndAge: 70,
        accounts: [account("a_1", "RRSP", { startBalance: 100_000 })],
      });
      const debt = buildDebtModel(scenario, TODAY);
      const projection = buildProjection(scenario, TODAY, debt.rollover.projection);
      const drawdown = buildDrawdown(scenario, TODAY, projection);
      const timeline = buildTimeline({ scenario, projection, drawdown, debt });
      const monthly = timeline.rows.filter(
        (row) => row.resolution === "monthly",
      );
      const actual = monthly[monthly.length - 1]?.key ?? "";
      const expected = addMonths(
        yearMonth(drawdown.firstDrawdownCalendarYear, 1),
        -1,
      ).ym;
      expect(actual).toBe(
        mutate ? `${drawdown.firstDrawdownCalendarYear}-01` : expected,
      );
    },
  },
  {
    id: "registry-coverage",
    rule: "output id registry coverage",
    check: (mutate) => {
      const columns = buildColumnRegistry({
        accounts: [account("a_1", "RRSP")],
        drawdownAccounts: [],
        persons: [],
        loans: [],
        hasDbPensions: false,
      });
      const registryIds = new Set(columns.map((column) => column.id));
      if (mutate) registryIds.delete("timeline.month");
      const outputIds = ["timeline.month", "portfolio.balance"];
      expect(outputIds.filter((id) => !registryIds.has(id))).toEqual([]);
    },
  },
  {
    id: "gis-category",
    rule: "GIS single-person category maximum",
    check: (mutate) => {
      const actual = computeGis(
        [{ id: "p1", age: 70, oasReceived: 9_000, netWorldIncome: 9_000 }],
        1,
      ).total;
      const expected = GIS_2026.single.maxMonthly * 12;
      assertProofClose(
        actual,
        mutate ? GIS_2026.coupleBothOas.maxMonthlyEach * 12 * 2 : expected,
        "GIS category",
      );
    },
  },
  {
    id: "gis-cutoff",
    rule: "GIS income cutoff",
    check: (mutate) => {
      const actual = computeGis(
        [
          {
            id: "p1",
            age: 70,
            oasReceived: 9_000,
            netWorldIncome: 9_000 + GIS_2026.single.incomeCutoff,
          },
        ],
        1,
      ).total;
      assertProofClose(actual, mutate ? 100 : 0, "GIS cutoff");
    },
  },
  {
    id: "gis-oas-exclusion",
    rule: "GIS excludes OAS from the income test",
    check: (mutate) => {
      const base = computeGis(
        [{ id: "p1", age: 70, oasReceived: 9_000, netWorldIncome: 14_000 }],
        1,
      ).total;
      const shifted = computeGis(
        [{ id: "p1", age: 70, oasReceived: 10_000, netWorldIncome: 15_000 }],
        1,
      ).total;
      assertProofClose(shifted, mutate ? base + 100 : base, "GIS OAS exclusion");
    },
  },
  {
    id: "household-split-conservation",
    rule: "pension split conservation",
    check: (mutate) => {
      const result = computeHouseholdTax({
        persons: [
          {
            id: "p1",
            age: 70,
            netWorldIncome: 60_000,
            oasReceived: 9_000,
            eligiblePensionIncome: 40_000,
          },
          {
            id: "p2",
            age: 68,
            netWorldIncome: 20_000,
            oasReceived: 6_000,
            eligiblePensionIncome: 0,
          },
        ],
        inflationFactor: 1,
        provinceCode: "ON",
        split: { fromPersonId: "p1", toPersonId: "p2", percent: 0.5 },
      });
      const received = result.persons.reduce(
        (sum, person) => sum + person.splitReceived,
        0,
      );
      assertProofClose(
        received,
        mutate ? result.splitTransferred - 100 : result.splitTransferred,
        "split conservation",
      );
    },
  },
  {
    id: "survivor-rollover",
    rule: "survivor rollover continuity",
    check: (mutate) => {
      const { drawdown } = survivorModel();
      const transitionIndex = drawdown.rows.findIndex(
        (row) =>
          valueOf(row, "timeline.year") ===
          drawdown.survivorStartCalendarYear,
      );
      const prior = drawdown.rows[transitionIndex - 1];
      const current = drawdown.rows[transitionIndex];
      if (!prior || !current) throw new Error("missing survivor rows");
      const priorYear = valueOf(prior, "timeline.year");
      const active = drawdown.accounts.filter(
        (entry) => entry.entryYear <= priorYear,
      );
      const priorEnd = active.reduce(
        (sum, entry) =>
          sum + valueOf(prior, `account.${entry.key}.endBalance`),
        0,
      );
      const currentStart = active.reduce(
        (sum, entry) =>
          sum + valueOf(current, `account.${entry.key}.startBalance`),
        0,
      );
      assertProofClose(
        currentStart,
        mutate ? priorEnd - 1_000 : priorEnd,
        "survivor rollover",
      );
    },
  },
  {
    id: "survivor-zeroing",
    rule: "deceased survivor-year return",
    check: (mutate) => {
      const { scenario, drawdown } = survivorModel();
      const survivorIndex = scenario.household.persons.findIndex(
        (person) => person.id === drawdown.survivorPersonId,
      );
      const deceasedIndex = survivorIndex === 0 ? 1 : 0;
      const row = drawdown.rows.find(
        (entry) =>
          valueOf(entry, "timeline.year") ===
          drawdown.survivorStartCalendarYear,
      );
      if (!row) throw new Error("missing survivor row");
      assertProofClose(
        valueOf(row, `person.${deceasedIndex + 1}.tax`),
        mutate ? 1 : 0,
        "survivor zeroing",
      );
    },
  },
  {
    id: "rdsp-ldap-rate",
    rule: "RDSP LDAP factor and minimum draw",
    check: (mutate) => {
      const scenario = baseScenario({
        birthDate: "1951-06-15",
        planStartAge: 50,
        planEndAge: 75,
        desiredAfterTaxIncome: 0,
        desiredIncomeUnit: "Annual",
        inflationRate: 0,
        accounts: [
          account("a_rdsp", "RDSP", {
            startBalance: 1_000_000,
            startingContributionBasis: 0,
            contributionAmount: 0,
            annualReturn: 0,
          }),
        ],
      });
      const row = buildDrawdown(
        scenario,
        TODAY,
        buildProjection(scenario, TODAY),
      ).rows[0];
      assertProofClose(
        valueOf(row, "account.a_rdsp.ldapMin"),
        mutate ? 100_000 : 125_000,
        "RDSP LDAP minimum",
      );
    },
  },
  {
    id: "rdsp-taxable-share",
    rule: "RDSP taxable withdrawal share",
    check: (mutate) => {
      assertProofClose(
        rdspTaxableShare(2_000_000, 1_000_000),
        mutate ? 0.75 : 0.5,
        "RDSP taxable share",
        "rate",
      );
    },
  },
  {
    id: "disability-cpp-disability",
    rule: "CPP/QPP disability payment before 65",
    check: (mutate) => {
      const scenario = baseScenario({
        birthDate: "1962-06-15",
        planStartAge: 50,
        planEndAge: 66,
        desiredAfterTaxIncome: 0,
        desiredIncomeUnit: "Annual",
        inflationRate: 0,
        cppDisability: {
          benefitAmount: 1_200,
          benefitUnit: "Monthly",
          startAge: 50,
        },
        accounts: [
          account("a_tfsa", "TFSA", {
            startBalance: 100_000,
            contributionAmount: 0,
            annualReturn: 0,
          }),
        ],
      });
      const row = buildDrawdown(
        scenario,
        TODAY,
        buildProjection(scenario, TODAY),
      ).rows[0];
      assertProofClose(
        valueOf(row, "gov.cppDisability"),
        mutate ? 0 : 14_400,
        "CPP/QPP disability",
      );
    },
  },
];

describe("financial-rule negative controls", () => {
  it("has at least one negative control for every rule family", () => {
    const families = new Set(CONTROLS.map((control) => control.id.split("-")[0]));
    expect(families).toEqual(
      new Set([
        "tax",
        "lif",
        "cra",
        "lira",
        "debt",
        "rollover",
        "projection",
        "drawdown",
        "retirement",
        "capacity",
        "timeline",
        "registry",
        "spousal",
        "gis",
        "household",
        "survivor",
        "rdsp",
        "disability",
      ]),
    );
    expect(CONTROLS.length).toBeGreaterThanOrEqual(34);
  });

  for (const control of CONTROLS) {
    it(`${control.id}: rejects a deliberate mutation of ${control.rule}`, () => {
      expect(() => control.check(false), control.id).not.toThrow();
      expect(() => control.check(true), control.id).toThrow();
    });
  }
});
