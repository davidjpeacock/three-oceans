import type { Account, Loan, Scenario } from "../schema/scenario";
import type { MonthlyOutputRow, OutputValue } from "./output";
import { addMonths } from "./dates";
import { monthlyDebtTopUp } from "./income";
import { loanPaymentAmount } from "./loan";
import {
  monthlyPaymentEquivalent,
  type PaymentFrequency,
} from "./payments";
import { parseYearMonth, projectionStartMonth } from "./parse";
import type { ProjectionRolloverPlan } from "./projection";

export type DebtStrategy = "Avalanche" | "Snowball";

export type DebtLumpSum = {
  readonly id: string;
  readonly date: string;
  readonly amount: number;
  readonly target: string | null;
};

export type DebtLoan = {
  readonly id: string;
  readonly name: string;
  readonly initialBalance: number;
  balance: number;
  readonly paymentMode: "Payment" | "Term";
  readonly paymentAmount: number;
  readonly paymentFrequency: PaymentFrequency;
  readonly amortizationTerm?: number;
  readonly termUnit?: "Years" | "Months";
  /** The monthly-equivalent minimum used by the budget and cascade. */
  readonly monthlyMinimum: number;
  readonly rate: number;
  readonly recycleFreedPayment: boolean;
  totalInterestPaid: number;
};

export type DebtLoanPayment = {
  readonly loanId: string;
  readonly paid: number;
  readonly principalPaid: number;
  readonly interestPaid: number;
  readonly endBalance: number;
};

export type DebtSimulationRow = {
  readonly ym: string;
  /** Budget available at the start of the month, before dated lump sums. */
  readonly budget: number;
  readonly perLoan: readonly DebtLoanPayment[];
  readonly totalPayment: number;
  readonly totalPrincipal: number;
  readonly totalInterest: number;
  readonly cumulativeInterest: number;
  readonly remainingDebt: number;
};

export type DebtUnappliedReason =
  | "beforeStart"
  | "afterPayoff"
  | "beyondCap"
  | "noLoans";

export type DebtValidEntry = {
  readonly id: string;
  readonly ym: string;
  readonly amount: number;
  readonly target: string | null;
  readonly applied: boolean;
};

export type DebtUnappliedEntry = DebtValidEntry & {
  readonly reason: DebtUnappliedReason;
};

export type DebtSimulation = {
  readonly loans: readonly DebtLoan[];
  readonly rows: readonly DebtSimulationRow[];
  readonly totalMin: number;
  readonly topUp: number;
  readonly effectiveBudget: number;
  /** Budget for the month after the last simulated row. */
  readonly finalBudget: number;
  readonly validEntries: readonly DebtValidEntry[];
  readonly unappliedEntries: readonly DebtUnappliedEntry[];
  readonly totalWindfallScheduled: number;
  readonly totalWindfallApplied: number;
  readonly totalWindfallUnapplied: number;
  readonly monthsToPayoff: number;
  readonly payoffYm: string | null;
  readonly totalInterestPaid: number;
};

export type DebtRolloverMatch = {
  readonly isTargeted: boolean;
  readonly isValid: boolean;
  readonly matchedAccountIds: readonly string[];
  readonly displayDesc: string;
  readonly mismatchDesc: string;
};

export type DebtRolloverPlan = {
  readonly rolloverByYm: Readonly<Record<string, number>>;
  readonly allocationsByYm: Readonly<
    Record<string, Readonly<Record<string, number>>>
  >;
  readonly hasAnyRollover: boolean;
  readonly target: {
    readonly account: string;
    readonly vehicle: string;
  };
  readonly match: DebtRolloverMatch;
  readonly projection: ProjectionRolloverPlan;
};

