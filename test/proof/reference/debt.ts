export type ReferenceStrategy = "Avalanche" | "Snowball";

export type ReferencePaymentFrequency =
  | "Monthly"
  | "SemiMonthly"
  | "BiWeekly"
  | "Weekly";

export type ReferenceLoan = {
  readonly id: string;
  readonly name: string;
  readonly balance: number;
  readonly paymentMode?: "Payment" | "Term";
  readonly paymentAmount?: number;
  readonly paymentFrequency: ReferencePaymentFrequency;
  readonly amortizationTerm?: number;
  readonly termUnit?: "Years" | "Months";
  readonly rate: number;
  readonly recycleFreedPayment: boolean;
};

const REFERENCE_PAYMENTS_PER_YEAR: Readonly<
  Record<ReferencePaymentFrequency, number>
> = {
  Monthly: 12,
  SemiMonthly: 24,
  BiWeekly: 26,
  Weekly: 52,
};

/** The scheduled per-payment amount for either loan input mode. */
export function referenceLoanPayment(loan: ReferenceLoan): number {
  if ((loan.paymentMode ?? "Payment") === "Payment") {
    return loan.paymentAmount ?? 0;
  }
  const term = loan.amortizationTerm ?? 0;
  const months = (loan.termUnit ?? "Years") === "Years" ? term * 12 : term;
  if (months <= 0 || loan.balance <= 0) return 0;
  const monthlyRate = loan.rate / 12;
  const monthlyPayment =
    monthlyRate === 0
      ? loan.balance / months
      : (loan.balance * monthlyRate) /
        (1 - Math.pow(1 + monthlyRate, -months));
  return monthlyPayment / (REFERENCE_PAYMENTS_PER_YEAR[loan.paymentFrequency] / 12);
}

function monthlyMinimum(loan: ReferenceLoan): number {
  return (
    referenceLoanPayment(loan) *
    (REFERENCE_PAYMENTS_PER_YEAR[loan.paymentFrequency] / 12)
  );
}

export type ReferenceLumpSum = {
  readonly date: string;
  readonly amount: number;
  readonly target: string | null;
};

export type ReferenceDebtRow = {
  readonly ym: string;
  readonly budget: number;
  readonly perLoan: ReadonlyArray<{
    readonly loanId: string;
    readonly paid: number;
    readonly principal: number;
    readonly interest: number;
    readonly endBalance: number;
  }>;
  readonly totalPayment: number;
  readonly totalPrincipal: number;
  readonly totalInterest: number;
  readonly cumulativeInterest: number;
  readonly remainingDebt: number;
};

export type ReferenceDebtResult = {
  readonly rows: readonly ReferenceDebtRow[];
  readonly totalInterestPaid: number;
  readonly monthsToPayoff: number;
  readonly totalMin: number;
  readonly topUp: number;
  readonly effectiveBudget: number;
  readonly finalBudget: number;
  readonly totalWindfallScheduled: number;
};

function addMonths(year: number, month: number, offset: number): {
  year: number;
  month: number;
  ym: string;
} {
  const total = year * 12 + (month - 1) + offset;
  const nextYear = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12 + 1;
  return {
    year: nextYear,
    month: nextMonth,
    ym: `${String(nextYear).padStart(4, "0")}-${String(nextMonth).padStart(2, "0")}`,
  };
}

function startMonth(today: string): { year: number; month: number } {
  const match = /^(\d{4})-(\d{2})-\d{2}$/.exec(today);
  if (!match) throw new Error(`Invalid today: ${today}`);
  return addMonths(Number(match[1]), Number(match[2]), 1);
}

function sortLoans(
  loans: ReferenceLoan[],
  strategy: ReferenceStrategy,
): ReferenceLoan[] {
  const copy = loans.map((loan) => ({ ...loan }));
  if (strategy === "Snowball") {
    return copy.sort((a, b) => a.balance - b.balance);
  }
  return copy.sort((a, b) => b.rate - a.rate);
}

/**
 * Independent event simulation of the documented debt rule. It is written from
 * `doc/METHODOLOGY.md` §1 rather than by calling `simulateDebtPayoff`.
 */
