import { describe, expect, it } from "vitest";

import { buildColumnRegistry, type Column } from "../../model/columns";
import { formattersFor } from "../format";
import {
  buildDebtMilestones,
  debtColumnKind,
  displayColumnValue,
  type DisplayRow,
} from "./debtColumnDisplay";

const FORMAT = formattersFor("en-CA");

const COLUMNS = buildColumnRegistry({
  accounts: [],
  drawdownAccounts: [],
  persons: [],
  loans: [
    {
      id: "l_1",
      name: "Loan",
      initialBalance: 1000,
      balance: 1000,
      minPayment: 100,
      rate: 0.1,
      recycleFreedPayment: false,
      totalInterestPaid: 0,
    },
  ],
  hasDbPensions: false,
});

function column(id: string): Column {
  const found = COLUMNS.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing column ${id}`);
  return found;
}

function row(key: string, values: Record<string, number>): DisplayRow {
  return { key, values };
}

describe("debtColumnKind", () => {
  it("classifies loan flows, balances, and the cumulative total", () => {
    expect(debtColumnKind(column("debt.l_1.paid"))).toBe("flow");
    expect(debtColumnKind(column("debt.l_1.principal"))).toBe("flow");
    expect(debtColumnKind(column("debt.l_1.interest"))).toBe("flow");
    expect(debtColumnKind(column("debt.l_1.endBalance"))).toBe("balance");
    expect(debtColumnKind(column("debt.total.remainingDebt"))).toBe("balance");
    expect(debtColumnKind(column("debt.total.cumulativeInterest"))).toBe(
      "cumulative",
    );
    expect(debtColumnKind(column("debtBaseline.l_1.paid"))).toBe("flow");
    expect(debtColumnKind(column("debtBaseline.l_1.endBalance"))).toBe(
      "balance",
    );
    expect(debtColumnKind(column("portfolio.balance"))).toBeNull();
  });
});

describe("displayColumnValue", () => {
  it("turns a zero debt flow into a quiet dash with an accessible zero", () => {
    expect(displayColumnValue(column("debt.l_1.paid"), 0, FORMAT)).toEqual({
      text: "—",
      accessibleText: "$0",
      zeroKind: "dash",
    });
  });

  it("keeps a nonzero flow formatted", () => {
    expect(displayColumnValue(column("debt.l_1.paid"), 630, FORMAT)).toEqual({
      text: "$630",
    });
  });

  it("keeps cumulative interest formatted even when it is zero", () => {
    expect(
      displayColumnValue(column("debt.total.cumulativeInterest"), 0, FORMAT),
    ).toEqual({ text: "$0" });
  });

  it("leaves non-debt zeros alone", () => {
    expect(displayColumnValue(column("portfolio.balance"), 0, FORMAT)).toEqual({
      text: "$0",
    });
  });

  it("keeps the existing missing-value fallback", () => {
    expect(displayColumnValue(column("debt.l_1.paid"), undefined, FORMAT)).toEqual(
      { text: "—" },
    );
  });

  it("treats half a cent as display zero", () => {
    expect(displayColumnValue(column("debt.l_1.paid"), 0.004, FORMAT)).toEqual({
      text: "—",
      accessibleText: "$0",
      zeroKind: "dash",
    });
  });
});

describe("buildDebtMilestones", () => {
  const balance = column("debt.l_1.endBalance");

  it("marks only the first zero after a nonzero balance", () => {
    const rows = [
      row("2027", { "debt.l_1.endBalance": 1000 }),
      row("2028", { "debt.l_1.endBalance": 500 }),
      row("2029", { "debt.l_1.endBalance": 0 }),
      row("2030", { "debt.l_1.endBalance": 0 }),
    ];
    const milestones = buildDebtMilestones([balance], rows);

    expect(milestones.has("2029\u0000debt.l_1.endBalance")).toBe(true);
    expect(milestones.has("2030\u0000debt.l_1.endBalance")).toBe(false);
    expect(
      displayColumnValue(balance, 0, FORMAT, milestones, "2029"),
    ).toEqual({ text: "$0", zeroKind: "milestone" });
    expect(
      displayColumnValue(balance, 0, FORMAT, milestones, "2030"),
    ).toEqual({ text: "—", accessibleText: "$0", zeroKind: "dash" });
  });

  it("does not mark leading zeros", () => {
    const rows = [
      row("2027", { "debt.l_1.endBalance": 0 }),
      row("2028", { "debt.l_1.endBalance": 0 }),
      row("2029", { "debt.l_1.endBalance": 500 }),
      row("2030", { "debt.l_1.endBalance": 0 }),
    ];
    const milestones = buildDebtMilestones([balance], rows);

    expect(milestones.has("2027\u0000debt.l_1.endBalance")).toBe(false);
    expect(milestones.has("2028\u0000debt.l_1.endBalance")).toBe(false);
    expect(milestones.has("2030\u0000debt.l_1.endBalance")).toBe(true);
  });

  it("allows a new milestone if a balance opens again", () => {
    const rows = [
      row("2027", { "debt.l_1.endBalance": 500 }),
      row("2028", { "debt.l_1.endBalance": 0 }),
      row("2029", { "debt.l_1.endBalance": 200 }),
      row("2030", { "debt.l_1.endBalance": 0 }),
    ];
    const milestones = buildDebtMilestones([balance], rows);

    expect(milestones.has("2028\u0000debt.l_1.endBalance")).toBe(true);
    expect(milestones.has("2030\u0000debt.l_1.endBalance")).toBe(true);
  });

  it("does not mark flow zeros", () => {
    const flow = column("debt.l_1.paid");
    const rows = [
      row("2027", { "debt.l_1.paid": 100 }),
      row("2028", { "debt.l_1.paid": 0 }),
    ];
    const milestones = buildDebtMilestones([flow], rows);

    expect(milestones.size).toBe(0);
    expect(displayColumnValue(flow, 0, FORMAT, milestones, "2028")).toEqual({
      text: "—",
      accessibleText: "$0",
      zeroKind: "dash",
    });
  });
});