export type DebtModel = {
  readonly sim: DebtSimulation;
  readonly baselineSim: DebtSimulation;
  readonly rollover: DebtRolloverPlan;
  readonly totalMin: number;
  readonly topUp: number;
  readonly effectiveBudget: number;
  readonly totalWindfallScheduled: number;
  readonly totalWindfallApplied: number;
  readonly totalWindfallUnapplied: number;
  readonly unappliedLumpSums: readonly DebtUnappliedEntry[];
  readonly monthsToPayoff: number;
  readonly payoffYm: string | null;
  readonly totalInterestPaid: number;
  readonly interestSaved: number;
  readonly monthsSaved: number;
  readonly freedMonthlyPool: number;
  readonly paidOffMonthIdx: number;
  readonly rows: readonly MonthlyOutputRow[];
  readonly baselineRows: readonly MonthlyOutputRow[];
  readonly scalars: Readonly<Record<string, OutputValue>>;
};

function loanInputs(scenario: Scenario): Loan[] {
  return scenario.debts.loans.filter((loan) => loan.balance > 0.005);
}

function sortLoans(loans: DebtLoan[], strategy: DebtStrategy): DebtLoan[] {
  if (strategy === "Snowball") {
    return loans.sort((a, b) => a.balance - b.balance);
  }
  return loans.sort((a, b) => b.rate - a.rate);
}

/**
 * Monthly avalanche/snowball simulation with targeted and general lump sums.
 * Zero-balance loans are excluded before the simulation; the old Setup reader
 * did the same, and the loop otherwise cannot settle an already-zero row.
 */