export function referenceDebt(
  inputLoans: readonly ReferenceLoan[],
  strategy: ReferenceStrategy,
  monthlyTopUp: number,
  lumpSums: readonly ReferenceLumpSum[],
  today: string,
): ReferenceDebtResult {
  const loans = sortLoans(
    inputLoans.filter((loan) => loan.balance > 0.005),
    strategy,
  );
  const totalMin = loans.reduce((sum, loan) => sum + monthlyMinimum(loan), 0);
  const topUp = Math.max(0, monthlyTopUp);
  const effectiveBudget = totalMin + topUp;
  const isActive = loans.map(() => true);

  const entries = new Map<string, ReferenceLumpSum[]>();
  let totalWindfallScheduled = 0;
  lumpSums.forEach((entry) => {
    const amount = Math.max(0, entry.amount);
    const match = /^(\d{4}-\d{2})(?:-\d{2})?$/.exec(entry.date);
    if (!match || amount <= 0) return;
    const ym = match[1] ?? "";
    const list = entries.get(ym) ?? [];
    list.push({ ...entry, amount });
    entries.set(ym, list);
    totalWindfallScheduled += amount;
  });

  const start = startMonth(today);
  const balances = loans.map((loan) => loan.balance);
  let active = loans.length;
  let cumulativeInterest = 0;
  const rows: ReferenceDebtRow[] = [];

  for (let month = 0; active > 0 && month < 360; month += 1) {
    const current = addMonths(start.year, start.month, month);
    const monthLumps = entries.get(current.ym) ?? [];
    let general = 0;
    const targeted: Array<{ target: string; amount: number }> = [];
    monthLumps.forEach((entry) => {
      if (entry.target === null) {
        general += entry.amount;
      } else {
        targeted.push({ target: entry.target, amount: entry.amount });
      }
    });

    const monthBudget =
      topUp +
      loans.reduce(
        (sum, loan, index) =>
          sum +
          (isActive[index] || loan.recycleFreedPayment
            ? monthlyMinimum(loan)
            : 0),
        0,
      );
    let pool = monthBudget + general;
    const interest = balances.map((balance, index) =>
      balance > 0.005 ? balance * ((loans[index]?.rate ?? 0) / 12) : 0,
    );
    const payments = balances.map((balance, index) => {
      const loan = loans[index];
      if (balance <= 0.005 || loan === undefined) return 0;
      return Math.min(
        balance + (interest[index] ?? 0),
        monthlyMinimum(loan),
      );
    });
    pool -= payments.reduce((sum, payment) => sum + payment, 0);

    targeted.forEach((windfall) => {
      const index = loans.findIndex((loan) => loan.id === windfall.target);
      if (index >= 0 && (balances[index] ?? 0) > 0.005) {
        const owed = Math.max(
          0,
          (balances[index] ?? 0) +
            (interest[index] ?? 0) -
            (payments[index] ?? 0),
        );
        const applied = Math.min(owed, windfall.amount);
        payments[index] = (payments[index] ?? 0) + applied;
        pool += windfall.amount - applied;
      } else {
        pool += windfall.amount;
      }
    });

    const owed = balances.map(
      (balance, index) => balance + (interest[index] ?? 0),
    );

    let firstPass = true;
    while ((pool > 0.0001 || firstPass) && active > 0) {
      for (let index = 0; index < loans.length; index += 1) {
        if (pool > 0.0001 && (balances[index] ?? 0) > 0.005) {
          payments[index] = (payments[index] ?? 0) + pool;
          pool = 0;
        }
      }
      for (let index = 0; index < loans.length; index += 1) {
        if ((balances[index] ?? 0) <= 0.005) continue;
        const totalOwed = owed[index] ?? 0;
        const paid = payments[index] ?? 0;
        if (paid < totalOwed - 0.005) {
          balances[index] = totalOwed - paid;
        } else {
          pool += paid - totalOwed;
          payments[index] = totalOwed;
          balances[index] = 0;
          isActive[index] = false;
          active -= 1;
        }
      }
      firstPass = false;
    }

    let totalPayment = 0;
    let totalPrincipal = 0;
    let totalInterest = 0;
    let remainingDebt = 0;
    const perLoan = loans.map((loan, index) => {
      const paid = payments[index] ?? 0;
      const interestPaid = interest[index] ?? 0;
      const principal = Math.max(0, paid - interestPaid);
      const endBalance = Math.max(0, balances[index] ?? 0);
      totalPayment += paid;
      totalPrincipal += principal;
      totalInterest += interestPaid;
      remainingDebt += endBalance;
      return {
        loanId: loan.id,
        paid,
        principal,
        interest: interestPaid,
        endBalance,
      };
    });

    cumulativeInterest += totalInterest;
    rows.push({
      ym: current.ym,
      budget: monthBudget,
      perLoan,
      totalPayment,
      totalPrincipal,
      totalInterest,
      cumulativeInterest,
      remainingDebt,
    });

    if (remainingDebt <= 0.005) break;
  }

  const finalBudget =
    topUp +
    loans.reduce(
      (sum, loan, index) =>
        sum +
        (isActive[index] || loan.recycleFreedPayment
          ? monthlyMinimum(loan)
          : 0),
      0,
    );

  return {
    rows,
    totalInterestPaid: cumulativeInterest,
    monthsToPayoff: rows.length,
    totalMin,
    topUp,
    effectiveBudget,
    finalBudget,
    totalWindfallScheduled,
  };
}

export function referenceZeroRateMonths(
  totalBalance: number,
  budget: number,
): number {
  if (totalBalance <= 0.005) return 0;
  if (budget <= 0.0001) return 360;
  return Math.min(360, Math.ceil(totalBalance / budget));
}

export function referenceAmortizedBalance(
  initialBalance: number,
  annualRate: number,
  monthlyPayment: number,
  months: number,
): number {
  const rate = annualRate / 12;
  if (months <= 0) return initialBalance;
  if (Math.abs(rate) < 1e-15) {
    return Math.max(0, initialBalance - monthlyPayment * months);
  }
  const growth = Math.pow(1 + rate, months);
  return Math.max(
    0,
    initialBalance * growth -
      monthlyPayment * ((growth - 1) / rate),
  );
}
