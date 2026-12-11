import { describe, expect, it } from "vitest";

import {
  accountContributionFlows,
  type DcAccount,
} from "../../src/model/contributions";
import {
  annualCpp,
  annualDesiredIncome,
  annualOas,
  annualPensionBenefit,
} from "../../src/model/income";
import { monthlyPaymentEquivalent } from "../../src/model/payments";
import { SAMPLE_SCENARIOS } from "../../src/schema/samples";
import {
  buildModel,
  nonMonthlyScenario,
} from "../fixtures/scenarios";

describe("non-monthly test fixture", () => {
  it("is test-only and never appears in the gallery", () => {
    expect(
      SAMPLE_SCENARIOS.some(
        (sample) => sample.scenario.name === "Non-monthly test fixture",
      ),
    ).toBe(false);
  });

  it("covers the mixed cadences and units used by the print and e2e audits", () => {
    const scenario = nonMonthlyScenario();
    const person = scenario.household.persons[0];
    if (!person) throw new Error("missing person");

    expect(person.cpp.unit).toBe("Monthly");
    expect(person.oas.unit).toBe("Annual");
    expect(scenario.assumptions.desiredIncomeUnit).toBe("Monthly");
    expect(annualCpp(person)).toBe(14_400);
    expect(annualOas(person)).toBe(8_400);
    expect(annualDesiredIncome(scenario.assumptions)).toBe(66_000);

    const pension = scenario.pensions[0];
    if (!pension) throw new Error("missing pension");
    expect(pension.benefitUnit).toBe("Annual");
    expect(annualPensionBenefit(pension)).toBe(24_000);

    const dc = scenario.accounts.find(
      (account): account is DcAccount => account.type === "DC",
    );
    if (!dc) throw new Error("missing DC account");
    expect(dc.salaryFrequency).toBe("BiWeekly");
    const flows = accountContributionFlows(dc);
    expect(flows.employeeMonthly).toBeCloseTo(416, 9);
    expect(flows.employerMonthly).toBeCloseTo(346.666_666_7, 6);
    expect(flows.employerAnnualCap).toBe(3_000);

    const loan = scenario.debts.loans[0];
    if (!loan) throw new Error("missing loan");
    if (loan.paymentMode !== "Payment") {
      throw new Error("fixture loan must use payment mode");
    }
    expect(loan.paymentFrequency).toBe("BiWeekly");
    expect(loan.paymentAmount).toBe(700);
    expect(
      monthlyPaymentEquivalent(loan.paymentAmount, loan.paymentFrequency),
    ).toBeCloseTo(1_516.666_666_7, 6);
    expect(scenario.debts.topUpFrequency).toBe("BiWeekly");
    expect(
      monthlyPaymentEquivalent(
        scenario.debts.topUpAmount,
        scenario.debts.topUpFrequency,
      ),
    ).toBe(650);
  });

  it("reaches the debt table with a bi-weekly payment and monthly equivalent", () => {
    const model = buildModel(nonMonthlyScenario());
    expect(model.drawdown.empty).toBe(false);
    expect(model.timeline.rows.length).toBeGreaterThan(0);

    const loan = model.timeline.debtLoans[0];
    if (!loan) throw new Error("missing debt summary");
    expect(loan.paymentFrequency).toBe("BiWeekly");
    expect(loan.paymentAmount).toBe(700);
    expect(loan.monthlyMinimum).toBeCloseTo(1_516.666_666_7, 6);
  });
});