export function simulateDebtPayoff(
  inputLoans: readonly Loan[],
  strategy: DebtStrategy,
  monthlyTopUp: number,
  lumpSums: readonly DebtLumpSum[],
  today: string,
): DebtSimulation {
  const loans = sortLoans(
    inputLoans
      .filter((loan) => loan.balance > 0.005)
      .map((loan) => {
        const paymentAmount = loanPaymentAmount(loan);
        return {
          id: loan.id,
          name: loan.name,
          initialBalance: loan.balance,
          balance: loan.balance,
          paymentMode: loan.paymentMode,
          paymentAmount,
          paymentFrequency: loan.paymentFrequency,
          ...(loan.paymentMode === "Term"
            ? {
                amortizationTerm: loan.amortizationTerm,
                termUnit: loan.termUnit,
              }
            : {}),
          monthlyMinimum: monthlyPaymentEquivalent(
            paymentAmount,
            loan.paymentFrequency,
          ),
          rate: loan.rate,
          recycleFreedPayment: loan.recycleFreedPayment,
          totalInterestPaid: 0,
        };
      }),
    strategy,
  );

  const totalMin = loans.reduce(
    (sum, loan) => sum + loan.monthlyMinimum,
    0,
  );
  const topUp = Math.max(0, monthlyTopUp);
  const effectiveBudget = totalMin + topUp;
  let budget = effectiveBudget;

  const lumpEntriesByYm = new Map<
    string,
    Array<{ amount: number; target: string | null }>
  >();
  const validEntries: Array<Omit<DebtValidEntry, "applied">> = [];

  lumpSums.forEach((entry) => {
    const parsed = parseYearMonth(entry.date);
    const amount = Math.max(0, entry.amount);
    if (parsed && amount > 0) {
      const entries = lumpEntriesByYm.get(parsed.ym) ?? [];
      entries.push({ amount, target: entry.target });
      lumpEntriesByYm.set(parsed.ym, entries);
      validEntries.push({
        id: entry.id,
        ym: parsed.ym,
        amount,
        target: entry.target,
      });
    }
  });
  validEntries.sort((a, b) => a.ym.localeCompare(b.ym));

  const totalWindfallScheduled = validEntries.reduce(
    (sum, entry) => sum + entry.amount,
    0,
  );

  const startMonth = projectionStartMonth(today);
  const balances = loans.map((loan) => loan.balance);
  let activeCount = loans.length;
  let month = 0;
  let cumulativeInterest = 0;
  const rows: DebtSimulationRow[] = [];

  while (activeCount > 0 && month < 360) {
    const currentMonth = addMonths(startMonth, month);
    const ym = currentMonth.ym;
    month += 1;

    const monthLumps = lumpEntriesByYm.get(ym) ?? [];
    let generalWindfall = 0;
    const targetedWindfalls: Array<{ target: string; amount: number }> = [];

    monthLumps.forEach((entry) => {
      if (entry.target !== null) {
        targetedWindfalls.push({ target: entry.target, amount: entry.amount });
      } else {
        generalWindfall += entry.amount;
      }
    });

    let pool = budget + generalWindfall;
    const interest = new Array<number>(loans.length).fill(0);
    const payments = new Array<number>(loans.length).fill(0);
    const monthBudget = budget;
    const startBalances = balances.slice();

    for (let index = 0; index < loans.length; index += 1) {
      const loan = loans[index];
      if (!loan) continue;
      const balance = balances[index] ?? 0;
      if (balance > 0.005) {
        interest[index] = balance * (loan.rate / 12);
        const minimumDue = Math.min(
          balance + (interest[index] ?? 0),
          loan.monthlyMinimum,
        );
        payments[index] = minimumDue;
        pool -= minimumDue;
      } else {
        balances[index] = 0;
      }
    }

    targetedWindfalls.forEach((windfall) => {
      const targetIndex = loans.findIndex((loan) => loan.id === windfall.target);
      if (targetIndex !== -1 && (balances[targetIndex] ?? 0) > 0.005) {
        const targetBalance = balances[targetIndex] ?? 0;
        const targetInterest = interest[targetIndex] ?? 0;
        const targetPayment = payments[targetIndex] ?? 0;
        const remainingOwed = Math.max(
          0,
          targetBalance + targetInterest - targetPayment,
        );
        const applied = Math.min(remainingOwed, windfall.amount);
        payments[targetIndex] = targetPayment + applied;
        pool += windfall.amount - applied;
      } else {
        pool += windfall.amount;
      }
    });

    // Snapshot each loan's total obligation for the month. Cascading overage
    // can settle the same loan more than once, so the balance must not re-add
    // interest after a settlement.
    const owed = balances.map(
      (balance, index) => balance + (interest[index] ?? 0),
    );

    let firstPass = true;
    while ((pool > 0.0001 || firstPass) && activeCount > 0) {
      for (let index = 0; index < loans.length; index += 1) {
        if (pool > 0.0001 && (balances[index] ?? 0) > 0.005) {
          payments[index] = (payments[index] ?? 0) + pool;
          pool = 0;
        }
      }

      for (let index = 0; index < loans.length; index += 1) {
        if ((balances[index] ?? 0) > 0.005) {
          const totalOwed = owed[index] ?? 0;
          const paid = payments[index] ?? 0;
          if (paid < totalOwed - 0.005) {
            balances[index] = totalOwed - paid;
          } else {
            const overage = paid - totalOwed;
            payments[index] = totalOwed;
            balances[index] = 0;
            activeCount -= 1;
            pool += overage;
          }
        }
      }
      firstPass = false;
    }

    // An exempt loan leaves the budget from the following month. Recyclable
    // loans keep it, and the default path never touches the accumulator, so
    // existing plans keep their exact arithmetic.
    for (let index = 0; index < loans.length; index += 1) {
      const loan = loans[index];
      if (
        loan &&
        (startBalances[index] ?? 0) > 0.005 &&
        (balances[index] ?? 0) <= 0.005 &&
        !loan.recycleFreedPayment
      ) {
        budget = Math.max(0, budget - loan.monthlyMinimum);
      }
    }

    let monthPaymentSum = 0;
    let monthPrincipalSum = 0;
    let monthInterestSum = 0;
    let monthEndBalanceSum = 0;

    const perLoan = loans.map((loan, index) => {
      const paid = payments[index] ?? 0;
      const interestPaid = interest[index] ?? 0;
      const principalPaid = Math.max(0, paid - interestPaid);
      const endBalance = Math.max(0, balances[index] ?? 0);
      loan.balance = endBalance;
      loan.totalInterestPaid += interestPaid;

      monthPaymentSum += paid;
      monthPrincipalSum += principalPaid;
      monthInterestSum += interestPaid;
      monthEndBalanceSum += endBalance;

      return {
        loanId: loan.id,
        paid,
        principalPaid,
        interestPaid,
        endBalance,
      };
    });

    cumulativeInterest += monthInterestSum;

    rows.push({
      ym,
      budget: monthBudget,
      perLoan,
      totalPayment: monthPaymentSum,
      totalPrincipal: monthPrincipalSum,
      totalInterest: monthInterestSum,
      cumulativeInterest,
      remainingDebt: monthEndBalanceSum,
    });

    if (monthEndBalanceSum <= 0.005) break;
  }

  const firstYm = startMonth.ym;
  const lastRow = rows[rows.length - 1];
  const entriesWithStatus: DebtValidEntry[] = validEntries.map((entry) => {
    if (lastRow === undefined) {
      return { ...entry, applied: false };
    }
    if (entry.ym < firstYm) {
      return { ...entry, applied: false };
    }
    if (entry.ym > lastRow.ym) {
      return { ...entry, applied: false };
    }
    return { ...entry, applied: true };
  });

  const unappliedEntries: DebtUnappliedEntry[] = entriesWithStatus.flatMap(
    (entry) => {
      if (entry.applied) return [];
      let reason: DebtUnappliedReason;
      if (lastRow === undefined) {
        reason = "noLoans";
      } else if (entry.ym < firstYm) {
        reason = "beforeStart";
      } else if (lastRow.remainingDebt <= 0.005) {
        reason = "afterPayoff";
      } else {
        reason = "beyondCap";
      }
      return [{ ...entry, reason }];
    },
  );

  const totalWindfallApplied = entriesWithStatus.reduce(
    (sum, entry) => sum + (entry.applied ? entry.amount : 0),
    0,
  );
  const totalWindfallUnapplied = unappliedEntries.reduce(
    (sum, entry) => sum + entry.amount,
    0,
  );

  return {
    loans,
    rows,
    totalMin,
    topUp,
    effectiveBudget,
    finalBudget: budget,
    validEntries: entriesWithStatus,
    unappliedEntries,
    totalWindfallScheduled,
    totalWindfallApplied,
    totalWindfallUnapplied,
    monthsToPayoff: rows.length,
    payoffYm: lastRow?.ym ?? null,
    totalInterestPaid: cumulativeInterest,
  };
}

/**
 * Actual debt payments by calendar year, from the same accelerated simulation
 * the debt panel uses. The drawdown target adds this to the indexed lifestyle
 * target while a loan is outstanding. A mid-year payoff therefore contributes
 * only the payments made in that calendar year.
 *
 * The simulation stops at 360 months. When debt remains at that cap, carry the
 * current monthly budget forward so a long plan never shows a false step down
 * while the balance is still outstanding.
 */
export function annualDebtPayments(
  scenario: Scenario,
  today: string,
  endYear: number,
): ReadonlyMap<number, number> {
  const payments = new Map<number, number>();
  if (scenario.debts.loans.length === 0) return payments;

  const sim = simulateDebtPayoff(
    loanInputs(scenario),
    scenario.debts.strategy,
    Math.max(0, monthlyDebtTopUp(scenario.debts)),
    scenario.debts.lumpSums,
    today,
  );

  const add = (year: number, amount: number) => {
    if (year > endYear) return;
    payments.set(year, (payments.get(year) ?? 0) + amount);
  };

  sim.rows.forEach((row) => {
    add(Number(row.ym.slice(0, 4)), row.totalPayment);
  });

  const lastRow = sim.rows[sim.rows.length - 1];
  if (lastRow && lastRow.remainingDebt > 0.005) {
    const lastYear = Number(lastRow.ym.slice(0, 4));
    const lastMonth = Number(lastRow.ym.slice(5, 7));
    const remainingMonths = 12 - lastMonth;
    if (remainingMonths > 0) {
      add(lastYear, sim.finalBudget * remainingMonths);
    }
    for (let year = lastYear + 1; year <= endYear; year += 1) {
      add(year, sim.finalBudget * 12);
    }
  }

  return payments;
}

/** Locked DC balances cannot receive freed debt payments. */
export function acceptsDebtRollover(account: Account): boolean {
  return !(account.type === "DC" && account.conversion === "LIF");
}

export function evaluateRolloverMatch(
  accounts: readonly Account[],
  accountTarget: string,
  vehicleTarget: string,
): DebtRolloverMatch {
  const rawAccount = String(accountTarget || "").trim();
  const rawVehicle = String(vehicleTarget || "").trim();
  const hasExplicitAccount =
    rawAccount !== "" && rawAccount.toLowerCase() !== "proportional";
  const hasExplicitVehicle =
    rawVehicle !== "" && rawVehicle.toLowerCase() !== "any";

  if (!hasExplicitAccount && !hasExplicitVehicle) {
    return {
      isTargeted: false,
      isValid: true,
      matchedAccountIds: [],
      displayDesc: "Proportional",
      mismatchDesc: "",
    };
  }

  const matchedAccountIds = accounts
    .filter((account) => {
      if (!acceptsDebtRollover(account)) return false;
      const accountMatches =
        !hasExplicitAccount ||
        account.id.trim().toLowerCase() === rawAccount.toLowerCase();
      const vehicleMatches =
        !hasExplicitVehicle ||
        (account.vehicle ?? "").trim().toLowerCase() ===
          rawVehicle.toLowerCase();
      return accountMatches && vehicleMatches;
    })
    .map((account) => account.id);

  const parts: string[] = [];
  if (hasExplicitAccount) parts.push(rawAccount);
  if (hasExplicitVehicle) parts.push(rawVehicle);
  const displayDesc = parts.join(" / ");

  return {
    isTargeted: true,
    isValid: matchedAccountIds.length > 0,
    matchedAccountIds,
    displayDesc,
    mismatchDesc: matchedAccountIds.length === 0 ? displayDesc : "",
  };
}

export function allocateDebtRollover(
  accounts: readonly Account[],
  pool: number,
  match: DebtRolloverMatch,
): Record<string, number> {
  const allocations: Record<string, number> = {};
  const eligible = accounts.filter(acceptsDebtRollover);
  if (!(pool > 0) || eligible.length === 0) return allocations;

  if (match.isTargeted) {
    if (!match.isValid) return allocations;

    const matched = eligible.filter((account) =>
      match.matchedAccountIds.includes(account.id),
    );
    const totalMatchedBalance = matched.reduce(
      (sum, account) => sum + Math.max(0, account.startBalance),
      0,
    );
    if (totalMatchedBalance > 0) {
      matched.forEach((account) => {
        allocations[account.id] =
          pool * (Math.max(0, account.startBalance) / totalMatchedBalance);
      });
    } else {
      const evenShare = pool / matched.length;
      matched.forEach((account) => {
        allocations[account.id] = evenShare;
      });
    }
    return allocations;
  }

  // Proportional mode: TFSA cap priority, then starting-balance share.
  let remaining = pool;
  const tfsaMonthlyCap = 7000 / 12;
  const tfsaAccounts = eligible.filter((account) => account.type === "TFSA");

  if (tfsaAccounts.length > 0) {
    if (eligible.length === tfsaAccounts.length) {
      const perTfsa = remaining / tfsaAccounts.length;
      tfsaAccounts.forEach((account) => {
        allocations[account.id] = perTfsa;
      });
      return allocations;
    }

    const perTfsaCap = tfsaMonthlyCap / tfsaAccounts.length;
    tfsaAccounts.forEach((account) => {
      const amount = Math.min(remaining, perTfsaCap);
      allocations[account.id] = amount;
      remaining -= amount;
    });
  }

  if (remaining > 0.0001) {
    const totalStartBalance = eligible.reduce(
      (sum, account) => sum + Math.max(0, account.startBalance),
      0,
    );
    if (totalStartBalance > 0) {
      eligible.forEach((account) => {
        const share =
          Math.max(0, account.startBalance) / totalStartBalance;
        allocations[account.id] =
          (allocations[account.id] ?? 0) + remaining * share;
      });
    } else {
      const evenShare = remaining / eligible.length;
      eligible.forEach((account) => {
        allocations[account.id] =
          (allocations[account.id] ?? 0) + evenShare;
      });
    }
  }

  return allocations;
}

function buildRolloverPlan(
  scenario: Scenario,
  today: string,
  sim: DebtSimulation,
  loans: readonly Loan[],
): DebtRolloverPlan {
  const target = {
    account: scenario.debts.rollover.account,
    vehicle: scenario.debts.rollover.vehicle,
  };
  const match = evaluateRolloverMatch(
    scenario.accounts,
    target.account,
    target.vehicle,
  );
  const empty: DebtRolloverPlan = {
    rolloverByYm: {},
    allocationsByYm: {},
    hasAnyRollover: false,
    target,
    match,
    projection: {
      hasAnyRollover: false,
      allocationsByYm: {},
      receivesRollover: new Set(),
    },
  };

  if (
    !scenario.debts.rollover.enabled ||
    loans.length === 0 ||
    (match.isTargeted && !match.isValid)
  ) {
    return empty;
  }

  const freedMonthlyPool = sim.finalBudget;
  if (freedMonthlyPool <= 0 || sim.rows.length === 0) return empty;

  let paidOffMonthIdx = -1;
  for (let index = 0; index < sim.rows.length; index += 1) {
    if ((sim.rows[index]?.remainingDebt ?? 0) <= 0.005) {
      paidOffMonthIdx = index;
      break;
    }
  }
  if (paidOffMonthIdx === -1) return empty;

  const startMonth = projectionStartMonth(today);
  const rolloverByYm: Record<string, number> = {};
  const allocationsByYm: Record<string, Record<string, number>> = {};
  for (let index = paidOffMonthIdx; index < 720; index += 1) {
    const ym = addMonths(startMonth, index).ym;
    rolloverByYm[ym] = freedMonthlyPool;
    allocationsByYm[ym] = allocateDebtRollover(
      scenario.accounts,
      freedMonthlyPool,
      match,
    );
  }

  const sample = allocateDebtRollover(scenario.accounts, 1000, match);
  const receivesRollover = new Set(
    Object.keys(sample).filter((id) => (sample[id] ?? 0) > 0),
  );

  return {
    rolloverByYm,
    allocationsByYm,
    hasAnyRollover: true,
    target,
    match,
    projection: {
      hasAnyRollover: true,
      allocationsByYm,
      receivesRollover,
    },
  };
}

function debtRows(
  rows: readonly DebtSimulationRow[],
  startMonth: ReturnType<typeof projectionStartMonth>,
  prefix: "debt" | "debtBaseline",
): MonthlyOutputRow[] {
  return rows.map((row, index) => {
    const values: Record<string, OutputValue> = {};
    row.perLoan.forEach((payment) => {
      values[`${prefix}.${payment.loanId}.paid`] = payment.paid;
      values[`${prefix}.${payment.loanId}.principal`] = payment.principalPaid;
      values[`${prefix}.${payment.loanId}.interest`] = payment.interestPaid;
      values[`${prefix}.${payment.loanId}.endBalance`] = payment.endBalance;
    });
    values[`${prefix}.total.payment`] = row.totalPayment;
    values[`${prefix}.total.principal`] = row.totalPrincipal;
    values[`${prefix}.total.interest`] = row.totalInterest;
    values[`${prefix}.total.cumulativeInterest`] = row.cumulativeInterest;
    values[`${prefix}.total.remainingDebt`] = row.remainingDebt;
    return { ym: addMonths(startMonth, index).ym, values };
  });
}

export function buildDebtModel(
  scenario: Scenario,
  today: string,
): DebtModel {
  const loans = loanInputs(scenario);
  const strategy = scenario.debts.strategy;
  const monthlyTopUp = Math.max(0, monthlyDebtTopUp(scenario.debts));
  const lumpSums: DebtLumpSum[] = scenario.debts.lumpSums.map((entry) => ({
    id: entry.id,
    date: entry.date,
    amount: entry.amount,
    target: entry.target,
  }));

  const sim = simulateDebtPayoff(
    loans,
    strategy,
    monthlyTopUp,
    lumpSums,
    today,
  );
  const baselineSim = simulateDebtPayoff(loans, strategy, 0, [], today);
  const rollover = buildRolloverPlan(scenario, today, sim, loans);

  const interestSaved = Math.max(
    0,
    baselineSim.totalInterestPaid - sim.totalInterestPaid,
  );
  const monthsSaved = Math.max(
    0,
    baselineSim.monthsToPayoff - sim.monthsToPayoff,
  );
  const freedMonthlyPool = sim.finalBudget;

  let paidOffMonthIdx = -1;
  for (let index = 0; index < sim.rows.length; index += 1) {
    if ((sim.rows[index]?.remainingDebt ?? 0) <= 0.005) {
      paidOffMonthIdx = index;
      break;
    }
  }

  const startMonth = projectionStartMonth(today);
  const rows = debtRows(sim.rows, startMonth, "debt");
  const baselineRows = debtRows(baselineSim.rows, startMonth, "debtBaseline");

  const scalars: Record<string, OutputValue> = {
    "debt.empty": scenario.debts.loans.length === 0,
    "debt.monthsToPayoff": sim.monthsToPayoff,
    "debt.totalInterestPaid": sim.totalInterestPaid,
    "debt.interestSaved": interestSaved,
    "debt.monthsSaved": monthsSaved,
    "debt.totalMin": sim.totalMin,
    "debt.topUp": sim.topUp,
    "debt.effectiveBudget": sim.effectiveBudget,
    "debt.totalWindfallScheduled": sim.totalWindfallScheduled,
    "debt.totalWindfallApplied": sim.totalWindfallApplied,
    "debt.totalWindfallUnapplied": sim.totalWindfallUnapplied,
    "debt.unappliedLumpSumCount": sim.unappliedEntries.length,
    "debt.paidOffMonthIdx": paidOffMonthIdx,
    "debt.hasAnyRollover": rollover.hasAnyRollover,
    "debt.rolloverMonths": Object.keys(rollover.rolloverByYm).length,
    "debt.payoffYm": sim.payoffYm ?? "",
    "debtBaseline.monthsToPayoff": baselineSim.monthsToPayoff,
    "debtBaseline.totalInterestPaid": baselineSim.totalInterestPaid,
  };

  return {
    sim,
    baselineSim,
    rollover,
    totalMin: sim.totalMin,
    topUp: sim.topUp,
    effectiveBudget: sim.effectiveBudget,
    totalWindfallScheduled: sim.totalWindfallScheduled,
    totalWindfallApplied: sim.totalWindfallApplied,
    totalWindfallUnapplied: sim.totalWindfallUnapplied,
    unappliedLumpSums: sim.unappliedEntries,
    monthsToPayoff: sim.monthsToPayoff,
    payoffYm: sim.payoffYm,
    totalInterestPaid: sim.totalInterestPaid,
    interestSaved,
    monthsSaved,
    freedMonthlyPool,
    paidOffMonthIdx,
    rows,
    baselineRows,
    scalars,
  };
}
